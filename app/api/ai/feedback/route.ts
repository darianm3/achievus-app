import { NextRequest, NextResponse } from 'next/server';
import OpenAI from 'openai';
import { createClient } from '@/lib/supabase/server';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { type, goalText, value, targetValue, personalityLevel = 5 } = await request.json();
    
    // Get user data
    const { data: userData } = await supabase
      .from('users')
      .select('personality_level, name')
      .eq('id', user.id)
      .single();
    
    const actualPersonalityLevel = userData?.personality_level || personalityLevel;
    const userName = userData?.name || 'champion';
    
    // Get recent patterns for this goal
    const { data: patterns } = await supabase
      .from('patterns')
      .select('pattern_description, occurrences')
      .eq('user_id', user.id)
      .ilike('pattern_description', `%${goalText}%`)
      .order('last_occurred', { ascending: false })
      .limit(1);
    
    const pattern = patterns?.[0];
    
    // Personality descriptions for context
    const personalityStyles = {
      1: 'extremely gentle and encouraging',
      2: 'very supportive',
      3: 'supportive with gentle nudges',
      4: 'balanced and motivating',
      5: 'direct but encouraging',
      6: 'firm with tough love',
      7: 'challenging and direct',
      8: 'very direct, no-nonsense',
      9: 'brutally honest',
      10: 'savage, no mercy'
    };
    
    const personality = personalityStyles[actualPersonalityLevel as keyof typeof personalityStyles] || personalityStyles[5];
    
    // Build context-specific prompts
    let contextPrompt = '';
    
    switch (type) {
      case 'complete':
        contextPrompt = `${userName} just completed their goal: "${goalText}". Give a brief (1-2 sentence) ${personality} acknowledgment. Be specific to this goal.`;
        if (pattern && pattern.occurrences > 3) {
          contextPrompt += ` They've been consistent with this goal (${pattern.occurrences} times).`;
        }
        break;
        
      case 'progress':
        const percentage = targetValue ? Math.round((value / targetValue) * 100) : 0;
        contextPrompt = `${userName} made progress on "${goalText}" - ${value}/${targetValue} (${percentage}%). Give a brief (1-2 sentence) ${personality} encouragement.`;
        break;
        
      case 'skip':
        contextPrompt = `${userName} skipped or didn't complete "${goalText}". Give a brief (1-2 sentence) ${personality} response. Don't be harsh unless personality level is 8+.`;
        if (pattern && pattern.occurrences > 2) {
          contextPrompt += ` Note: They've skipped this ${pattern.occurrences} times before.`;
        }
        break;
        
      case 'fail':
        contextPrompt = `${userName} failed at "${goalText}". Give a brief (1-2 sentence) ${personality} response that acknowledges the setback but maintains motivation.`;
        break;
        
      case 'streak':
        contextPrompt = `${userName} is on a streak with "${goalText}"! Give a brief (1-2 sentence) ${personality} celebration. Make them feel proud.`;
        break;
        
      default:
        contextPrompt = `${userName} interacted with goal: "${goalText}". Give a brief (1-2 sentence) ${personality} response.`;
    }
    
    const systemPrompt = `You are Acheivus, an AI accountability coach with personality level ${actualPersonalityLevel}/10.
    
Your responses should be:
- VERY brief (1-2 sentences max)
- ${personality} in tone
- Specific to the goal mentioned
- Action-oriented when appropriate
- Never use generic phrases like "Great job!" without context
- At level ${actualPersonalityLevel}, adjust your intensity accordingly

Remember: These are quick popup messages, not conversations. Be punchy and memorable.`;

    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: contextPrompt }
      ],
      temperature: 0.8,
      max_tokens: 100,
    });

    const aiResponse = completion.choices[0].message.content || 'Keep pushing forward!';

    // Store the interaction for pattern analysis
    await supabase.from('conversations').insert({
      user_id: user.id,
      message_type: `goal_${type}`,
      user_message: `${type}: ${goalText}`,
      ai_response: aiResponse,
      emotional_tone: personality
    });

    return NextResponse.json({ message: aiResponse });
    
  } catch (error) {
    console.error('Error generating AI feedback:', error);
    
    // Return a fallback message instead of error
    const fallbacks = {
      complete: 'Excellent work! Keep that momentum going!',
      progress: 'Progress is progress, keep pushing!',
      skip: 'Tomorrow is a fresh start. Don\'t give up!',
      fail: 'Setbacks happen. What matters is getting back up!',
      streak: 'You\'re on fire! This consistency is paying off!'
    };
    
    const type = (await request.json()).type || 'complete';
    return NextResponse.json({ message: fallbacks[type as keyof typeof fallbacks] || 'Keep going!' });
  }
}