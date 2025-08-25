import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';
import { format } from 'date-fns';

export async function GET() {
  try {
    const supabase = await createClient();
    
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const today = format(new Date(), 'yyyy-MM-dd');

    // Get planning data
    const { data: checkin } = await supabase
      .from('checkins')
      .select('*')
      .eq('user_id', user.id)
      .eq('date', today)
      .single();

    // Get all active goals
    const { data: goals } = await supabase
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

    // Get today's activities
    const todayStart = new Date(today);
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date(today);
    todayEnd.setHours(23, 59, 59, 999);

    const { data: activities } = await supabase
      .from('activities')
      .select(`
        *,
        activity_type:activity_types(*)
      `)
      .eq('user_id', user.id)
      .gte('timestamp', todayStart.toISOString())
      .lte('timestamp', todayEnd.toISOString());

    // Build progress map
    let goalProgress: any = {};
    
    if (checkin?.goals_planned) {
      for (const plannedGoal of checkin.goals_planned) {
        const goal = goals?.find(g => g.id === plannedGoal.id);
        
        if (goal) {
          const linkedActivities = goal.goal_activities || [];
          let totalValue = 0;
          let activityCount = 0;
          
          // Get activity type IDs and categories
          const activityTypeIds = linkedActivities
            .filter((la: any) => la.activity_type_id)
            .map((la: any) => la.activity_type_id);
          
          const categories = linkedActivities
            .filter((la: any) => la.activity_category)
            .map((la: any) => la.activity_category);
          
          // Count matching activities
          const matchingActivities = (activities || []).filter((activity: any) => {
            // Check if activity type matches
            if (activityTypeIds.includes(activity.activity_type_id)) {
              return true;
            }
            // Check if category matches
            if (categories.includes(activity.activity_type?.category)) {
              return true;
            }
            return false;
          });
          
          // Sum up values
          matchingActivities.forEach((activity: any) => {
            totalValue += activity.quantity || 0;
            activityCount++;
          });
          
          goalProgress[plannedGoal.id] = {
            goal_id: plannedGoal.id,
            goal_text: plannedGoal.goal_text,
            linked_activities: linkedActivities.length,
            activity_type_ids: activityTypeIds,
            categories: categories,
            matching_activities: matchingActivities.length,
            total_value: totalValue,
            activity_count: activityCount,
            activities: matchingActivities.map((a: any) => ({
              type: a.activity_type?.display_name,
              quantity: a.quantity,
              timestamp: a.timestamp
            }))
          };
        } else {
          goalProgress[plannedGoal.id] = {
            goal_id: plannedGoal.id,
            goal_text: plannedGoal.goal_text,
            error: 'Goal not found in active goals'
          };
        }
      }
    }

    return NextResponse.json({
      date: today,
      checkin_exists: !!checkin,
      goals_planned: checkin?.goals_planned || [],
      active_goals_count: goals?.length || 0,
      todays_activities_count: activities?.length || 0,
      goal_progress: goalProgress,
      raw_activities: activities?.map((a: any) => ({
        type: a.activity_type?.display_name,
        category: a.activity_type?.category,
        quantity: a.quantity,
        timestamp: a.timestamp
      }))
    });

  } catch (error) {
    console.error('Debug endpoint error:', error);
    return NextResponse.json(
      { error: 'Internal server error', details: error },
      { status: 500 }
    );
  }
}