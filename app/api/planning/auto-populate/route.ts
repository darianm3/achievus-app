import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { format } from 'date-fns';

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { date } = await request.json();

    if (!date) {
      return NextResponse.json(
        { error: 'Date is required' }, 
        { status: 400 }
      );
    }

    // Check if there's already a checkin for this date
    const { data: existingCheckin } = await supabase
      .from('checkins')
      .select('id, goals_planned')
      .eq('user_id', user.id)
      .eq('date', date)
      .single();

    // Fetch all active recurring goals (daily and weekly)
    const { data: recurringGoals, error: goalsError } = await supabase
      .from('goals')
      .select('*')
      .eq('user_id', user.id)
      .eq('status', 'active')
      .in('frequency', ['daily', 'weekly']);

    if (goalsError) {
      throw goalsError;
    }

    if (!recurringGoals || recurringGoals.length === 0) {
      return NextResponse.json({ 
        success: false, 
        message: 'No recurring goals found' 
      });
    }

    // Filter weekly goals to check if they apply today
    const dayOfWeek = new Date(date).getDay();
    const applicableGoals = recurringGoals.filter(goal => {
      if (goal.frequency === 'daily') {
        return true;
      }
      // For weekly goals, you might want to add logic here
      // For now, let's include weekly goals on Mondays
      if (goal.frequency === 'weekly' && dayOfWeek === 1) {
        return true;
      }
      return false;
    });

    if (applicableGoals.length === 0) {
      return NextResponse.json({ 
        success: false, 
        message: 'No applicable recurring goals for today' 
      });
    }

    // Get existing planned goals to preserve focused/special goals
    let existingPlannedGoals = [];
    if (existingCheckin?.goals_planned) {
      // Keep special goals and focused status
      existingPlannedGoals = existingCheckin.goals_planned.filter(
        (g: any) => g.is_special || !applicableGoals.find((ag: any) => ag.id === g.id)
      );
    }

    // Prepare recurring goals for planning (all marked as not focused by default)
    const recurringPlannedGoals = applicableGoals.map(goal => {
      // Check if this goal was previously marked as focused
      const existingGoal = existingCheckin?.goals_planned?.find((g: any) => g.id === goal.id);
      
      return {
        id: goal.id,
        goal_text: goal.goal_text,
        goal_type: goal.goal_direction === 'minimize' ? 'minimize' : 
                   goal.target_value ? 'maximize' : 'binary',
        category: goal.category,
        frequency: goal.frequency,
        target_value: goal.target_value,
        target_unit: goal.target_unit,
        motivation: goal.motivation || 'Recurring goal',
        is_focused: existingGoal?.is_focused || false
      };
    });

    // Combine recurring goals with any existing special goals
    const plannedGoals = [...recurringPlannedGoals, ...existingPlannedGoals];

    // Create or update checkin with auto-populated goals
    let checkinResult;
    
    if (existingCheckin) {
      // Update existing checkin
      const { data, error } = await supabase
        .from('checkins')
        .update({
          goals_planned: plannedGoals,
          ai_response: 'Auto-populated recurring goals for today',
          updated_at: new Date().toISOString()
        })
        .eq('id', existingCheckin.id)
        .select()
        .single();
      
      if (error) throw error;
      checkinResult = data;
    } else {
      // Create new checkin
      const { data, error } = await supabase
        .from('checkins')
        .insert({
          user_id: user.id,
          date,
          goals_planned: plannedGoals,
          ai_response: 'Auto-populated recurring goals for today'
        })
        .select()
        .single();
      
      if (error) throw error;
      checkinResult = data;
    }

    return NextResponse.json({ 
      success: true, 
      message: `Auto-populated ${plannedGoals.length} recurring goals`,
      checkin: checkinResult 
    });
  } catch (error) {
    console.error('Auto-populate API error:', error);
    return NextResponse.json(
      { error: 'Failed to auto-populate goals' },
      { status: 500 }
    );
  }
}