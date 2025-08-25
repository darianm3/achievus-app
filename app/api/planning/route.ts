import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { schedulePlanningReminder, scheduleCheckinReminder } from '@/lib/notifications/service';
import { addDays } from 'date-fns';

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { 
      date, 
      goals_planned, 
      commitment_note, 
      ai_motivation,
      reminder_time 
    } = await request.json();

    if (!date || !goals_planned || goals_planned.length === 0) {
      return NextResponse.json(
        { error: 'Date and at least one goal are required' }, 
        { status: 400 }
      );
    }

    // Check if there's already a checkin for this date
    const { data: existingCheckin } = await supabase
      .from('checkins')
      .select('id')
      .eq('user_id', user.id)
      .eq('date', date)
      .single();

    let checkinResult;
    
    if (existingCheckin) {
      // Update existing checkin
      const { data, error } = await supabase
        .from('checkins')
        .update({
          goals_planned,
          ai_response: ai_motivation || null,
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
          goals_planned,
          ai_response: ai_motivation || null
        })
        .select()
        .single();
      
      if (error) throw error;
      checkinResult = data;
    }
    
    // Auto-link activities to goals based on goal text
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
      'steps': 'cardio',
      'walk': 'cardio'
    };
    
    // Process each goal to link activities
    for (const goal of goals_planned) {
      if (!goal.id) continue; // Skip if goal doesn't have an ID
      
      const goalTextLower = goal.goal_text.toLowerCase();
      const matchedActivityTypes: string[] = [];
      
      // Find matching keywords
      for (const [keyword, activityType] of Object.entries(activityKeywords)) {
        if (goalTextLower.includes(keyword)) {
          matchedActivityTypes.push(activityType);
        }
      }
      
      // Check if this goal already has linked activities
      const { data: existingLinks } = await supabase
        .from('goal_activities')
        .select('activity_type_id')
        .eq('goal_id', goal.id);
      
      const existingTypeIds = existingLinks?.map(l => l.activity_type_id) || [];
      
      // Link matched activities if not already linked
      if (matchedActivityTypes.length > 0) {
        const { data: activityTypes } = await supabase
          .from('activity_types')
          .select('id, name')
          .in('name', matchedActivityTypes);
        
        if (activityTypes && activityTypes.length > 0) {
          const newLinks = activityTypes
            .filter(at => !existingTypeIds.includes(at.id))
            .map(at => ({
              goal_id: goal.id,
              activity_type_id: at.id,
              impact_direction: 'positive',
              impact_multiplier: 1
            }));
          
          if (newLinks.length > 0) {
            await supabase
              .from('goal_activities')
              .insert(newLinks);
          }
        }
      }
      
      // Also link by category if specified
      if (goal.category === 'productivity') {
        // Check if category link exists
        const { data: categoryLink } = await supabase
          .from('goal_activities')
          .select('id')
          .eq('goal_id', goal.id)
          .eq('activity_category', 'productivity')
          .single();
        
        if (!categoryLink) {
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
    }

    // Save the planning conversation
    if (ai_motivation) {
      const planningMessage = `Planning tomorrow's goals: ${goals_planned.map((g: any) => g.goal_text).join(', ')}${commitment_note ? `. Commitment: ${commitment_note}` : ''}`;
      
      await supabase
        .from('conversations')
        .insert({
          user_id: user.id,
          message_type: 'planning',
          user_message: planningMessage,
          ai_response: ai_motivation,
          emotional_tone: 'supportive'
        });
    }

    // Note: We only store check-ins in Pinecone to optimize for scalability
    // Planning data is already stored in Supabase and will be included in check-in context

    // Update or create notification schedule for planning reminder
    if (reminder_time) {
      const { data: existingNotification } = await supabase
        .from('notifications')
        .select('id')
        .eq('user_id', user.id)
        .eq('notification_type', 'planning')
        .single();

      if (existingNotification) {
        await supabase
          .from('notifications')
          .update({
            scheduled_time: reminder_time,
            is_active: true,
            updated_at: new Date().toISOString()
          })
          .eq('id', existingNotification.id);
      } else {
        await supabase
          .from('notifications')
          .insert({
            user_id: user.id,
            notification_type: 'planning',
            scheduled_time: reminder_time,
            message_template: 'Time for your evening planning session!',
            is_active: true
          });
      }
      
      // Schedule actual notification for tomorrow via OneSignal
      try {
        const tomorrow = addDays(new Date(), 1);
        await schedulePlanningReminder(user.id, tomorrow);
        
        // Also schedule check-in reminder for tomorrow
        await scheduleCheckinReminder(user.id, tomorrow);
      } catch (notificationError) {
        // Log error but don't fail the request
        console.error('Failed to schedule OneSignal notification:', notificationError);
      }
    }

    return NextResponse.json({ 
      success: true, 
      checkin: checkinResult 
    });
  } catch (error) {
    console.error('Planning API error:', error);
    return NextResponse.json(
      { error: 'Failed to save planning session' },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const date = searchParams.get('date');

    if (!date) {
      return NextResponse.json(
        { error: 'Date parameter is required' }, 
        { status: 400 }
      );
    }

    const { data: checkin, error } = await supabase
      .from('checkins')
      .select('*')
      .eq('user_id', user.id)
      .eq('date', date)
      .single();

    if (error && error.code !== 'PGRST116') { // PGRST116 = no rows found
      throw error;
    }

    return NextResponse.json({ checkin });
  } catch (error) {
    console.error('Planning GET error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch planning session' },
      { status: 500 }
    );
  }
}