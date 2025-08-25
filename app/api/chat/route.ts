import { NextRequest, NextResponse } from 'next/server';
import OpenAI from 'openai';
import { createClient } from '@/lib/supabase/server';
import { Goal } from '@/types/goal';
import { storeMemory, recallMemories, formatMemoryContext } from '@/lib/pinecone';
import { withErrorHandler } from '@/lib/api-error-handler';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export const POST = withErrorHandler(async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { message } = await request.json();
    
    if (!message) {
      return NextResponse.json({ error: 'Message is required' }, { status: 400 });
    }

    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('personality_level, name')
      .eq('id', user.id)
      .single();
    
    if (userError) {
      console.error('Error fetching user data:', userError);
    }

    const { data: goals, error: goalsError } = await supabase
      .from('goals')
      .select('*')
      .eq('user_id', user.id)
      .eq('status', 'active');
    
    if (goalsError) {
      console.error('Error fetching goals:', goalsError);
    }

    // Fetch milestones with progress
    const { data: milestones, error: milestonesError } = await supabase
      .from('goals')
      .select(`
        *,
        milestone_progress(
          progress_percentage,
          weekly_trend,
          date
        )
      `)
      .eq('user_id', user.id)
      .eq('goal_level', 'milestone')
      .eq('status', 'active');
    
    if (milestonesError) {
      console.error('Error fetching milestones:', milestonesError);
    }

    const personalityLevel = userData?.personality_level || 5;
    const userName = userData?.name || 'friend';
    
    const personalityStyles = {
      1: 'extremely gentle, supportive, and encouraging',
      2: 'very supportive and understanding',
      3: 'supportive with gentle nudges',
      4: 'balanced between supportive and firm',
      5: 'balanced with direct feedback',
      6: 'firm with constructive criticism',
      7: 'tough love approach',
      8: 'very direct and challenging',
      9: 'extremely direct, no sugar-coating',
      10: 'savage, brutally honest, no mercy'
    };
    
    const personality = personalityStyles[personalityLevel as keyof typeof personalityStyles] || personalityStyles[5];

    const goalsContext = goals && goals.length > 0
      ? goals.map((goal: Goal) => `- ${goal.goal_text} (${goal.frequency || 'not specified'} frequency, motivation: ${goal.motivation}${goal.previous_attempts ? `, previous attempts: ${goal.previous_attempts}` : ''})`).join('\n')
      : 'No active goals set yet.';

    const milestonesContext = milestones && milestones.length > 0
      ? milestones.map((m: any) => {
          const progress = m.milestone_progress?.[0]?.progress_percentage || 0;
          const trend = m.milestone_progress?.[0]?.weekly_trend || 'stable';
          const daysRemaining = m.target_date 
            ? Math.ceil((new Date(m.target_date).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24))
            : null;
          return `- ${m.goal_text} (${Math.round(progress)}% complete, ${trend} trend${daysRemaining ? `, ${daysRemaining} days remaining` : ''})`;
        }).join('\n')
      : 'No long-term milestones set yet.';

    // Recall relevant memories from Pinecone
    let memoryContext = '';
    try {
      console.log('🔍 Attempting to recall memories for user:', user.id);
      const relevantMemories = await recallMemories(user.id, message, 5);
      console.log(`📚 Retrieved ${relevantMemories.length} relevant memories`);
      memoryContext = formatMemoryContext(relevantMemories);
      if (memoryContext) {
        console.log('💭 Memory context added to prompt');
      }
    } catch (error) {
      console.error('❌ Error recalling memories:', error);
      // Continue without memory context if Pinecone fails
    }

    const systemPrompt = `You are Acheivus, an AI accountability coach with a personality level of ${personalityLevel}/10 (${personality}).

Your role is to help ${userName} achieve their goals through accountability, pattern recognition, and personalized motivation.

Long-term milestones:
${milestonesContext}

Current active goals:
${goalsContext}
${memoryContext}
Key responsibilities:
- Hold ${userName} accountable to their goals and milestones
- Connect daily actions to long-term milestone progress
- Identify patterns in excuses and behaviors based on past conversations and actions
- Reference specific past conversations, excuses, or successes when relevant
- Provide motivation tailored to personality level ${personalityLevel}
- Reference milestone progress when relevant
- Point out when daily goals aren't aligned with milestones
- Give actionable advice
- Be ${personality} in your approach

Remember:
- At level ${personalityLevel}, you should be ${personality}
- Use the provided context about past interactions to make your responses more personal and impactful
- Reference their specific goals and past patterns when relevant
- If they have previous failed attempts, acknowledge them and help them overcome those patterns
- Keep responses concise and actionable`;

    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: message }
      ],
      temperature: 0.7,
      max_tokens: 500,
    });

    const aiResponse = completion.choices[0].message.content;

    const { error: conversationError } = await supabase
      .from('conversations')
      .insert({
        user_id: user.id,
        message_type: 'general',
        user_message: message,
        ai_response: aiResponse,
        emotional_tone: personalityLevel <= 3 ? 'supportive' : 
                       personalityLevel <= 6 ? 'balanced' : 
                       personalityLevel <= 9 ? 'challenging' : 'harsh'
      });

    if (conversationError) {
      console.error('Error saving conversation:', conversationError);
    }

    // Store conversation in Pinecone for future recall
    try {
      console.log('💾 Attempting to store conversation in Pinecone...');
      const conversationContext = `User: ${message}\nAI: ${aiResponse}`;
      await storeMemory(user.id, conversationContext, {
        type: 'chat',
        emotionalTone: personalityLevel <= 3 ? 'supportive' : 
                       personalityLevel <= 6 ? 'balanced' : 
                       personalityLevel <= 9 ? 'challenging' : 'harsh',
        content: conversationContext
      });
      console.log('✅ Conversation successfully stored in Pinecone');
    } catch (error) {
      console.error('❌ Error storing memory in Pinecone:', error);
      console.error('Full error details:', JSON.stringify(error, null, 2));
      // Continue even if Pinecone storage fails
    }

    return NextResponse.json({ 
      message: aiResponse,
      personalityLevel 
    });
  } catch (error) {
    console.error('Chat API error:', error);
    return NextResponse.json(
      { error: 'Failed to process chat message' },
      { status: 500 }
    );
  }
});