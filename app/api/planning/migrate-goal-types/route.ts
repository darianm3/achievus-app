import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

// Helper function to determine goal type from text
function determineGoalType(goal: any): 'minimize' | 'maximize' | 'binary' {
  const text = goal.goal_text.toLowerCase();
  
  // Minimize keywords
  if (text.includes('avoid') || text.includes('limit') || text.includes('reduce') || 
      text.includes('less') || text.includes('stop') || text.includes('quit') ||
      text.includes('no ') || text.includes("don't") || text.includes('minimize') ||
      text.includes('cigarette') || text.includes('smoking') || text.includes('alcohol') ||
      text.includes('junk food') || text.includes('sugar')) {
    return 'minimize';
  }
  
  // Maximize keywords with targets
  if (goal.target_value && (
      text.includes('drink') || text.includes('water') || text.includes('complete') || 
      text.includes('achieve') || text.includes('reach') || text.includes('hit') || 
      text.includes('do ') || text.includes('exercise') || text.includes('workout') ||
      text.includes('minutes') || text.includes('hours') || text.includes('glasses') ||
      text.includes('steps') || text.includes('miles') || text.includes('pages'))) {
    return 'maximize';
  }
  
  // Default to binary for simple yes/no goals
  return 'binary';
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get all checkins for the user
    const { data: checkins, error: fetchError } = await supabase
      .from('checkins')
      .select('*')
      .eq('user_id', user.id);

    if (fetchError) throw fetchError;

    let updatedCount = 0;

    // Update each checkin's goals with proper types
    for (const checkin of checkins || []) {
      if (checkin.goals_planned && Array.isArray(checkin.goals_planned)) {
        const updatedGoals = checkin.goals_planned.map((goal: any) => {
          // Skip if already has a goal_type
          if (goal.goal_type) return goal;
          
          // Add goal_type based on analysis
          return {
            ...goal,
            goal_type: determineGoalType(goal)
          };
        });

        // Update the checkin with new goal data
        const { error: updateError } = await supabase
          .from('checkins')
          .update({ goals_planned: updatedGoals })
          .eq('id', checkin.id);

        if (!updateError) updatedCount++;
      }
    }

    return NextResponse.json({ 
      success: true, 
      message: `Updated ${updatedCount} checkins with goal types` 
    });
  } catch (error) {
    console.error('Error migrating goal types:', error);
    return NextResponse.json(
      { error: 'Failed to migrate goal types' },
      { status: 500 }
    );
  }
}