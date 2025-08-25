import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';
import { UpdateGoalInput } from '@/types/goal';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const supabase = await createClient();
    
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    
    if (authError || !user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const { data: goal, error } = await supabase
      .from('goals')
      .select('*')
      .eq('id', id)
      .eq('user_id', user.id)
      .single();

    if (error || !goal) {
      return NextResponse.json(
        { error: 'Goal not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({ goal });
  } catch {
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const supabase = await createClient();
    
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    
    if (authError || !user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const body: UpdateGoalInput = await request.json();

    const updateData: Record<string, unknown> = {};
    if (body.goal_text !== undefined) updateData.goal_text = body.goal_text;
    if (body.motivation !== undefined) updateData.motivation = body.motivation;
    if (body.previous_attempts !== undefined) updateData.previous_attempts = body.previous_attempts;
    if (body.category !== undefined) updateData.category = body.category;
    if (body.target_value !== undefined) updateData.target_value = body.target_value;
    if (body.target_unit !== undefined) updateData.target_unit = body.target_unit;
    if (body.frequency !== undefined) updateData.frequency = body.frequency;
    if (body.goal_direction !== undefined) updateData.goal_direction = body.goal_direction;
    if (body.status !== undefined) {
      updateData.status = body.status;
      if (body.status === 'completed') {
        updateData.completed_at = new Date().toISOString();
      }
    }

    const { data: goal, error } = await supabase
      .from('goals')
      .update(updateData)
      .eq('id', id)
      .eq('user_id', user.id)
      .select()
      .single();

    if (error || !goal) {
      return NextResponse.json(
        { error: 'Failed to update goal' },
        { status: 400 }
      );
    }

    return NextResponse.json({ goal });
  } catch {
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const supabase = await createClient();
    
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    
    if (authError || !user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const body = await request.json();

    // Build update object with all possible milestone fields
    const updateData: Record<string, unknown> = {};
    if (body.goal_text !== undefined) updateData.goal_text = body.goal_text;
    if (body.motivation !== undefined) updateData.motivation = body.motivation;
    if (body.category !== undefined) updateData.category = body.category;
    if (body.milestone_type !== undefined) updateData.milestone_type = body.milestone_type;
    if (body.review_cadence !== undefined) updateData.review_cadence = body.review_cadence;
    if (body.target_date !== undefined) updateData.target_date = body.target_date;
    if (body.status !== undefined) updateData.status = body.status;
    
    const { data: goal, error } = await supabase
      .from('goals')
      .update(updateData)
      .eq('id', id)
      .eq('user_id', user.id)
      .select()
      .single();

    if (error || !goal) {
      return NextResponse.json(
        { error: 'Failed to update goal' },
        { status: 400 }
      );
    }

    return NextResponse.json({ goal });
  } catch (error) {
    console.error('Error updating goal:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const supabase = await createClient();
    
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    
    if (authError || !user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const { error } = await supabase
      .from('goals')
      .delete()
      .eq('id', id)
      .eq('user_id', user.id);

    if (error) {
      return NextResponse.json(
        { error: 'Failed to delete goal' },
        { status: 400 }
      );
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}