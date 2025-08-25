import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET() {
  try {
    const supabase = await createClient();
    
    // Get current user
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get all milestone goals with their connected child goals
    const { data: milestones, error } = await supabase
      .from('goals')
      .select(`
        *,
        child_connections:goal_connections!parent_goal_id(
          id,
          weight,
          contribution_type,
          child_goal:goals!child_goal_id(
            id,
            goal_text,
            target_value,
            target_unit,
            frequency,
            goal_direction,
            status,
            category
          )
        ),
        milestone_progress(
          progress_percentage,
          activities_completed,
          goals_met,
          goals_total,
          weekly_trend,
          ai_summary,
          date
        )
      `)
      .eq('user_id', user.id)
      .eq('goal_level', 'milestone')
      .eq('status', 'active')
      .order('target_date', { ascending: true });

    if (error) {
      console.error('Error fetching milestones:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Get today's progress for each milestone
    const today = new Date().toISOString().split('T')[0];
    const milestonesWithProgress = milestones?.map(milestone => {
      const todayProgress = milestone.milestone_progress?.find(
        (p: any) => p.date === today
      );
      
      return {
        ...milestone,
        current_progress: todayProgress?.progress_percentage || 0,
        activities_today: todayProgress?.activities_completed || 0,
        goals_met_today: todayProgress?.goals_met || 0,
        goals_total_today: todayProgress?.goals_total || 0,
        trend: todayProgress?.weekly_trend || null
      };
    });

    return NextResponse.json({ milestones: milestonesWithProgress || [] });
  } catch (error) {
    console.error('Unexpected error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch milestones' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    
    // Get current user
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { 
      goal_text, 
      motivation, 
      target_date,
      category,
      child_goal_ids = []
    } = body;

    // Validate required fields
    if (!goal_text || !motivation) {
      return NextResponse.json(
        { error: 'Goal text and motivation are required' },
        { status: 400 }
      );
    }

    // Create the milestone goal
    const { data: milestone, error: createError } = await supabase
      .from('goals')
      .insert({
        user_id: user.id,
        goal_text,
        motivation,
        category,
        target_date,
        goal_level: 'milestone',
        frequency: 'one-time',
        status: 'active',
        progress_calculation: 'auto'
      })
      .select()
      .single();

    if (createError) {
      console.error('Error creating milestone:', createError);
      return NextResponse.json({ error: createError.message }, { status: 500 });
    }

    // Connect child goals if provided
    if (child_goal_ids.length > 0) {
      const connections = child_goal_ids.map((childId: string) => ({
        parent_goal_id: milestone.id,
        child_goal_id: childId,
        weight: 1.0 / child_goal_ids.length, // Equal weight by default
        contribution_type: 'both'
      }));

      const { error: connectionError } = await supabase
        .from('goal_connections')
        .insert(connections);

      if (connectionError) {
        console.error('Error creating connections:', connectionError);
        // Don't fail the whole operation, just log the error
      }
    }

    // Calculate initial progress
    const { data: progress } = await supabase
      .rpc('calculate_milestone_progress', {
        milestone_id: milestone.id,
        calc_date: new Date().toISOString().split('T')[0]
      });

    return NextResponse.json({ 
      milestone,
      initial_progress: progress?.[0] || {
        progress_percentage: 0,
        activities_completed: 0,
        goals_met: 0,
        goals_total: child_goal_ids.length
      }
    });
  } catch (error) {
    console.error('Unexpected error:', error);
    return NextResponse.json(
      { error: 'Failed to create milestone' },
      { status: 500 }
    );
  }
}