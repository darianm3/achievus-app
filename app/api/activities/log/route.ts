import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';

interface LogActivityInput {
  activity_type: string; // activity type name (e.g., 'water', 'cardio')
  quantity?: number;
  context_note?: string;
  mood?: string;
  location?: string;
  timestamp?: string;
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    
    if (authError || !user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const body: LogActivityInput = await request.json();

    if (!body.activity_type) {
      return NextResponse.json(
        { error: 'Activity type is required' },
        { status: 400 }
      );
    }

    // Get the activity type ID from the name
    const { data: activityType, error: typeError } = await supabase
      .from('activity_types')
      .select('*')
      .eq('name', body.activity_type)
      .single();

    if (typeError || !activityType) {
      return NextResponse.json(
        { error: 'Invalid activity type' },
        { status: 400 }
      );
    }

    // Log the activity
    const { data: activity, error: insertError } = await supabase
      .from('activities')
      .insert({
        user_id: user.id,
        activity_type_id: activityType.id,
        quantity: body.quantity || activityType.default_quantity || 1,
        context_note: body.context_note,
        mood: body.mood,
        location: body.location,
        timestamp: body.timestamp || new Date().toISOString()
      })
      .select()
      .single();

    if (insertError) {
      return NextResponse.json(
        { error: insertError.message },
        { status: 500 }
      );
    }

    const progressUpdates: Array<{
      goal: { id: string; goal_text: string; target_value?: number; category?: string };
      current: number;
      target?: number;
      percentage: number;
    }> = [];
    const today = new Date().toISOString().split('T')[0];
    
    // Get today's checkin first to check for planned goals
    const { data: todayCheckin } = await supabase
      .from('checkins')
      .select('*')
      .eq('user_id', user.id)
      .eq('date', today)
      .single();
    
    const updatedGoalsProgress: Record<string, number> = todayCheckin?.goals_progress || {};
    
    // Check if any planned goals match this activity type
    if (todayCheckin?.goals_planned) {
      const activityTypeName = activityType.name.toLowerCase();
      const activityCategory = activityType.category.toLowerCase();
      
      for (const plannedGoal of todayCheckin.goals_planned) {
        const goalTextLower = plannedGoal.goal_text.toLowerCase();
        let shouldUpdate = false;
        const incrementValue = body.quantity || 1;
        
        // Check for deep work specifically
        if (activityTypeName === 'deep_work' && 
            (goalTextLower.includes('deep work') || 
             goalTextLower.includes('focused work') || 
             goalTextLower.includes('focus time') ||
             goalTextLower.includes('focus'))) {
          shouldUpdate = true;
        }
        // Check for other activity matches
        else if (goalTextLower.includes(activityTypeName.replace('_', ' '))) {
          shouldUpdate = true;
        }
        // Check category matches for productivity goals
        else if (activityCategory === 'productivity' && 
                 (plannedGoal.category === 'productivity' || 
                  goalTextLower.includes('productiv'))) {
          shouldUpdate = true;
        }
        // Check for water/hydration
        else if (activityTypeName === 'water' && 
                 (goalTextLower.includes('water') || 
                  goalTextLower.includes('hydrat'))) {
          shouldUpdate = true;
        }
        
        if (shouldUpdate) {
          // Update progress for this goal
          const currentProgress = updatedGoalsProgress[plannedGoal.id] || 0;
          const newProgress = currentProgress + incrementValue;
          updatedGoalsProgress[plannedGoal.id] = newProgress;
          
          progressUpdates.push({
            goal: plannedGoal,
            current: newProgress,
            target: plannedGoal.target_value,
            percentage: plannedGoal.target_value 
              ? (newProgress / plannedGoal.target_value) * 100 
              : 100 // For binary goals, any progress = 100%
          });
        }
      }
    }
    
    // Also check for database goals linked via goal_activities
    const { data: affectedGoals, error: goalsError } = await supabase
      .from('goal_activities')
      .select('goal_id, goals!inner(*)')
      .or(`activity_type_id.eq.${activityType.id},activity_category.eq.${activityType.category}`)
      .eq('goals.user_id', user.id);

    if (affectedGoals && !goalsError) {
      for (const goalActivity of affectedGoals as unknown as Array<{ goal_id: string; goals: { id: string; goal_text: string; target_value?: number; category?: string } }>) {
        // Get today's progress for this goal
        const { data: progress } = await supabase
          .rpc('calculate_goal_progress', {
            p_goal_id: goalActivity.goal_id,
            p_date: today
          });

        const currentProgress = progress || 0;
        
        // Update the goals_progress object
        updatedGoalsProgress[goalActivity.goal_id] = currentProgress;

        progressUpdates.push({
          goal: goalActivity.goals,
          current: currentProgress,
          target: goalActivity.goals.target_value,
          percentage: goalActivity.goals.target_value 
            ? (currentProgress / goalActivity.goals.target_value) * 100 
            : 0
        });
      }
    }
    
    // Update the checkin with new progress
    if (todayCheckin) {
      await supabase
        .from('checkins')
        .update({ goals_progress: updatedGoalsProgress })
        .eq('id', todayCheckin.id);
    }

    // TODO: Generate AI feedback based on activity patterns
    const aiFeedback = generateQuickFeedback(activityType, body.quantity || 1, progressUpdates);

    return NextResponse.json({
      activity: {
        ...activity,
        activity_type: activityType
      },
      progress: progressUpdates,
      ai_feedback: aiFeedback
    }, { status: 201 });

  } catch (error) {
    console.error('Error logging activity:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

interface ActivityType {
  display_name: string;
  unit?: string;
  is_positive?: boolean;
}

function generateQuickFeedback(
  activityType: ActivityType, 
  quantity: number,
  progressUpdates: Array<{ percentage: number }>
): string {
  // Simple feedback generation - will be enhanced with AI later
  if (activityType.is_positive) {
    if (progressUpdates.some(p => p.percentage >= 100)) {
      return `Great job! You've completed your ${activityType.display_name.toLowerCase()} goal for today!`;
    }
    return `Nice work logging ${quantity} ${activityType.unit || 'unit(s)'} of ${activityType.display_name.toLowerCase()}!`;
  } else if (activityType.is_positive === false) {
    return `Logged ${activityType.display_name.toLowerCase()}. Remember your goals and stay mindful of your choices.`;
  } else {
    return `${activityType.display_name} logged successfully.`;
  }
}