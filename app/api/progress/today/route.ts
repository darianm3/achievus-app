import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';
import { startOfWeek, endOfWeek } from 'date-fns';

export async function GET() {
  try {
    const supabase = await createClient();
    
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    
    if (authError || !user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const today = new Date();
    const todayStr = today.toISOString().split('T')[0];
    
    // Get week boundaries (Monday to Sunday)
    const weekStart = startOfWeek(today, { weekStartsOn: 1 });
    const weekEnd = endOfWeek(today, { weekStartsOn: 1 });

    // Get all active goals for the user
    const { data: goals, error: goalsError } = await supabase
      .from('goals')
      .select(`
        *,
        goal_activities(
          *,
          activity_type:activity_types(*)
        )
      `)
      .eq('user_id', user.id)
      .eq('status', 'active');

    if (goalsError) {
      return NextResponse.json(
        { error: goalsError.message },
        { status: 500 }
      );
    }

    // Calculate progress for each goal
    const progressData = await Promise.all(
      (goals || []).map(async (goal) => {
        // Get today's activities that contribute to this goal
        const linkedActivities = goal.goal_activities || [];
        
        if (linkedActivities.length === 0) {
          return {
            goal,
            progress: 0,
            activities: [],
            percentage: 0,
            status: 'no_activities_linked'
          };
        }

        // Build query for activities
        const activityTypeIds = linkedActivities
          .filter((la: any) => la.activity_type_id)
          .map((la: any) => la.activity_type_id);
        
        const categories = linkedActivities
          .filter((la: any) => la.activity_category)
          .map((la: any) => la.activity_category);

        // Determine the time range based on goal frequency
        let rangeStart: Date;
        let rangeEnd: Date;
        
        if (goal.frequency === 'weekly') {
          // For weekly goals, get activities from the start of the week
          rangeStart = weekStart;
          rangeEnd = weekEnd;
        } else if (goal.frequency === 'monthly') {
          // For monthly goals, get activities from the start of the month
          rangeStart = new Date(today.getFullYear(), today.getMonth(), 1);
          rangeEnd = new Date(today.getFullYear(), today.getMonth() + 1, 0, 23, 59, 59, 999);
        } else {
          // For daily or one-time goals, just get today's activities
          rangeStart = new Date(todayStr);
          rangeStart.setHours(0, 0, 0, 0);
          rangeEnd = new Date(todayStr);
          rangeEnd.setHours(23, 59, 59, 999);
        }

        let activitiesQuery = supabase
          .from('activities')
          .select(`
            *,
            activity_type:activity_types(*)
          `)
          .eq('user_id', user.id)
          .gte('timestamp', rangeStart.toISOString())
          .lte('timestamp', rangeEnd.toISOString());

        // Filter by activity types or categories
        if (activityTypeIds.length > 0) {
          activitiesQuery = activitiesQuery.in('activity_type_id', activityTypeIds);
        }

        const { data: activities } = await activitiesQuery;

        // Filter by categories (done client-side due to join complexity)
        let relevantActivities = activities || [];
        if (categories.length > 0) {
          relevantActivities = relevantActivities.filter((a: any) =>
            categories.includes(a.activity_type.category)
          );
        }

        // Calculate total progress
        let totalProgress = 0;
        relevantActivities.forEach((activity: any) => {
          const link = linkedActivities.find((la: any) =>
            la.activity_type_id === activity.activity_type_id ||
            la.activity_category === activity.activity_type.category
          );

          if (link) {
            const value = activity.quantity * (link.impact_multiplier || 1);
            if (link.impact_direction === 'positive') {
              totalProgress += value;
            } else {
              totalProgress -= value;
            }
          }
        });

        // Calculate percentage
        const percentage = goal.target_value
          ? Math.min(100, Math.max(0, (totalProgress / goal.target_value) * 100))
          : 0;

        // Determine status
        let status = 'in_progress';
        if (percentage >= 100) {
          status = 'completed';
        } else if (percentage === 0) {
          status = 'not_started';
        }

        return {
          goal,
          progress: totalProgress,
          target: goal.target_value,
          activities: relevantActivities,
          percentage,
          status,
          activities_count: relevantActivities.length,
          frequency: goal.frequency,
          period: goal.frequency === 'weekly' ? 'this week' : 
                  goal.frequency === 'monthly' ? 'this month' : 'today'
        };
      })
    );

    // Calculate overall statistics
    const summary = {
      total_goals: progressData.length,
      completed_goals: progressData.filter(p => p.status === 'completed').length,
      in_progress_goals: progressData.filter(p => p.status === 'in_progress').length,
      not_started_goals: progressData.filter(p => p.status === 'not_started').length,
      overall_completion: progressData.length > 0
        ? Math.round(
            progressData.reduce((sum, p) => sum + p.percentage, 0) / progressData.length
          )
        : 0
    };

    return NextResponse.json({
      date: todayStr,
      week_start: weekStart.toISOString().split('T')[0],
      week_end: weekEnd.toISOString().split('T')[0],
      goals_progress: progressData,
      summary
    });

  } catch (error) {
    console.error('Error calculating today\'s progress:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}