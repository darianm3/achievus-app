import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    
    if (authError || !user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const weekStartStr = searchParams.get('week_start');
    
    // Calculate week start (default to current week)
    let weekStart: Date;
    if (weekStartStr) {
      weekStart = new Date(weekStartStr);
    } else {
      weekStart = new Date();
      const day = weekStart.getDay();
      const diff = weekStart.getDate() - day; // Adjust to Sunday
      weekStart = new Date(weekStart.setDate(diff));
    }
    weekStart.setHours(0, 0, 0, 0);

    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 6);
    weekEnd.setHours(23, 59, 59, 999);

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

    // Get all activities for the week
    const { data: weekActivities, error: activitiesError } = await supabase
      .from('activities')
      .select(`
        *,
        activity_type:activity_types(*)
      `)
      .eq('user_id', user.id)
      .gte('timestamp', weekStart.toISOString())
      .lte('timestamp', weekEnd.toISOString())
      .order('timestamp', { ascending: true });

    if (activitiesError) {
      return NextResponse.json(
        { error: activitiesError.message },
        { status: 500 }
      );
    }

    // Calculate progress for each goal for each day
    const dailyProgress: any = {};
    const weekDays: string[] = [];
    
    for (let i = 0; i < 7; i++) {
      const currentDay = new Date(weekStart);
      currentDay.setDate(currentDay.getDate() + i);
      const dayStr = currentDay.toISOString().split('T')[0];
      weekDays.push(dayStr);
      
      dailyProgress[dayStr] = {};
      
      (goals || []).forEach(goal => {
        const dayActivities = (weekActivities || []).filter(a => {
          const activityDate = new Date(a.timestamp).toISOString().split('T')[0];
          return activityDate === dayStr;
        });

        const linkedActivities = goal.goal_activities || [];
        let totalProgress = 0;
        let relevantActivities: any[] = [];

        dayActivities.forEach((activity: any) => {
          const link = linkedActivities.find((la: any) =>
            la.activity_type_id === activity.activity_type_id ||
            la.activity_category === activity.activity_type.category
          );

          if (link) {
            relevantActivities.push(activity);
            const value = activity.quantity * (link.impact_multiplier || 1);
            if (link.impact_direction === 'positive') {
              totalProgress += value;
            } else {
              totalProgress -= value;
            }
          }
        });

        dailyProgress[dayStr][goal.id] = {
          goal_text: goal.goal_text,
          progress: totalProgress,
          target: goal.target_value,
          percentage: goal.target_value
            ? Math.min(100, Math.max(0, (totalProgress / goal.target_value) * 100))
            : 0,
          activities_count: relevantActivities.length,
          completed: goal.target_value ? totalProgress >= goal.target_value : false
        };
      });
    }

    // Calculate weekly totals for each goal
    const weeklyTotals = (goals || []).map(goal => {
      let weekTotal = 0;
      let daysActive = 0;
      let daysCompleted = 0;

      weekDays.forEach(day => {
        const dayData = dailyProgress[day][goal.id];
        weekTotal += dayData.progress;
        if (dayData.activities_count > 0) daysActive++;
        if (dayData.completed) daysCompleted++;
      });

      const weeklyTarget = goal.frequency === 'weekly' 
        ? goal.target_value 
        : (goal.target_value || 0) * 7;

      return {
        goal,
        week_total: weekTotal,
        weekly_target: weeklyTarget,
        days_active: daysActive,
        days_completed: daysCompleted,
        weekly_percentage: weeklyTarget
          ? Math.min(100, Math.max(0, (weekTotal / weeklyTarget) * 100))
          : 0,
        average_daily: weekTotal / 7
      };
    });

    // Activity distribution analysis
    const activityDistribution: any = {};
    (weekActivities || []).forEach(activity => {
      const category = activity.activity_type.category;
      if (!activityDistribution[category]) {
        activityDistribution[category] = {
          count: 0,
          total_quantity: 0,
          activities: []
        };
      }
      activityDistribution[category].count++;
      activityDistribution[category].total_quantity += activity.quantity;
      activityDistribution[category].activities.push(activity.activity_type.display_name);
    });

    // Week summary
    const summary = {
      week_start: weekStart.toISOString().split('T')[0],
      week_end: weekEnd.toISOString().split('T')[0],
      total_activities: weekActivities?.length || 0,
      goals_met: weeklyTotals.filter(g => g.weekly_percentage >= 100).length,
      goals_partial: weeklyTotals.filter(g => g.weekly_percentage > 0 && g.weekly_percentage < 100).length,
      goals_missed: weeklyTotals.filter(g => g.weekly_percentage === 0).length,
      most_active_day: findMostActiveDay(dailyProgress, weekDays),
      activity_distribution: activityDistribution
    };

    return NextResponse.json({
      week_days: weekDays,
      daily_progress: dailyProgress,
      weekly_totals: weeklyTotals,
      activities: weekActivities,
      summary
    });

  } catch (error) {
    console.error('Error calculating weekly progress:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

function findMostActiveDay(dailyProgress: any, weekDays: string[]): string | null {
  let maxActivities = 0;
  let mostActiveDay = null;

  weekDays.forEach(day => {
    const dayData = dailyProgress[day];
    const totalActivities = Object.values(dayData).reduce(
      (sum: number, goal: any) => sum + goal.activities_count,
      0
    );
    
    if (totalActivities > maxActivities) {
      maxActivities = totalActivities;
      mostActiveDay = day;
    }
  });

  return mostActiveDay;
}