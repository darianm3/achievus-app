import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    
    // Get current user
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { activity_ids = [], goal_ids = [] } = body;
    const today = new Date().toISOString().split('T')[0];

    // Get all milestones for the user
    const { data: milestones, error: milestonesError } = await supabase
      .from('goals')
      .select(`
        id,
        goal_text,
        target_date,
        category,
        goal_level,
        created_at
      `)
      .eq('user_id', user.id)
      .eq('goal_level', 'milestone')
      .eq('status', 'active');

    if (milestonesError) {
      console.error('Error fetching milestones:', milestonesError);
      return NextResponse.json({ error: milestonesError.message }, { status: 500 });
    }

    // Calculate impact for each milestone
    const impacts = await Promise.all(
      milestones?.map(async (milestone) => {
        // Get yesterday's progress
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        const yesterdayStr = yesterday.toISOString().split('T')[0];
        
        const { data: yesterdayProgress } = await supabase
          .from('milestone_progress')
          .select('progress_percentage')
          .eq('goal_id', milestone.id)
          .eq('date', yesterdayStr)
          .single();

        // Get today's progress
        const { data: todayProgress } = await supabase
          .rpc('calculate_milestone_progress', {
            milestone_id: milestone.id,
            calc_date: today
          });

        const currentProgress = todayProgress?.[0]?.progress_percentage || 0;
        const previousProgress = yesterdayProgress?.progress_percentage || 0;
        const delta = currentProgress - previousProgress;

        // Get activities that contributed
        const { data: connections } = await supabase
          .from('goal_connections')
          .select('child_goal_id')
          .eq('parent_goal_id', milestone.id);

        const childGoalIds = connections?.map(c => c.child_goal_id) || [];

        // Count activities that contributed
        let contributingActivities = 0;
        if (activity_ids.length > 0 && childGoalIds.length > 0) {
          const { data: activityLinks } = await supabase
            .from('goal_activities')
            .select('activity_type_id')
            .in('goal_id', childGoalIds);

          const { data: activities } = await supabase
            .from('activities')
            .select('id')
            .in('id', activity_ids)
            .in('activity_type_id', activityLinks?.map(l => l.activity_type_id) || []);

          contributingActivities = activities?.length || 0;
        }

        // Calculate days remaining
        const targetDate = milestone.target_date ? new Date(milestone.target_date) : null;
        const daysRemaining = targetDate 
          ? Math.ceil((targetDate.getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24))
          : null;

        // Calculate if on track
        const daysElapsed = targetDate && milestone.created_at
          ? Math.ceil((new Date().getTime() - new Date(milestone.created_at).getTime()) / (1000 * 60 * 60 * 24))
          : 1;
        const expectedProgress = daysRemaining && (daysElapsed + daysRemaining) > 0
          ? (daysElapsed / (daysElapsed + daysRemaining)) * 100
          : 0;
        const onTrack = currentProgress >= expectedProgress;

        return {
          milestone_id: milestone.id,
          milestone_name: milestone.goal_text,
          category: milestone.category,
          target_date: milestone.target_date,
          days_remaining: daysRemaining,
          current_progress: currentProgress,
          progress_delta: delta,
          activities_contributed: contributingActivities,
          goals_contributed: goal_ids.filter((id: string) => childGoalIds.includes(id)).length,
          on_track: onTrack,
          expected_progress: expectedProgress,
          message: generateImpactMessage(milestone.goal_text, delta, currentProgress, daysRemaining, onTrack)
        };
      }) || []
    );

    // Sort by impact (highest delta first)
    impacts.sort((a, b) => Math.abs(b.progress_delta) - Math.abs(a.progress_delta));

    // Generate summary
    const totalImpact = impacts.reduce((sum, i) => sum + Math.abs(i.progress_delta), 0);
    const positiveImpacts = impacts.filter(i => i.progress_delta > 0);
    const milestonesProgressed = positiveImpacts.length;

    return NextResponse.json({ 
      impacts,
      summary: {
        total_impact: totalImpact,
        milestones_progressed: milestonesProgressed,
        milestones_total: impacts.length,
        biggest_impact: impacts[0],
        on_track_count: impacts.filter(i => i.on_track).length
      },
      calculated_at: new Date().toISOString()
    });
  } catch (error) {
    console.error('Unexpected error:', error);
    return NextResponse.json(
      { error: 'Failed to calculate impact' },
      { status: 500 }
    );
  }
}

function generateImpactMessage(
  goalName: string, 
  delta: number, 
  currentProgress: number, 
  daysRemaining: number | null,
  onTrack: boolean
): string {
  if (delta === 0) {
    return `No progress on ${goalName} today`;
  }

  const direction = delta > 0 ? 'closer to' : 'further from';
  const percent = Math.abs(delta).toFixed(1);
  
  let message = `${percent}% ${direction} ${goalName}`;
  
  if (currentProgress >= 100) {
    message = `🎉 Completed ${goalName}!`;
  } else if (daysRemaining !== null) {
    if (daysRemaining <= 7 && !onTrack) {
      message += ` ⚠️ Only ${daysRemaining} days left!`;
    } else if (onTrack && delta > 0) {
      message += ` ✅ On track!`;
    } else if (!onTrack) {
      message += ` - Need to pick up the pace`;
    }
  }

  return message;
}