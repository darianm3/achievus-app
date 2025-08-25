import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';
import { startOfWeek, endOfWeek, format } from 'date-fns';

export async function GET() {
  try {
    const supabase = await createClient();
    
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const today = new Date();
    const weekStart = startOfWeek(today, { weekStartsOn: 1 });
    const weekEnd = endOfWeek(today, { weekStartsOn: 1 });

    // Get all activities for this week
    const { data: weekActivities } = await supabase
      .from('activities')
      .select(`
        *,
        activity_type:activity_types(*)
      `)
      .eq('user_id', user.id)
      .gte('timestamp', weekStart.toISOString())
      .lte('timestamp', weekEnd.toISOString())
      .order('timestamp', { ascending: false });

    // Get today's checkin goals
    const todayStr = format(today, 'yyyy-MM-dd');
    const { data: checkin } = await supabase
      .from('checkins')
      .select('*')
      .eq('user_id', user.id)
      .eq('date', todayStr)
      .single();

    // Get goals with their linked activities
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

    // Process each planned goal
    let goalProgress: any = {};
    
    if (checkin?.goals_planned) {
      for (const plannedGoal of checkin.goals_planned) {
        const goal = goals?.find(g => g.id === plannedGoal.id);
        
        if (goal) {
          const linkedActivities = goal.goal_activities || [];
          
          // Get linked activity type IDs and categories
          const linkedTypeIds = linkedActivities
            .filter((la: any) => la.activity_type_id)
            .map((la: any) => la.activity_type_id);
          
          const linkedCategories = linkedActivities
            .filter((la: any) => la.activity_category)
            .map((la: any) => la.activity_category);
          
          // Find matching activities for this week
          const matchingActivities = (weekActivities || []).filter((activity: any) => {
            // Check if activity type matches
            if (linkedTypeIds.includes(activity.activity_type_id)) {
              return true;
            }
            // Check if category matches
            if (activity.activity_type?.category && linkedCategories.includes(activity.activity_type.category)) {
              return true;
            }
            return false;
          });
          
          // Calculate total
          const totalValue = matchingActivities.reduce((sum: number, activity: any) => {
            return sum + (activity.quantity || 0);
          }, 0);
          
          goalProgress[plannedGoal.id] = {
            goal_id: plannedGoal.id,
            goal_text: plannedGoal.goal_text,
            frequency: plannedGoal.frequency,
            target_value: plannedGoal.target_value,
            target_unit: plannedGoal.target_unit,
            linked_activity_types: linkedActivities.map((la: any) => ({
              id: la.activity_type_id,
              name: la.activity_type?.display_name,
              category: la.activity_category
            })),
            linked_type_ids: linkedTypeIds,
            linked_categories: linkedCategories,
            matching_activities_count: matchingActivities.length,
            total_value: totalValue,
            matching_activities: matchingActivities.map((a: any) => ({
              id: a.id,
              type: a.activity_type?.display_name,
              type_id: a.activity_type_id,
              category: a.activity_type?.category,
              quantity: a.quantity,
              timestamp: a.timestamp,
              day: format(new Date(a.timestamp), 'EEEE')
            }))
          };
        }
      }
    }

    return NextResponse.json({
      week_range: {
        start: format(weekStart, 'yyyy-MM-dd'),
        end: format(weekEnd, 'yyyy-MM-dd'),
        start_day: format(weekStart, 'EEEE'),
        end_day: format(weekEnd, 'EEEE')
      },
      total_activities_this_week: weekActivities?.length || 0,
      all_week_activities: weekActivities?.map((a: any) => ({
        id: a.id,
        type: a.activity_type?.display_name,
        type_id: a.activity_type_id,
        category: a.activity_type?.category,
        quantity: a.quantity,
        timestamp: a.timestamp,
        day: format(new Date(a.timestamp), 'EEEE')
      })),
      goals_progress: goalProgress,
      checkin_date: todayStr,
      goals_planned_count: checkin?.goals_planned?.length || 0
    });

  } catch (error) {
    console.error('Debug endpoint error:', error);
    return NextResponse.json(
      { error: 'Internal server error', details: error },
      { status: 500 }
    );
  }
}