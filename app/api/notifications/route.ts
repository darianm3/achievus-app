import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { 
  scheduleNotification, 
  sendImmediateNotification,
  cancelScheduledNotification,
  getScheduledNotifications,
  scheduleAllDailyNotifications
} from '@/lib/notifications/service';

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get user's notification preferences
    const { data: notifications, error } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', user.id)
      .eq('is_active', true);

    if (error) {
      throw error;
    }

    // Get scheduled notifications from OneSignal tracking
    const scheduled = await getScheduledNotifications(user.id);

    return NextResponse.json({ 
      preferences: notifications || [],
      scheduled: scheduled || []
    });
  } catch (error) {
    console.error('Error fetching notifications:', error);
    return NextResponse.json(
      { error: 'Failed to fetch notifications' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { action, ...params } = body;

    switch (action) {
      case 'schedule': {
        const { type, title, message, scheduledFor, data } = params;
        
        const result = await scheduleNotification({
          userId: user.id,
          type,
          title,
          message,
          scheduledFor: new Date(scheduledFor),
          data
        });

        return NextResponse.json({ success: true, notification: result });
      }

      case 'send_immediate': {
        const { title, message, data } = params;
        
        try {
          const result = await sendImmediateNotification(
            user.id,
            title,
            message,
            data
          );

          return NextResponse.json({ success: true, notification: result });
        } catch (error: any) {
          console.error('Send immediate notification error:', error);
          return NextResponse.json({ 
            error: error.message || 'Failed to send notification',
            details: error.toString()
          }, { status: 400 });
        }
      }

      case 'cancel': {
        const { notificationId } = params;
        
        const result = await cancelScheduledNotification(notificationId);
        
        // Update status in our database
        await supabase
          .from('scheduled_notifications')
          .update({ status: 'cancelled' })
          .eq('onesignal_id', notificationId);

        return NextResponse.json({ success: true, result });
      }

      case 'schedule_daily': {
        // Schedule all daily notifications for the user
        const result = await scheduleAllDailyNotifications(user.id);
        return NextResponse.json(result);
      }

      case 'update_preferences': {
        const { notificationType, scheduledTime, isActive } = params;
        
        // Check if preference exists
        const { data: existing } = await supabase
          .from('notifications')
          .select('id')
          .eq('user_id', user.id)
          .eq('notification_type', notificationType)
          .single();

        if (existing) {
          // Update existing preference
          const { error } = await supabase
            .from('notifications')
            .update({
              scheduled_time: scheduledTime,
              is_active: isActive,
              updated_at: new Date().toISOString()
            })
            .eq('id', existing.id);

          if (error) throw error;
        } else {
          // Create new preference
          const { error } = await supabase
            .from('notifications')
            .insert({
              user_id: user.id,
              notification_type: notificationType,
              scheduled_time: scheduledTime,
              is_active: isActive,
              message_template: getDefaultMessageTemplate(notificationType)
            });

          if (error) throw error;
        }

        return NextResponse.json({ success: true });
      }

      case 'save_player_id': {
        // Save OneSignal player ID for direct targeting
        const { playerId } = params;
        
        const { error } = await supabase
          .from('users')
          .update({ 
            onesignal_player_id: playerId,
            notifications_enabled: true 
          })
          .eq('id', user.id);

        if (error) throw error;

        return NextResponse.json({ success: true });
      }

      default:
        return NextResponse.json(
          { error: 'Invalid action' },
          { status: 400 }
        );
    }
  } catch (error) {
    console.error('Notification API error:', error);
    return NextResponse.json(
      { error: 'Failed to process notification request' },
      { status: 500 }
    );
  }
}

function getDefaultMessageTemplate(type: string): string {
  const templates: Record<string, string> = {
    planning: "Time for your evening planning session!",
    checkin: "How did today go? Let's review your progress.",
    reminder: "Don't forget about your goals!",
    milestone_review: "It's time for your milestone review."
  };
  
  return templates[type] || "You have a notification from Wenze";
}