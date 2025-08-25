import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { subDays, format, startOfDay } from 'date-fns';

export async function GET() {
  try {
    const supabase = await createClient();
    
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get user's account creation date
    const { data: userData } = await supabase
      .from('users')
      .select('created_at')
      .eq('id', user.id)
      .single();

    const accountCreatedDate = userData?.created_at ? new Date(userData.created_at) : subDays(new Date(), 30);
    const today = startOfDay(new Date());
    
    // Check last 7 days or since account creation (whichever is shorter)
    const daysToCheck = 7;
    const startDate = subDays(today, daysToCheck);
    const checkFromDate = startDate > accountCreatedDate ? startDate : accountCreatedDate;

    // Get all checkins in the date range
    const { data: checkins } = await supabase
      .from('checkins')
      .select('date, goals_completed')
      .eq('user_id', user.id)
      .gte('date', format(checkFromDate, 'yyyy-MM-dd'))
      .lte('date', format(today, 'yyyy-MM-dd'));

    // Get user's recurring goals
    const { data: recurringGoals } = await supabase
      .from('goals')
      .select('*')
      .eq('user_id', user.id)
      .eq('status', 'active')
      .in('frequency', ['daily', 'weekly']);

    // Build list of missed days
    const missedDays = [];
    const checkinDates = new Set(checkins?.map(c => c.date) || []);
    
    let currentDate = new Date(checkFromDate);
    while (currentDate < today) {
      const dateStr = format(currentDate, 'yyyy-MM-dd');
      const checkin = checkins?.find(c => c.date === dateStr);
      
      // Check if this date has no checkin or has incomplete data
      if (!checkinDates.has(dateStr) || !checkin?.goals_completed) {
        // Determine which goals apply to this day
        const dayOfWeek = currentDate.getDay();
        const applicableGoals = recurringGoals?.filter(goal => {
          if (goal.frequency === 'daily') return true;
          if (goal.frequency === 'weekly' && dayOfWeek === 1) return true; // Weekly goals on Mondays
          return false;
        }) || [];

        if (applicableGoals.length > 0) {
          missedDays.push({
            date: dateStr,
            dayName: format(currentDate, 'EEEE'),
            hasPartialData: checkinDates.has(dateStr),
            applicableGoals: applicableGoals.map(g => ({
              id: g.id,
              goal_text: g.goal_text,
              category: g.category,
              frequency: g.frequency,
              target_value: g.target_value,
              target_unit: g.target_unit,
              goal_direction: g.goal_direction
            }))
          });
        }
      }
      
      currentDate = addDays(currentDate, 1);
    }

    // Sort missed days by date (oldest first)
    missedDays.sort((a, b) => a.date.localeCompare(b.date));

    return NextResponse.json({ 
      missedDays,
      totalMissed: missedDays.length,
      hasRecurringGoals: recurringGoals && recurringGoals.length > 0
    });
  } catch (error) {
    console.error('Missed days API error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch missed days' },
      { status: 500 }
    );
  }
}

function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}