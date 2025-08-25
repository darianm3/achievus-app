import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { date, allProgress } = await request.json();
    
    if (!date || !allProgress) {
      return NextResponse.json(
        { error: 'Missing required fields: date and allProgress' },
        { status: 400 }
      );
    }

    // Update or create checkin with progress
    const { data: existingCheckin } = await supabase
      .from('checkins')
      .select('*')
      .eq('user_id', user.id)
      .eq('date', date)
      .single();

    if (existingCheckin) {
      // Update existing checkin with new progress
      const { error } = await supabase
        .from('checkins')
        .update({
          goals_progress: allProgress,
          // Update completed goals based on progress
          goals_completed: existingCheckin.goals_planned?.map((goal: any) => {
            const progress = allProgress[goal.id] || 0;
            const isCompleted = 
              (goal.goal_type === 'binary' && progress > 0) ||
              (goal.goal_type === 'maximize' && goal.target_value && progress >= goal.target_value) ||
              (goal.goal_type === 'minimize' && goal.target_value !== null && progress <= goal.target_value);
            
            return isCompleted ? goal : null;
          }).filter(Boolean)
        })
        .eq('user_id', user.id)
        .eq('date', date);

      if (error) throw error;
    } else {
      // This shouldn't happen in normal flow, but handle it gracefully
      const { error } = await supabase
        .from('checkins')
        .insert({
          user_id: user.id,
          date,
          goals_progress: allProgress
        });

      if (error) throw error;
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error saving progress:', error);
    return NextResponse.json(
      { error: 'Failed to save progress' },
      { status: 500 }
    );
  }
}