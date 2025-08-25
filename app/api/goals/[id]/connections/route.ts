import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient();
    
    // Get current user
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id: goalId } = await params;

    // Get connections where this goal is the parent (to get child goals)
    const { data: connections, error } = await supabase
      .from('goal_connections')
      .select(`
        *,
        child_goal:goals!child_goal_id(
          id,
          goal_text,
          goal_level,
          category,
          frequency,
          target_date,
          status
        )
      `)
      .eq('parent_goal_id', goalId);

    if (error) {
      console.error('Error fetching connections:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ connections: connections || [] });
  } catch (error) {
    console.error('Unexpected error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch goal connections' },
      { status: 500 }
    );
  }
}