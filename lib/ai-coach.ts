import { findSimilarPatterns } from '@/lib/pinecone';
import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export interface ReflectionContext {
  date: string;
  milestone: string;
  healthStatus: string;
  content: string;
}

export async function getRelevantReflections(
  userId: string,
  context: string,
  limit: number = 3
): Promise<ReflectionContext[]> {
  try {
    const results = await findSimilarPatterns(
      userId,
      context,
      {
        type: 'milestone-review',
        limit
      }
    );
    
    return results.map(r => ({
      date: r.metadata.timestamp,
      milestone: r.metadata.milestoneId,
      healthStatus: r.metadata.healthStatus,
      content: r.metadata.content
    }));
  } catch (error) {
    console.error('Error fetching reflections:', error);
    return [];
  }
}

export async function generateCoachingWithReflections(
  userId: string,
  currentContext: string,
  includeReflections: boolean = true
): Promise<string> {
  try {
    let pastReflections: ReflectionContext[] = [];
    
    if (includeReflections) {
      pastReflections = await getRelevantReflections(
        userId,
        currentContext,
        5
      );
    }
    
    const prompt = buildCoachingPrompt(currentContext, pastReflections);
    
    const response = await openai.chat.completions.create({
      model: 'gpt-4',
      messages: [
        { 
          role: 'system', 
          content: 'You are a supportive coach who remembers past conversations and reflections. Be specific, referencing actual things the user has shared. Keep responses under 100 words.' 
        },
        { role: 'user', content: prompt }
      ],
      temperature: 0.7,
      max_tokens: 150
    });
    
    return response.choices[0].message.content || 'Keep up the great work!';
  } catch (error) {
    console.error('Error generating coaching:', error);
    return 'I\'m here to support you. Keep working towards your goals!';
  }
}

function buildCoachingPrompt(
  currentContext: string,
  pastReflections: ReflectionContext[]
): string {
  const reflectionsText = pastReflections.length > 0
    ? `
    Here are their recent milestone reflections:
    ${pastReflections.map(r => `
      Date: ${new Date(r.date).toLocaleDateString()}
      Status: ${r.healthStatus}
      Reflection: ${r.content}
    `).join('\n---\n')}
    `
    : '';
    
  return `
    The user is checking in. Here's their current situation:
    ${currentContext}
    
    ${reflectionsText}
    
    As their coach:
    - Reference specific things they've shared in reflections
    - Be supportive but hold them accountable
    - If they're struggling, remind them of past successes
    - If they're doing well, celebrate and encourage consistency
    - Keep response under 100 words
  `;
}

