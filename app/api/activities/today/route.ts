import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';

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

    // Get today's date range
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    // Fetch today's activities with activity type details
    const { data: activities, error } = await supabase
      .from('activities')
      .select(`
        *,
        activity_type:activity_types(*)
      `)
      .eq('user_id', user.id)
      .gte('timestamp', today.toISOString())
      .lt('timestamp', tomorrow.toISOString())
      .order('timestamp', { ascending: false });

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
    }

    // Group activities by category for easier display
    interface ActivityWithType {
      activity_type: {
        category: string;
        is_positive?: boolean;
      };
    }
    
    const activitiesByCategory = activities?.reduce<Record<string, ActivityWithType[]>>((acc, activity: ActivityWithType) => {
      const category = activity.activity_type.category;
      if (!acc[category]) {
        acc[category] = [];
      }
      acc[category].push(activity);
      return acc;
    }, {}) || {};

    // Calculate summary statistics
    const summary = {
      total_activities: activities?.length || 0,
      categories_touched: Object.keys(activitiesByCategory).length,
      positive_activities: activities?.filter((a: ActivityWithType) => a.activity_type.is_positive === true).length || 0,
      negative_activities: activities?.filter((a: ActivityWithType) => a.activity_type.is_positive === false).length || 0,
    };

    return NextResponse.json({
      activities,
      activities_by_category: activitiesByCategory,
      summary
    });

  } catch (error) {
    console.error('Error fetching today\'s activities:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}