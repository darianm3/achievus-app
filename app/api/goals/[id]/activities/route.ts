import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';

interface LinkActivityInput {
  activity_type_id?: string;
  activity_category?: string;
  impact_direction: 'positive' | 'negative';
  impact_multiplier?: number;
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const supabase = await createClient();
    
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    
    if (authError || !user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    // Verify goal ownership
    const { data: goal } = await supabase
      .from('goals')
      .select('id')
      .eq('id', id)
      .eq('user_id', user.id)
      .single();

    if (!goal) {
      return NextResponse.json(
        { error: 'Goal not found' },
        { status: 404 }
      );
    }

    // Get linked activities
    const { data: linkedActivities, error } = await supabase
      .from('goal_activities')
      .select(`
        *,
        activity_type:activity_types(*)
      `)
      .eq('goal_id', id);

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ linked_activities: linkedActivities });

  } catch (error) {
    console.error('Error fetching goal activities:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const supabase = await createClient();
    
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    
    if (authError || !user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const body: LinkActivityInput = await request.json();

    // Validate input
    if (!body.activity_type_id && !body.activity_category) {
      return NextResponse.json(
        { error: 'Either activity_type_id or activity_category is required' },
        { status: 400 }
      );
    }

    if (body.activity_type_id && body.activity_category) {
      return NextResponse.json(
        { error: 'Cannot specify both activity_type_id and activity_category' },
        { status: 400 }
      );
    }

    if (!body.impact_direction) {
      return NextResponse.json(
        { error: 'Impact direction is required' },
        { status: 400 }
      );
    }

    // Verify goal ownership
    const { data: goal } = await supabase
      .from('goals')
      .select('id')
      .eq('id', id)
      .eq('user_id', user.id)
      .single();

    if (!goal) {
      return NextResponse.json(
        { error: 'Goal not found' },
        { status: 404 }
      );
    }

    // Create the link
    const { data: goalActivity, error } = await supabase
      .from('goal_activities')
      .insert({
        goal_id: id,
        activity_type_id: body.activity_type_id || null,
        activity_category: body.activity_category || null,
        impact_direction: body.impact_direction,
        impact_multiplier: body.impact_multiplier || 1
      })
      .select(`
        *,
        activity_type:activity_types(*)
      `)
      .single();

    if (error) {
      if (error.code === '23505') { // Unique constraint violation
        return NextResponse.json(
          { error: 'This activity is already linked to this goal' },
          { status: 400 }
        );
      }
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ goal_activity: goalActivity }, { status: 201 });

  } catch (error) {
    console.error('Error linking activity to goal:', error);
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
  try {
    const { id } = await params;
    const supabase = await createClient();
    
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    
    if (authError || !user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const body = await request.json();

    // First, verify the goal belongs to the user
    const { data: goal, error: goalError } = await supabase
      .from('goals')
      .select('id')
      .eq('id', id)
      .eq('user_id', user.id)
      .single();

    if (goalError || !goal) {
      return NextResponse.json(
        { error: 'Goal not found' },
        { status: 404 }
      );
    }

    // Delete existing links
    await supabase
      .from('goal_activities')
      .delete()
      .eq('goal_id', id);

    // Prepare new links
    const goalActivitiesToInsert = [];

    // Create new activity types if provided
    if (body.new_activities && body.new_activities.length > 0) {
      for (const newActivity of body.new_activities) {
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
            goal_id: id,
            activity_type_id: newActivityType.id,
            impact_direction: 'positive',
            impact_multiplier: 1
          });
        }
      }
    }

    // Link selected activity types
    if (body.activity_type_ids && body.activity_type_ids.length > 0) {
      for (const activityTypeId of body.activity_type_ids) {
        goalActivitiesToInsert.push({
          goal_id: id,
          activity_type_id: activityTypeId,
          impact_direction: 'positive',
          impact_multiplier: 1
        });
      }
    }

    // Link selected categories
    if (body.activity_categories && body.activity_categories.length > 0) {
      for (const category of body.activity_categories) {
        goalActivitiesToInsert.push({
          goal_id: id,
          activity_category: category,
          impact_direction: 'positive',
          impact_multiplier: 1
        });
      }
    }

    // Insert all new links
    if (goalActivitiesToInsert.length > 0) {
      await supabase
        .from('goal_activities')
        .insert(goalActivitiesToInsert);
    }

    return NextResponse.json({ success: true });

  } catch (error) {
    console.error('Error updating goal activities:', error);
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
  try {
    const { id } = await params;
    const supabase = await createClient();
    
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    
    if (authError || !user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const activityTypeId = searchParams.get('activity_type_id');
    const activityCategory = searchParams.get('activity_category');

    if (!activityTypeId && !activityCategory) {
      return NextResponse.json(
        { error: 'Either activity_type_id or activity_category is required' },
        { status: 400 }
      );
    }

    // Verify goal ownership
    const { data: goal } = await supabase
      .from('goals')
      .select('id')
      .eq('id', id)
      .eq('user_id', user.id)
      .single();

    if (!goal) {
      return NextResponse.json(
        { error: 'Goal not found' },
        { status: 404 }
      );
    }

    // Delete the link
    let deleteQuery = supabase
      .from('goal_activities')
      .delete()
      .eq('goal_id', id);

    if (activityTypeId) {
      deleteQuery = deleteQuery.eq('activity_type_id', activityTypeId);
    } else if (activityCategory) {
      deleteQuery = deleteQuery.eq('activity_category', activityCategory);
    }

    const { error } = await deleteQuery;

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });

  } catch (error) {
    console.error('Error unlinking activity from goal:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}