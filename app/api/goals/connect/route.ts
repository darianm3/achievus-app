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
    const { 
      child_goal_id, 
      parent_goal_id,
      weight = 1.0,
      contribution_type = 'both'
    } = body;

    // Validate required fields
    if (!child_goal_id || !parent_goal_id) {
      return NextResponse.json(
        { error: 'Both child_goal_id and parent_goal_id are required' },
        { status: 400 }
      );
    }

    // Verify both goals belong to the user
    const { data: goals, error: goalsError } = await supabase
      .from('goals')
      .select('id, goal_text, goal_level')
      .eq('user_id', user.id)
      .in('id', [child_goal_id, parent_goal_id]);

    if (goalsError || goals?.length !== 2) {
      return NextResponse.json(
        { error: 'Invalid goal IDs or goals not found' },
        { status: 400 }
      );
    }

    // Prevent circular connections
    const parentGoal = goals.find(g => g.id === parent_goal_id);
    const childGoal = goals.find(g => g.id === child_goal_id);

    if (parentGoal?.goal_level === 'activity_target' && childGoal?.goal_level === 'milestone') {
      return NextResponse.json(
        { error: 'Cannot connect a milestone as child of an activity target' },
        { status: 400 }
      );
    }

    // Check if connection already exists
    const { data: existingConnection } = await supabase
      .from('goal_connections')
      .select('id')
      .eq('child_goal_id', child_goal_id)
      .eq('parent_goal_id', parent_goal_id)
      .single();

    if (existingConnection) {
      return NextResponse.json(
        { error: 'Connection already exists between these goals' },
        { status: 400 }
      );
    }

    // Create the connection
    const { data: connection, error: createError } = await supabase
      .from('goal_connections')
      .insert({
        child_goal_id,
        parent_goal_id,
        weight: Math.min(1, Math.max(0, weight)), // Ensure weight is between 0 and 1
        contribution_type
      })
      .select()
      .single();

    if (createError) {
      console.error('Error creating connection:', createError);
      return NextResponse.json({ error: createError.message }, { status: 500 });
    }

    // Trigger progress recalculation for the parent goal
    const { data: updatedProgress } = await supabase
      .rpc('calculate_milestone_progress', {
        milestone_id: parent_goal_id,
        calc_date: new Date().toISOString().split('T')[0]
      });

    return NextResponse.json({ 
      connection,
      parent_goal: parentGoal,
      child_goal: childGoal,
      updated_progress: updatedProgress?.[0]
    });
  } catch (error) {
    console.error('Unexpected error:', error);
    return NextResponse.json(
      { error: 'Failed to connect goals' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const supabase = await createClient();
    
    // Get current user
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { child_goal_id, parent_goal_id, weight } = body;

    if (!child_goal_id || !parent_goal_id || weight === undefined) {
      return NextResponse.json(
        { error: 'child_goal_id, parent_goal_id, and weight are required' },
        { status: 400 }
      );
    }

    // Verify the connection exists and user owns the goals
    const { data: connection, error: fetchError } = await supabase
      .from('goal_connections')
      .select(`
        id,
        child_goal:goals!child_goal_id(user_id),
        parent_goal:goals!parent_goal_id(user_id)
      `)
      .eq('child_goal_id', child_goal_id)
      .eq('parent_goal_id', parent_goal_id)
      .single();

    if (fetchError || !connection) {
      return NextResponse.json(
        { error: 'Connection not found' },
        { status: 404 }
      );
    }

    // Verify user owns both goals
    const childGoal = Array.isArray(connection.child_goal) ? connection.child_goal[0] : connection.child_goal;
    const parentGoal = Array.isArray(connection.parent_goal) ? connection.parent_goal[0] : connection.parent_goal;
    
    if (childGoal?.user_id !== user.id || 
        parentGoal?.user_id !== user.id) {
      return NextResponse.json(
        { error: 'Unauthorized to update this connection' },
        { status: 403 }
      );
    }

    // Update the connection weight
    const { data: updatedConnection, error: updateError } = await supabase
      .from('goal_connections')
      .update({ 
        weight: Math.min(1, Math.max(0, weight)) // Ensure weight is between 0 and 1
      })
      .eq('id', connection.id)
      .select()
      .single();

    if (updateError) {
      console.error('Error updating connection:', updateError);
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    return NextResponse.json({ connection: updatedConnection });
  } catch (error) {
    console.error('Unexpected error:', error);
    return NextResponse.json(
      { error: 'Failed to update connection' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const supabase = await createClient();
    
    // Get current user
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const child_goal_id = searchParams.get('child_goal_id');
    const parent_goal_id = searchParams.get('parent_goal_id');

    if (!child_goal_id || !parent_goal_id) {
      return NextResponse.json(
        { error: 'Both child_goal_id and parent_goal_id are required' },
        { status: 400 }
      );
    }

    // Verify the connection exists and user owns the goals
    const { data: connection, error: fetchError } = await supabase
      .from('goal_connections')
      .select(`
        id,
        child_goal:goals!child_goal_id(user_id),
        parent_goal:goals!parent_goal_id(user_id)
      `)
      .eq('child_goal_id', child_goal_id)
      .eq('parent_goal_id', parent_goal_id)
      .single();

    if (fetchError || !connection) {
      return NextResponse.json(
        { error: 'Connection not found' },
        { status: 404 }
      );
    }

    // Verify user owns both goals
    const childGoal = Array.isArray(connection.child_goal) ? connection.child_goal[0] : connection.child_goal;
    const parentGoal = Array.isArray(connection.parent_goal) ? connection.parent_goal[0] : connection.parent_goal;
    
    if (childGoal?.user_id !== user.id || 
        parentGoal?.user_id !== user.id) {
      return NextResponse.json(
        { error: 'Unauthorized to delete this connection' },
        { status: 403 }
      );
    }

    // Delete the connection
    const { error: deleteError } = await supabase
      .from('goal_connections')
      .delete()
      .eq('id', connection.id);

    if (deleteError) {
      console.error('Error deleting connection:', deleteError);
      return NextResponse.json({ error: deleteError.message }, { status: 500 });
    }

    // Trigger progress recalculation for the parent goal
    await supabase.rpc('calculate_milestone_progress', {
      milestone_id: parent_goal_id,
      calc_date: new Date().toISOString().split('T')[0]
    });

    return NextResponse.json({ 
      success: true,
      deleted_connection_id: connection.id
    });
  } catch (error) {
    console.error('Unexpected error:', error);
    return NextResponse.json(
      { error: 'Failed to disconnect goals' },
      { status: 500 }
    );
  }
}