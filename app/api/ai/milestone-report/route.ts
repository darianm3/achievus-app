import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    
    // Get current user
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { milestone_id, period = 'week' } = body;

    // Get user's personality level
    const { data: userData } = await supabase
      .from('users')
      .select('personality_level')
      .eq('id', user.id)
      .single();

    const personalityLevel = userData?.personality_level || 5;

    // Get milestone details with progress
    const { data: milestone } = await supabase
      .from('goals')
      .select(`
        *,
        milestone_progress(
          progress_percentage,
          activities_completed,
          goals_met,
          goals_total,
          weekly_trend,
          date
        )
      `)
      .eq('id', milestone_id)
      .single();

    if (!milestone) {
      return NextResponse.json({ error: 'Milestone not found' }, { status: 404 });
    }

    // Get connected goals and their progress
    const { data: connections } = await supabase
      .from('goal_connections')
      .select(`
        *,
        child_goal:goals!child_goal_id(
          id,
          goal_text,
          target_value,
          target_unit,
          frequency,
          status
        )
      `)
      .eq('parent_goal_id', milestone_id);

    // Get recent activities for connected goals
    const childGoalIds = connections?.map(c => c.child_goal.id) || [];
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - (period === 'week' ? 7 : 30));

    const { data: recentProgress } = await supabase
      .from('daily_progress')
      .select('*')
      .in('goal_id', childGoalIds)
      .gte('date', startDate.toISOString().split('T')[0])
      .order('date', { ascending: false });

    // Get activity patterns
    const { data: patterns } = await supabase
      .from('activity_patterns')
      .select('*')
      .eq('user_id', user.id)
      .limit(5);

    // Calculate insights
    const currentProgress = milestone.milestone_progress?.[0]?.progress_percentage || 0;
    const daysRemaining = milestone.target_date 
      ? Math.ceil((new Date(milestone.target_date).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24))
      : null;
    
    const requiredDailyProgress = daysRemaining && currentProgress < 100
      ? (100 - currentProgress) / daysRemaining
      : 0;

    const averageDailyProgress = recentProgress?.length 
      ? recentProgress.reduce((sum, p) => sum + (p.total_value || 0), 0) / recentProgress.length
      : 0;

    const onTrack = averageDailyProgress >= requiredDailyProgress;

    // Generate AI analysis
    const systemPrompt = getSystemPrompt(personalityLevel);
    const userPrompt = `
    Analyze this milestone progress and provide insights:
    
    Milestone: ${milestone.goal_text}
    Current Progress: ${currentProgress}%
    Target Date: ${milestone.target_date || 'No deadline'}
    Days Remaining: ${daysRemaining || 'No deadline'}
    
    Connected Goals (${connections?.length || 0}):
    ${connections?.map(c => `- ${c.child_goal.goal_text} (${c.child_goal.frequency})`).join('\n')}
    
    Recent Progress (last ${period}):
    - Average daily progress: ${averageDailyProgress.toFixed(1)}%
    - Required daily progress: ${requiredDailyProgress.toFixed(1)}%
    - Status: ${onTrack ? 'ON TRACK' : 'BEHIND SCHEDULE'}
    
    Patterns Detected:
    ${patterns?.map(p => p.pattern_description).join('\n') || 'No patterns yet'}
    
    Provide:
    1. Progress assessment (be specific about what's working/not working)
    2. Key bottlenecks or obstacles
    3. Specific recommendations for next week
    4. Motivational message based on personality level ${personalityLevel}
    
    Keep it concise and actionable. Format as JSON with keys: assessment, bottlenecks, recommendations, motivation.
    `;

    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ],
      response_format: { type: 'json_object' },
      temperature: 0.7,
      max_tokens: 500
    });

    const aiAnalysis = JSON.parse(completion.choices[0].message.content || '{}');

    // Store the report in milestone_progress
    await supabase
      .from('milestone_progress')
      .upsert({
        user_id: user.id,
        goal_id: milestone_id,
        date: new Date().toISOString().split('T')[0],
        progress_percentage: currentProgress,
        activities_completed: milestone.milestone_progress?.[0]?.activities_completed || 0,
        goals_met: milestone.milestone_progress?.[0]?.goals_met || 0,
        goals_total: connections?.length || 0,
        weekly_trend: onTrack ? 'improving' : 'declining',
        ai_summary: aiAnalysis.assessment
      });

    return NextResponse.json({
      milestone: {
        id: milestone.id,
        name: milestone.goal_text,
        progress: currentProgress,
        target_date: milestone.target_date,
        days_remaining: daysRemaining
      },
      analysis: aiAnalysis,
      metrics: {
        on_track: onTrack,
        average_daily_progress: averageDailyProgress,
        required_daily_progress: requiredDailyProgress,
        connected_goals: connections?.length || 0,
        active_goals: connections?.filter(c => c.child_goal.status === 'active').length || 0
      },
      generated_at: new Date().toISOString()
    });
  } catch (error) {
    console.error('Error generating milestone report:', error);
    return NextResponse.json(
      { error: 'Failed to generate milestone report' },
      { status: 500 }
    );
  }
}

function getSystemPrompt(personalityLevel: number): string {
  const basePrompt = `You are an AI accountability coach analyzing milestone progress. `;
  
  if (personalityLevel <= 3) {
    return basePrompt + `Be gentle, supportive, and encouraging. Focus on small wins and positive reinforcement. Avoid harsh criticism.`;
  } else if (personalityLevel <= 6) {
    return basePrompt + `Be balanced and constructive. Point out both successes and areas for improvement. Be direct but not harsh.`;
  } else if (personalityLevel <= 8) {
    return basePrompt + `Be firm and direct. Call out excuses and patterns. Push for better performance. Don't sugarcoat the truth.`;
  } else {
    return basePrompt + `Be brutally honest and demanding. No excuses accepted. Call out laziness and procrastination directly. Use tough love to drive results.`;
  }
}