import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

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

    // First, get all active goals for the user
    const { data: goals, error: goalsError } = await supabase
      .from('goals')
      .select('id')
      .eq('user_id', user.id)
      .eq('status', 'active');

    if (goalsError) {
      console.error('Error fetching goals:', goalsError);
      return NextResponse.json(
        { error: 'Failed to fetch goals' },
        { status: 500 }
      );
    }

    if (!goals || goals.length === 0) {
      return NextResponse.json({
        activity_type_ids: [],
        activity_categories: [],
        message: 'No active goals found'
      });
    }

    // Get all linked activities for these goals
    const goalIds = goals.map(g => g.id);
    const { data: linkedActivities, error: linkedError } = await supabase
      .from('goal_activities')
      .select('activity_type_id, activity_category')
      .in('goal_id', goalIds);

    if (linkedError) {
      console.error('Error fetching linked activities:', linkedError);
      return NextResponse.json(
        { error: 'Failed to fetch linked activities' },
        { status: 500 }
      );
    }

    // Separate activity type IDs and categories
    const activityTypeIds = [...new Set(
      linkedActivities
        ?.filter(la => la.activity_type_id)
        .map(la => la.activity_type_id) || []
    )];
    
    const activityCategories = [...new Set(
      linkedActivities
        ?.filter(la => la.activity_category)
        .map(la => la.activity_category) || []
    )];

    // Fetch the actual activity type details
    let activityTypes = [];
    
    if (activityTypeIds.length > 0) {
      const { data: types, error: typesError } = await supabase
        .from('activity_types')
        .select('*')
        .in('id', activityTypeIds);
      
      if (!typesError && types) {
        activityTypes = types;
      }
    }

    // Also fetch activities by category
    let categoryActivities = [];
    if (activityCategories.length > 0) {
      const { data: catTypes, error: catError } = await supabase
        .from('activity_types')
        .select('*')
        .in('category', activityCategories);
      
      if (!catError && catTypes) {
        categoryActivities = catTypes;
      }
    }

    // Combine and deduplicate
    const allActivities = [...activityTypes];
    categoryActivities.forEach(activity => {
      if (!allActivities.find(a => a.id === activity.id)) {
        allActivities.push(activity);
      }
    });

    return NextResponse.json({
      activity_type_ids: activityTypeIds,
      activity_categories: activityCategories,
      activity_types: allActivities,
      total_goals: goals.length,
      total_linked_activities: allActivities.length
    });

  } catch (error) {
    console.error('Error in linked-to-goals API:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}