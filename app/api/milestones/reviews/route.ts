import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { calculateMilestoneHealth, type GoalPerformance } from '@/lib/milestone-health';
import { storeMemory } from '@/lib/pinecone';

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const searchParams = request.nextUrl.searchParams;
    const date = searchParams.get('date') || new Date().toISOString().split('T')[0];
    
    const { data: milestonesDue, error } = await supabase
      .from('goals')
      .select(`
        *,
        child_connections:goal_connections!parent_goal_id(
          weight,
          child_goal:goals!child_goal_id(*)
        )
      `)
      .eq('user_id', user.id)
      .eq('goal_level', 'milestone')
      .eq('milestone_type', 'identity')
      .lte('next_review_date', date)
      .not('review_cadence', 'eq', 'none')
      .eq('status', 'active');

    if (error) {
      console.error('Error fetching milestones due for review:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    
    return NextResponse.json({ milestones_due: milestonesDue || [] });
  } catch (error) {
    console.error('Error in GET /api/milestones/reviews:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { 
      milestone_id,
      milestone_text,
      reflection_responses,
      review_date = new Date().toISOString().split('T')[0]
    } = body;

    if (!milestone_id || !reflection_responses) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const { data: milestone, error: milestoneError } = await supabase
      .from('goals')
      .select(`
        *,
        child_connections:goal_connections!parent_goal_id(
          weight,
          child_goal:goals!child_goal_id(*)
        )
      `)
      .eq('id', milestone_id)
      .eq('user_id', user.id)
      .single();

    if (milestoneError || !milestone) {
      return NextResponse.json({ error: 'Milestone not found' }, { status: 404 });
    }

    const endDate = new Date(review_date);
    const startDate = new Date(endDate);
    startDate.setDate(startDate.getDate() - 7);

    const { data: checkinsData } = await supabase
      .from('checkins')
      .select('*')
      .eq('user_id', user.id)
      .gte('date', startDate.toISOString().split('T')[0])
      .lte('date', review_date);

    const linkedGoalsPerformance: GoalPerformance[] = (milestone.child_connections || []).map((connection: any) => {
      const goal = connection.child_goal;
      const relevantCheckins = checkinsData?.filter(c => {
        const checkinDate = new Date(c.date);
        return checkinDate >= startDate && checkinDate <= endDate;
      }) || [];

      let completed = 0;
      let required = 7;

      if (goal.frequency === 'daily') {
        completed = relevantCheckins.filter(c => c.goals_completed?.[goal.id]).length;
      } else if (goal.frequency === 'weekly') {
        required = 1;
        completed = relevantCheckins.some(c => c.goals_completed?.[goal.id]) ? 1 : 0;
      } else if (goal.frequency === 'one-time') {
        required = 1;
        completed = goal.status === 'completed' ? 1 : 0;
      }

      return {
        goal,
        weight: connection.weight || 1,
        periodPerformance: { completed, required }
      };
    });

    const healthScore = calculateMilestoneHealth(linkedGoalsPerformance);

    const { data: review, error: reviewError } = await supabase
      .from('milestone_reviews')
      .insert({
        user_id: user.id,
        milestone_id,
        review_date,
        health_score: healthScore.score,
        health_status: healthScore.status,
        reflection_responses,
        linked_goals_performance: healthScore.goalScores
      })
      .select()
      .single();

    if (reviewError) {
      console.error('Error creating milestone review:', reviewError);
      return NextResponse.json({ error: reviewError.message }, { status: 500 });
    }

    const reflectionContent = formatReflectionForMemory({
      milestone_text: milestone_text || milestone.goal_text,
      health_status: healthScore.status,
      reflection_responses,
      linked_goals_performance: healthScore.goalScores
    });
    
    try {
      await storeMemory(
        user.id,
        reflectionContent,
        {
          type: 'milestone-review',
          milestoneId: milestone_id,
          timestamp: new Date().toISOString(),
          healthStatus: healthScore.status,
          reflectionPrompts: reflection_responses.map((r: any) => r.prompt),
          category: milestone.category,
          content: reflectionContent
        }
      );
    } catch (pineconeError) {
      console.error('Error storing in Pinecone:', pineconeError);
    }

    const { error: updateError } = await supabase.rpc('update_next_review_date', {
      p_milestone_id: milestone_id
    });

    if (updateError) {
      console.error('Error updating next review date:', updateError);
    }

    const aiSummary = await generateReviewSummary(review, milestone, user.id);

    return NextResponse.json({ 
      review, 
      aiSummary,
      healthScore 
    });
  } catch (error) {
    console.error('Error in POST /api/milestones/reviews:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

function formatReflectionForMemory(data: {
  milestone_text: string;
  health_status: string;
  reflection_responses: Array<{prompt: string; response: string}>;
  linked_goals_performance: Record<string, number>;
}): string {
  const responses = data.reflection_responses
    .map(r => `Q: ${r.prompt}\nA: ${r.response}`)
    .join('\n\n');
    
  const goalPerformance = Object.entries(data.linked_goals_performance)
    .map(([goalId, score]) => `Goal ${goalId}: ${(score * 100).toFixed(0)}%`)
    .join(', ');
  
  return `
Milestone Review: ${data.milestone_text}
Date: ${new Date().toISOString().split('T')[0]}
Health Status: ${data.health_status}

Reflections:
${responses}

Goal Performance:
${goalPerformance}
  `.trim();
}

async function generateReviewSummary(review: any, milestone: any, userId: string): Promise<string> {
  try {
    const responses = review.reflection_responses
      .map((r: any) => `${r.prompt}: ${r.response}`)
      .join('\n');
      
    return `Review completed for "${milestone.goal_text}". Health status: ${review.health_status}. Key reflections captured.`;
  } catch (error) {
    console.error('Error generating AI summary:', error);
    return 'Review completed successfully.';
  }
}