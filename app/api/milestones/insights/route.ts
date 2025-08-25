import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { findSimilarPatterns } from '@/lib/pinecone';
import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const searchParams = request.nextUrl.searchParams;
    const milestoneId = searchParams.get('milestone_id');
    
    if (!milestoneId) {
      return NextResponse.json({ error: 'Milestone ID required' }, { status: 400 });
    }

    const { data: milestone } = await supabase
      .from('goals')
      .select('*')
      .eq('id', milestoneId)
      .eq('user_id', user.id)
      .single();

    if (!milestone) {
      return NextResponse.json({ error: 'Milestone not found' }, { status: 404 });
    }

    const allReviews = await findSimilarPatterns(
      user.id,
      `milestone: ${milestoneId}`,
      {
        type: 'milestone-review',
        milestoneId,
        limit: 20
      }
    );

    const patterns = analyzeReflectionPatterns(allReviews);
    const insights = await generateInsights(patterns, milestone);

    return NextResponse.json({ patterns, insights });
  } catch (error) {
    console.error('Error generating insights:', error);
    return NextResponse.json({ error: 'Failed to generate insights' }, { status: 500 });
  }
}

interface PatternAnalysis {
  healthTrend: Array<{ date: string; status: string }>;
  commonThemes: string[];
  triggers: {
    positive: string[];
    negative: string[];
  };
  consistency: number;
}

function analyzeReflectionPatterns(reviews: any[]): PatternAnalysis {
  const healthTrend = reviews
    .filter(r => r.metadata.healthStatus)
    .map(r => ({
      date: r.metadata.timestamp,
      status: r.metadata.healthStatus
    }))
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  const allContent = reviews
    .map(r => r.metadata.content)
    .join(' ');

  const commonThemes = extractCommonThemes(allContent);
  const triggers = identifyTriggers(reviews);
  
  const consistency = calculateConsistency(healthTrend);

  return { healthTrend, commonThemes, triggers, consistency };
}

function extractCommonThemes(content: string): string[] {
  const words = content.toLowerCase().split(/\s+/);
  const frequency: Record<string, number> = {};
  
  const stopWords = new Set(['the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'was', 'is', 'are', 'were', 'been', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could', 'should', 'may', 'might', 'must', 'can', 'this', 'that', 'these', 'those', 'i', 'you', 'he', 'she', 'it', 'we', 'they', 'what', 'which', 'who', 'when', 'where', 'why', 'how', 'all', 'each', 'every', 'both', 'few', 'more', 'most', 'other', 'some', 'such', 'only', 'own', 'same', 'so', 'than', 'too', 'very', 'just', 'my']);
  
  words.forEach(word => {
    if (word.length > 4 && !stopWords.has(word)) {
      frequency[word] = (frequency[word] || 0) + 1;
    }
  });
  
  return Object.entries(frequency)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 5)
    .map(([word]) => word);
}

function identifyTriggers(reviews: any[]): { positive: string[]; negative: string[] } {
  const positive: string[] = [];
  const negative: string[] = [];
  
  reviews.forEach(review => {
    const status = review.metadata.healthStatus;
    const content = review.metadata.content?.toLowerCase() || '';
    
    if (status === 'on-track' && content.includes('because')) {
      const reasonMatch = content.match(/because\s+([^.!?]+)/);
      if (reasonMatch) positive.push(reasonMatch[1].trim());
    }
    
    if (status === 'off-track' && (content.includes('struggled') || content.includes('difficult'))) {
      const struggleMatch = content.match(/(struggled|difficult)\s+with\s+([^.!?]+)/);
      if (struggleMatch) negative.push(struggleMatch[2].trim());
    }
  });
  
  return {
    positive: [...new Set(positive)].slice(0, 3),
    negative: [...new Set(negative)].slice(0, 3)
  };
}

function calculateConsistency(healthTrend: Array<{ date: string; status: string }>): number {
  if (healthTrend.length < 2) return 0;
  
  const onTrackCount = healthTrend.filter(h => h.status === 'on-track').length;
  return onTrackCount / healthTrend.length;
}

async function generateInsights(patterns: PatternAnalysis, milestone: any): Promise<string> {
  try {
    const prompt = `
      Based on this milestone review data, provide 2-3 actionable insights.
      
      Milestone: "${milestone.goal_text}"
      
      Health Trend: ${patterns.healthTrend.map(h => `${h.status}`).join(' → ')}
      Consistency Score: ${(patterns.consistency * 100).toFixed(0)}%
      Common Themes: ${patterns.commonThemes.join(', ')}
      Positive Triggers: ${patterns.triggers.positive.join(', ') || 'none identified'}
      Negative Triggers: ${patterns.triggers.negative.join(', ') || 'none identified'}
      
      Provide brief, specific insights that:
      1. Identify what's working or not working
      2. Suggest concrete adjustments
      3. Are encouraging but honest
      
      Keep total response under 100 words.
    `;
    
    const response = await openai.chat.completions.create({
      model: 'gpt-4',
      messages: [
        {
          role: 'system',
          content: 'You are an insightful coach analyzing patterns in goal achievement.'
        },
        { role: 'user', content: prompt }
      ],
      temperature: 0.7,
      max_tokens: 150
    });
    
    return response.choices[0].message.content || 'Continue reflecting on your progress and adjusting your approach.';
  } catch (error) {
    console.error('Error generating insights:', error);
    return 'Keep tracking your progress. Patterns will emerge over time.';
  }
}