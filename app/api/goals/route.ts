import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';
import { CreateGoalInput } from '@/types/goal';

export async function GET() {
  try {
    const supabase = await createClient();
    
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    
    if (authError || !user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const { data: goals, error } = await supabase
      .from('goals')
      .select(`
        *,
        goal_activities (
          id
        )
      `)
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ goals });
  } catch {
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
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

    const body: CreateGoalInput = await request.json();

    if (!body.goal_text || !body.motivation) {
      return NextResponse.json(
        { error: 'Goal text and motivation are required' },
        { status: 400 }
      );
    }

    const { data: goal, error } = await supabase
      .from('goals')
      .insert({
        user_id: user.id,
        goal_text: body.goal_text,
        motivation: body.motivation,
        previous_attempts: body.previous_attempts || null,
        category: body.category || null,
        target_value: body.target_value || null,
        target_unit: body.target_unit || null,
        frequency: body.frequency || null,
        goal_direction: body.goal_direction || 'maximize',
        status: 'active'
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
    }

    // Handle linked activities from the form
    if (body.linked_activities) {
      const goalActivitiesToInsert = [];

      // Create new activity types if provided
      if (body.linked_activities.new_activities && body.linked_activities.new_activities.length > 0) {
        for (const newActivity of body.linked_activities.new_activities) {
          const customTypeName = `custom_${user.id}_${newActivity.display_name}`.toLowerCase().replace(/\s+/g, '_');
          
          const { data: newActivityType, error: createError } = await supabase
            .from('activity_types')
            .insert({
              name: customTypeName,
              display_name: newActivity.display_name,
              category: newActivity.category,
              unit: newActivity.unit || null,
              icon: newActivity.icon || null,
              default_quantity: 1,
              is_positive: true,
              quick_log: true
            })
            .select()
            .single();

          if (!createError && newActivityType) {
            goalActivitiesToInsert.push({
              goal_id: goal.id,
              activity_type_id: newActivityType.id,
              impact_direction: 'positive',
              impact_multiplier: 1
            });
          }
        }
      }

      // Link selected activity types
      if (body.linked_activities.activity_type_ids && body.linked_activities.activity_type_ids.length > 0) {
        for (const activityTypeId of body.linked_activities.activity_type_ids) {
          goalActivitiesToInsert.push({
            goal_id: goal.id,
            activity_type_id: activityTypeId,
            impact_direction: 'positive',
            impact_multiplier: 1
          });
        }
      }

      // Link selected categories
      if (body.linked_activities.activity_categories && body.linked_activities.activity_categories.length > 0) {
        for (const category of body.linked_activities.activity_categories) {
          goalActivitiesToInsert.push({
            goal_id: goal.id,
            activity_category: category,
            impact_direction: 'positive',
            impact_multiplier: 1
          });
        }
      }

      // Insert all goal-activity links
      if (goalActivitiesToInsert.length > 0) {
        await supabase
          .from('goal_activities')
          .insert(goalActivitiesToInsert);
      }
    }

    // Auto-link activities based on goal text (only if no activities were manually selected)
    const hasManuallyLinkedActivities = body.linked_activities && (
      (body.linked_activities.activity_type_ids && body.linked_activities.activity_type_ids.length > 0) ||
      (body.linked_activities.activity_categories && body.linked_activities.activity_categories.length > 0) ||
      (body.linked_activities.new_activities && body.linked_activities.new_activities.length > 0)
    );

    if (!hasManuallyLinkedActivities) {
      const goalTextLower = body.goal_text.toLowerCase();
      
      // Map of keywords to activity type names
      const activityKeywords: Record<string, string> = {
        'deep work': 'deep_work',
        'focused work': 'deep_work',
        'focus time': 'deep_work',
        'water': 'water',
        'hydration': 'water',
        'exercise': 'cardio',
        'workout': 'strength',
        'run': 'cardio',
        'meditation': 'meditation',
        'sleep': 'sleep',
        'alcohol': 'alcohol',
        'drink': 'water', // default to water unless it's about alcohol
        'steps': 'cardio',
        'walk': 'cardio'
      };
      
      // Find matching activity types
      const matchedActivityTypes: string[] = [];
      for (const [keyword, activityType] of Object.entries(activityKeywords)) {
        if (goalTextLower.includes(keyword)) {
          matchedActivityTypes.push(activityType);
        }
      }
      
      // Link the matched activity types to the goal
      if (matchedActivityTypes.length > 0) {
        // Get activity type IDs
        const { data: activityTypes } = await supabase
          .from('activity_types')
          .select('id, name')
          .in('name', matchedActivityTypes);
        
        if (activityTypes && activityTypes.length > 0) {
          // Create goal_activities links
          const goalActivities = activityTypes.map(at => ({
            goal_id: goal.id,
            activity_type_id: at.id,
            impact_direction: 'positive',
            impact_multiplier: 1
          }));
          
          await supabase
            .from('goal_activities')
            .insert(goalActivities);
        }
      }
      
      // Also link by category if specified
      if (body.category === 'productivity') {
        // Link all productivity activities to productivity goals
        await supabase
          .from('goal_activities')
          .insert({
            goal_id: goal.id,
            activity_category: 'productivity',
            impact_direction: 'positive',
            impact_multiplier: 1
          });
      }
    }

    return NextResponse.json({ goal }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}