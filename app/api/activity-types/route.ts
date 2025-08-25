import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    
    const { searchParams } = new URL(request.url);
    const category = searchParams.get('category');
    const quickLogOnly = searchParams.get('quick_log') === 'true';
    const includeUserCreated = searchParams.get('include_user') !== 'false';

    // Build query
    let query = supabase
      .from('activity_types')
      .select('*');

    // If user is logged in and includeUserCreated is true, get both default and user's custom activities
    if (user && includeUserCreated) {
      query = query.or(`name.not.like.custom_%,name.like.custom_${user.id}_%`);
    } else {
      // Only get default activities (not starting with 'custom_')
      query = query.not('name', 'like', 'custom_%');
    }

    query = query
      .order('category', { ascending: true })
      .order('display_name', { ascending: true });

    // Apply filters
    if (category) {
      query = query.eq('category', category);
    }
    if (quickLogOnly) {
      query = query.eq('quick_log', true);
    }

    const { data: activityTypes, error } = await query;

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
    }

    // Separate user-created from default activities
    const userActivities = activityTypes?.filter(type => 
      type.name.startsWith(`custom_${user?.id}_`)
    ) || [];
    
    const defaultActivities = activityTypes?.filter(type => 
      !type.name.startsWith('custom_')
    ) || [];

    // Group by category for easier consumption
    const groupedTypes = activityTypes?.reduce((acc: any, type: any) => {
      if (!acc[type.category]) {
        acc[type.category] = [];
      }
      acc[type.category].push(type);
      return acc;
    }, {}) || {};

    return NextResponse.json({
      activity_types: activityTypes,
      grouped_by_category: groupedTypes,
      categories: Object.keys(groupedTypes),
      user_activities: userActivities,
      default_activities: defaultActivities
    });

  } catch (error) {
    console.error('Error fetching activity types:', error);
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

    const body = await request.json();

    // Validate required fields
    if (!body.name || !body.display_name || !body.category) {
      return NextResponse.json(
        { error: 'Name, display name, and category are required' },
        { status: 400 }
      );
    }

    // Create custom activity type
    // Note: In production, you might want to prefix custom types with user ID
    // or have a separate table for custom types
    const customTypeName = `custom_${user.id}_${body.name}`.toLowerCase().replace(/\s+/g, '_');

    const { data: activityType, error } = await supabase
      .from('activity_types')
      .insert({
        name: customTypeName,
        display_name: body.display_name,
        category: body.category,
        unit: body.unit,
        default_quantity: body.default_quantity || 1,
        icon: body.icon,
        is_positive: body.is_positive,
        quick_log: body.quick_log !== false
      })
      .select()
      .single();

    if (error) {
      if (error.code === '23505') { // Unique constraint violation
        return NextResponse.json(
          { error: 'An activity type with this name already exists' },
          { status: 400 }
        );
      }
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ activity_type: activityType }, { status: 201 });

  } catch (error) {
    console.error('Error creating activity type:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}