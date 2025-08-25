import { findSimilarPatterns } from '@/lib/pinecone';
import OpenAI from 'openai';
import { Goal } from '@/types/goals';
import { HealthScore } from '@/lib/milestone-health';

const openai = new OpenAI({ 
  apiKey: process.env.OPENAI_API_KEY 
});

export interface ReflectionContext {
  milestone: Goal;
  linkedGoals: Goal[];
  healthScore: HealthScore;
  userId: string;
  lastReview?: any;
}

export async function generatePersonalizedQuestions(
  context: ReflectionContext
): Promise<string[]> {
  const { milestone, linkedGoals, healthScore, userId } = context;
  
  try {
    const recentMemories = await findSimilarPatterns(
      userId,
      `milestone: ${milestone.goal_text}`,
      {
        types: ['milestone-review', 'checkin', 'pattern'],
        limit: 5
      }
    );
    
    const lastReview = recentMemories.find(m => 
      m.metadata.type === 'milestone-review' && 
      m.metadata.milestoneId === milestone.id
    );
    
    const questions = await generateQuestionsWithContext(
      milestone,
      linkedGoals,
      healthScore,
      lastReview,
      recentMemories
    );
    
    return questions;
  } catch (error) {
    console.error('Error generating personalized questions:', error);
    return getContextualFallbackQuestions(healthScore);
  }
}

async function generateQuestionsWithContext(
  milestone: Goal,
  linkedGoals: Goal[],
  healthScore: HealthScore,
  lastReview: any,
  recentMemories: any[]
): Promise<string[]> {
  const prompt = buildReflectionPrompt(
    milestone,
    linkedGoals,
    healthScore,
    lastReview,
    recentMemories
  );
  
  try {
    const response = await openai.chat.completions.create({
      model: 'gpt-4',
      messages: [
        { 
          role: 'system', 
          content: 'You are a thoughtful coach who asks specific, actionable questions that help people reflect deeply on their identity goals. Keep questions under 20 words each.'
        },
        { role: 'user', content: prompt }
      ],
      temperature: 0.8,
      max_tokens: 200
    });
    
    const content = response.choices[0].message.content || '';
    const questions = content
      .split('\n')
      .filter(q => q.trim())
      .slice(0, 3);
      
    return questions.length === 3 ? questions : getContextualFallbackQuestions(healthScore);
  } catch (error) {
    console.error('OpenAI API error:', error);
    return getContextualFallbackQuestions(healthScore);
  }
}

function buildReflectionPrompt(
  milestone: Goal,
  linkedGoals: Goal[],
  healthScore: HealthScore,
  lastReview: any,
  recentMemories: any[]
): string {
  const goalPerformanceText = linkedGoals
    .map(g => {
      const score = healthScore.goalScores[g.id] || 0;
      const percentage = Math.round(score * 100);
      return `  - ${g.goal_text}: ${percentage}% (${getPerformanceDescription(score)})`;
    })
    .join('\n');
  
  const lastWeekContext = lastReview ? `
    Last week's reflection summary:
    ${lastReview.metadata.content}
    
    Build on their previous responses and commitments.
  ` : '';
  
  const recentContext = recentMemories.length > 0 ? `
    Recent relevant context:
    ${recentMemories.slice(0, 3).map(m => m.metadata.content).join('\n---\n')}
  ` : '';
  
  return `
    Generate 3 reflection questions for this identity milestone review.
    
    Milestone: "${milestone.goal_text}"
    ${milestone.motivation ? `Motivation: "${milestone.motivation}"` : ''}
    Health Status: ${healthScore.status}
    
    Linked Goals Performance:
    ${goalPerformanceText}
    
    ${lastWeekContext}
    ${recentContext}
    
    Question Guidelines:
    1. First: Acknowledge their effort or celebrate specific wins
    2. Second: Explore patterns, obstacles, or what influenced performance
    3. Third: Set specific intention or commitment for next week
    
    Make questions SPECIFIC to the data. Reference actual performance numbers.
    Example: "You completed morning routines 5/7 days - what made Tuesday and Thursday different?"
    
    Return ONLY 3 questions, one per line, under 20 words each.
  `;
}

function getPerformanceDescription(score: number): string {
  if (score >= 0.9) return 'excellent';
  if (score >= 0.7) return 'good';
  if (score >= 0.5) return 'needs attention';
  return 'struggling';
}

export function getContextualFallbackQuestions(healthScore?: HealthScore): string[] {
  if (!healthScore) {
    return getEmergencyFallbackQuestions();
  }
  
  switch (healthScore.status) {
    case 'on-track':
      return [
        "What specific wins made this week successful?",
        "Which habits felt most natural and sustainable?",
        "How will you maintain this momentum next week?"
      ];
    case 'at-risk':
      return [
        "What progress did you make despite the challenges?",
        "What patterns do you notice in the difficult days?",
        "What's one specific adjustment for next week?"
      ];
    case 'off-track':
      return [
        "What small victory can you acknowledge this week?",
        "What's the biggest obstacle you're facing right now?",
        "What's the smallest step you can commit to tomorrow?"
      ];
    default:
      return getEmergencyFallbackQuestions();
  }
}

export function getEmergencyFallbackQuestions(): string[] {
  return [
    "What specific moments this week aligned with this goal?",
    "What got in the way and how did you handle it?",
    "What's one specific thing you'll do differently next week?"
  ];
}

export async function trackQuestionEffectiveness(
  questionAsked: string,
  responseLength: number,
  responseContent: string,
  userId: string,
  milestoneId: string
): Promise<void> {
  try {
    const isEngaging = responseLength > 100;
    const metadata = {
      type: 'meta-learning' as const,
      questionQuality: isEngaging ? 'engaging' : 'weak',
      questionAsked,
      responseLength,
      milestoneId,
      timestamp: new Date().toISOString()
    };
    
    await findSimilarPatterns(
      userId,
      `Question effectiveness: "${questionAsked}" got ${responseLength} char response`,
      { type: 'meta-learning', limit: 1 }
    );
  } catch (error) {
    console.error('Error tracking question effectiveness:', error);
  }
}