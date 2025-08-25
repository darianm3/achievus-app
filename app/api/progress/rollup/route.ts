import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    
    // Get current user
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const date = searchParams.get('date') || new Date().toISOString().split('T')[0];
    const goal_id = searchParams.get('goal_id');

    // Build query
    let query = supabase
      .from('milestone_progress')
      .select(`
        *,
        goal:goals!goal_id(
          id,
          goal_text,
          goal_level,
          target_date,
          category,
          target_value,
          target_unit
        )
      `)
      .eq('user_id', user.id)
      .eq('date', date);

    if (goal_id) {
      query = query.eq('goal_id', goal_id);
    }

    const { data: progressData, error } = await query;

    if (error) {
      console.error('Error fetching rollup progress:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // If no data exists for today, calculate it
    if (!progressData || progressData.length === 0) {
      // Get all milestone goals
      const { data: milestones } = await supabase
        .from('goals')
        .select('id')
        .eq('user_id', user.id)
        .eq('goal_level', 'milestone')
        .eq('status', 'active');

      if (milestones && milestones.length > 0) {
        // Calculate progress for each milestone
        const calculations = await Promise.all(
          milestones.map(async (milestone) => {
            const { data: calculated } = await supabase
              .rpc('calculate_milestone_progress', {
                milestone_id: milestone.id,
                calc_date: date
              });
            
            return {
              goal_id: milestone.id,
              ...calculated?.[0]
            };
          })
        );

        return NextResponse.json({ 
          rollup: calculations,
          calculated_at: new Date().toISOString(),
          from_cache: false
        });
      }
    }

    // Get child goal details for each milestone
    const enrichedData = await Promise.all(
      progressData?.map(async (progress) => {
        const { data: connections } = await supabase
          .from('goal_connections')
          .select(`
            weight,
            contribution_type,
            child_goal:goals!child_goal_id(
              id,
              goal_text,
              target_value,
              frequency,
              status
            )
          `)
          .eq('parent_goal_id', progress.goal_id);

        const { data: childProgress } = await supabase
          .from('daily_progress')
          .select('goal_id, total_value, activity_count')
          .in('goal_id', connections?.map((c: { child_goal: { id: string } | { id: string }[] }) => {
            const childGoal = Array.isArray(c.child_goal) ? c.child_goal[0] : c.child_goal;
            return childGoal?.id;
          }).filter(Boolean) || [])
          .eq('date', date);

        return {
          ...progress,
          child_goals: connections?.map(c => {
            const childGoal = Array.isArray(c.child_goal) ? c.child_goal[0] : c.child_goal;
            return childGoal ? {
              ...childGoal,
              weight: c.weight,
              contribution_type: c.contribution_type,
              today_progress: childProgress?.find(p => p.goal_id === childGoal.id)
            } : null;
          })
        };
      }) || []
    );

    return NextResponse.json({ 
      rollup: enrichedData,
      date,
      from_cache: true
    });
  } catch (error) {
    console.error('Unexpected error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch progress rollup' },
      { status: 500 }
    );
  }
}