import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import OpenAI from 'openai';
import { findSimilarPatterns } from '@/lib/pinecone';
import { type HealthScore } from '@/lib/milestone-health';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { milestone, linkedGoals, healthScore } = body;

    if (!milestone) {
      return NextResponse.json({ error: 'Missing milestone data' }, { status: 400 });
    }

    const questions = await generateReflectionQuestions(
      milestone,
      linkedGoals || [],
      healthScore,
      user.id
    );

    return NextResponse.json({ questions });
  } catch (error) {
    console.error('Error generating questions:', error);
    
    const fallbackQuestions = getEmergencyFallbackQuestions();
    return NextResponse.json({ questions: fallbackQuestions });
  }
}

async function generateReflectionQuestions(
  milestone: any,
  linkedGoals: any[],
  healthScore: HealthScore | null,
  userId: string
): Promise<string[]> {
  try {
    let recentMemories: any[] = [];
    let lastReview: any = null;
    
    try {
      recentMemories = await findSimilarPatterns(
        userId,
        `milestone: ${milestone.goal_text}`,
        {
          types: ['milestone-review', 'checkin', 'pattern'],
          limit: 5
        }
      );
      
      lastReview = recentMemories.find((m: any) => 
        m.metadata.type === 'milestone-review' && 
        m.metadata.milestoneId === milestone.id
      );
    } catch (pineconeError) {
      console.error('Pinecone search failed, continuing without memories:', pineconeError);
    }
    
    const prompt = `
    Generate 3 thoughtful weekly reflection questions for this identity milestone.
    
    Milestone: "${milestone.goal_text}"
    ${milestone.motivation ? `Motivation: "${milestone.motivation}"` : ''}
    
    ${healthScore ? `
    This week's performance:
    - Health Status: ${healthScore.status}
    - Linked Goals Performance:
    ${linkedGoals.map(g => `  - ${g.goal_text}: ${(healthScore.goalScores[g.id] || 0) * 100}%`).join('\n')}
    ` : ''}
    
    ${lastReview ? `
    Last week's reflection included:
    ${lastReview.metadata.content}
    
    Important: Build on last week's responses. If they mentioned specific challenges or commitments,
    ask follow-up questions about those.
    ` : ''}
    
    ${recentMemories.length > 0 ? `
    Recent context:
    ${recentMemories.slice(0, 3).map((m: any) => m.metadata.content).join('\n---\n')}
    ` : ''}
    
    Guidelines for questions:
    1. First question: Celebrate wins or acknowledge effort (even if struggling)
    2. Second question: Explore specific challenges or patterns
    3. Third question: Forward-looking commitment or learning
    
    Make questions specific to THIS milestone and THIS week's data.
    Avoid generic questions like "What went well?"
    Instead ask things like "You hit your exercise goal 5/7 days - what made the difference on successful days?"
    
    Keep each question under 20 words.
    Return ONLY the 3 questions, one per line.
  `;
  
    const response = await openai.chat.completions.create({
      model: 'gpt-4',
      messages: [
        { 
          role: 'system', 
          content: 'You are a thoughtful coach who asks questions that help people reflect deeply and specifically.'
        },
        { role: 'user', content: prompt }
      ],
      temperature: 0.8,
      max_tokens: 200
    });
    
    const questions = response.choices[0].message.content
      ?.split('\n')
      .filter(q => q.trim())
      .slice(0, 3) || getEmergencyFallbackQuestions();
      
    return questions;
  } catch (error) {
    console.error('Error in generateReflectionQuestions:', error);
    return getEmergencyFallbackQuestions();
  }
}

function getEmergencyFallbackQuestions(): string[] {
  return [
    "What specific moments this week aligned with this goal?",
    "What got in the way and how did you handle it?",
    "What's one specific thing you'll do differently next week?"
  ];
}