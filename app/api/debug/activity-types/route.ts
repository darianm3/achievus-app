import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';

export async function GET() {
  try {
    const supabase = await createClient();
    
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get all activity types
    const { data: activityTypes } = await supabase
      .from('activity_types')
      .select('*')
      .order('display_name');

    // Get goals with linked activities
    const { data: goals } = await supabase
      .from('goals')
      .select(`
        id,
        goal_text,
        goal_activities(
          activity_type_id,
          activity_category,
          activity_type:activity_types(
            id,
            name,
            display_name
          )
        )
      `)
      .eq('user_id', user.id)
      .eq('status', 'active');

    // Group activity types
    const quickLogTypes = activityTypes?.filter(at => at.quick_log) || [];
    const userCreatedTypes = activityTypes?.filter(at => at.name.startsWith('custom_')) || [];
    
    return NextResponse.json({
      total_activity_types: activityTypes?.length || 0,
      quick_log_types: quickLogTypes.map(at => ({
        id: at.id,
        name: at.name,
        display_name: at.display_name,
        icon: at.icon
      })),
      user_created_types: userCreatedTypes.map(at => ({
        id: at.id,
        name: at.name,
        display_name: at.display_name
      })),
      goals_with_links: goals?.map(g => ({
        goal_text: g.goal_text,
        linked_activity_ids: g.goal_activities.map((ga: any) => ga.activity_type_id).filter(Boolean),
        linked_activity_names: g.goal_activities.map((ga: any) => ga.activity_type?.display_name).filter(Boolean),
        linked_categories: g.goal_activities.map((ga: any) => ga.activity_category).filter(Boolean)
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