export async function generateAccountabilityMessage(
  userId: string,
  milestone: string,
  commitment: string
): Promise<string> {
  try {
    const lastWeekReflections = await findSimilarPatterns(
      userId,
      `milestone: ${milestone} commitment`,
      {
        type: 'milestone-review',
        milestoneId: milestone,
        limit: 1
      }
    );
    
    const lastCommitment = lastWeekReflections.length > 0
      ? extractCommitment(lastWeekReflections[0].metadata.content)
      : null;
    
    const prompt = `
      Generate a brief accountability check-in message.
      
      Current commitment: "${commitment}"
      ${lastCommitment ? `Last week's commitment: "${lastCommitment}"` : ''}
      
      Create a supportive but direct message that:
      1. Acknowledges their commitment
      2. ${lastCommitment ? 'References whether they followed through on last week' : 'Encourages follow-through'}
      3. Offers a specific tip or reminder
      
      Keep it under 50 words. Be warm but accountable.
    `;
    
    const response = await openai.chat.completions.create({
      model: 'gpt-4',
      messages: [
        { 
          role: 'system', 
          content: 'You are an accountability partner who helps people follow through on commitments.' 
        },
        { role: 'user', content: prompt }
      ],
      temperature: 0.7,
      max_tokens: 100
    });
    
    return response.choices[0].message.content || 'Remember your commitment. You\'ve got this!';
  } catch (error) {
    console.error('Error generating accountability message:', error);
    return 'Remember your commitment for this week. You can do this!';
  }
}

function extractCommitment(reflectionContent: string): string | null {
  const commitmentPatterns = [
    /commit to (.+?)(?:\.|$)/i,
    /will (.+?)(?:\.|$)/i,
    /going to (.+?)(?:\.|$)/i,
    /next week.*?(.+?)(?:\.|$)/i
  ];
  
  for (const pattern of commitmentPatterns) {
    const match = reflectionContent.match(pattern);
    if (match) {
      return match[1].trim();
    }
  }
  
  return null;
}

export async function identifyPatterns(
  userId: string,
  milestoneId: string,
  timeframeDays: number = 30
): Promise<{
  successPatterns: string[];
  strugglePatterns: string[];
  recommendations: string[];
}> {
  try {
    const reflections = await findSimilarPatterns(
      userId,
      `milestone: ${milestoneId}`,
      {
        type: 'milestone-review',
        milestoneId,
        limit: 10
      }
    );
    
    const onTrackReflections = reflections.filter(
      r => r.metadata.healthStatus === 'on-track'
    );
    const offTrackReflections = reflections.filter(
      r => r.metadata.healthStatus === 'off-track' || r.metadata.healthStatus === 'at-risk'
    );
    
    const successPatterns = extractPatterns(onTrackReflections, 'success');
    const strugglePatterns = extractPatterns(offTrackReflections, 'struggle');
    
    const recommendations = await generateRecommendations(
      successPatterns,
      strugglePatterns
    );
    
    return {
      successPatterns,
      strugglePatterns,
      recommendations
    };
  } catch (error) {
    console.error('Error identifying patterns:', error);
    return {
      successPatterns: [],
      strugglePatterns: [],
      recommendations: ['Keep tracking your progress to identify patterns.']
    };
  }
}

function extractPatterns(reflections: any[], type: 'success' | 'struggle'): string[] {
  const patterns: string[] = [];
  const keywords = type === 'success' 
    ? ['helped', 'worked', 'successful', 'achieved', 'consistent']
    : ['struggled', 'difficult', 'failed', 'missed', 'challenge'];
  
  reflections.forEach(r => {
    const content = r.metadata.content?.toLowerCase() || '';
    keywords.forEach(keyword => {
      if (content.includes(keyword)) {
        const sentence = extractSentenceWithKeyword(content, keyword);
        if (sentence) patterns.push(sentence);
      }
    });
  });
  
  return [...new Set(patterns)].slice(0, 3);
}

function extractSentenceWithKeyword(text: string, keyword: string): string | null {
  const sentences = text.split(/[.!?]+/);
  const sentence = sentences.find(s => s.toLowerCase().includes(keyword));
  return sentence ? sentence.trim() : null;
}

async function generateRecommendations(
  successPatterns: string[],
  strugglePatterns: string[]
): Promise<string[]> {
  if (successPatterns.length === 0 && strugglePatterns.length === 0) {
    return ['Continue tracking to build more data for personalized recommendations.'];
  }
  
  try {
    const prompt = `
      Based on these patterns, provide 2-3 specific recommendations:
      
      Success patterns:
      ${successPatterns.join('\n') || 'None identified yet'}
      
      Struggle patterns:
      ${strugglePatterns.join('\n') || 'None identified yet'}
      
      Generate actionable recommendations that:
      1. Build on what's working
      2. Address specific struggles
      3. Are concrete and implementable
      
      Return only the recommendations, one per line, under 20 words each.
    `;
    
    const response = await openai.chat.completions.create({
      model: 'gpt-4',
      messages: [
        { 
          role: 'system', 
          content: 'You are a coach providing specific, actionable recommendations based on patterns.' 
        },
        { role: 'user', content: prompt }
      ],
      temperature: 0.7,
      max_tokens: 150
    });
    
    const recommendations = response.choices[0].message.content
      ?.split('\n')
      .filter(r => r.trim())
      .slice(0, 3) || ['Keep building on your current progress.'];
      
    return recommendations;
  } catch (error) {
    console.error('Error generating recommendations:', error);
    return ['Continue your current approach and adjust as needed.'];
  }
}