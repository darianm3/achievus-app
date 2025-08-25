import { createClient } from '@/lib/supabase/server';
import { format, parseISO, addDays, setHours, setMinutes } from 'date-fns';

// Server-side OneSignal API configuration
const ONESIGNAL_APP_ID = process.env.ONESIGNAL_APP_ID!;
const ONESIGNAL_REST_API_KEY = process.env.ONESIGNAL_REST_API_KEY!;

export interface ScheduledNotification {
  userId: string;
  type: 'planning' | 'checkin' | 'reminder' | 'milestone_review';
  title: string;
  message: string;
  scheduledFor: Date;
  data?: Record<string, any>;
}

/**
 * Send a notification immediately via OneSignal
 */
export async function sendImmediateNotification(
  userId: string,
  title: string,
  message: string,
  data?: Record<string, any>
) {
  try {
    // Get the base URL for icon paths
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
    
    console.log('Sending notification with:', {
      userId,
      title,
      app_id: ONESIGNAL_APP_ID,
      has_api_key: !!ONESIGNAL_REST_API_KEY
    });

    // Try different targeting methods based on what's available
    let notificationData: any = {
      app_id: ONESIGNAL_APP_ID,
      headings: { en: title },
      contents: { en: message },
      data: data || {},
      chrome_web_icon: `${baseUrl}/icon-192x192.png`,
      chrome_web_badge: `${baseUrl}/badge-72x72.png`,
      small_icon: 'ic_stat_onesignal_default', // Android small icon
      large_icon: `${baseUrl}/icon-192x192.png`, // Android large icon
      web_push_topic: data?.type || 'general',
    };

    // First try external user ID (for logged in users)
    if (userId && userId !== 'test') {
      notificationData.include_external_user_ids = [userId];
      console.log('Using external user ID:', userId);
    } else {
      // Fallback to all subscribed users (for testing)
      notificationData.included_segments = ['Subscribed Users'];
      console.log('Using segment: Subscribed Users (for testing)');
    }

    const response = await fetch('https://onesignal.com/api/v1/notifications', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Basic ${ONESIGNAL_REST_API_KEY}`,
      },
      body: JSON.stringify(notificationData),
    });

    const responseText = await response.text();
    console.log('OneSignal response:', response.status, responseText);

    if (!response.ok) {
      throw new Error(`OneSignal API error (${response.status}): ${responseText}`);
    }

    try {
      return JSON.parse(responseText);
    } catch {
      return { success: true, response: responseText };
    }
  } catch (error) {
    console.error('Error sending immediate notification:', error);
    throw error;
  }
}

/**
 * Schedule a notification for a specific time via OneSignal
 */
export async function scheduleNotification(notification: ScheduledNotification) {
  try {
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
    
    const response = await fetch('https://onesignal.com/api/v1/notifications', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Basic ${ONESIGNAL_REST_API_KEY}`,
      },
      body: JSON.stringify({
        app_id: ONESIGNAL_APP_ID,
        included_external_user_ids: [notification.userId],
        headings: { en: notification.title },
        contents: { en: notification.message },
        data: {
          ...notification.data,
          type: notification.type,
        },
        send_after: notification.scheduledFor.toISOString(),
        chrome_web_icon: `${baseUrl}/icon-192x192.png`,
        chrome_web_badge: `${baseUrl}/badge-72x72.png`,
        large_icon: `${baseUrl}/icon-192x192.png`,
        web_push_topic: notification.type,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to schedule notification: ${error}`);
    }

    const result = await response.json();
    
    // Store the notification ID in our database for tracking
    await storeScheduledNotification(
      notification.userId,
      notification.type,
      result.id,
      notification.scheduledFor
    );

    return result;
  } catch (error) {
    console.error('Error scheduling notification:', error);
    throw error;
  }
}

/**
 * Cancel a scheduled notification
 */
export async function cancelScheduledNotification(notificationId: string) {
  try {
    const response = await fetch(
      `https://onesignal.com/api/v1/notifications/${notificationId}?app_id=${ONESIGNAL_APP_ID}`,
      {
        method: 'DELETE',
        headers: {
          'Authorization': `Basic ${ONESIGNAL_REST_API_KEY}`,
        },
      }
    );

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to cancel notification: ${error}`);
    }

    return await response.json();
  } catch (error) {
    console.error('Error canceling notification:', error);
    throw error;
  }
}

/**
 * Schedule daily planning reminder based on user's preferred time
 */
export async function schedulePlanningReminder(userId: string, date: Date) {
  const supabase = await createClient();
  
  // Get user's notification preferences
  const { data: notification } = await supabase
    .from('notifications')
    .select('scheduled_time, message_template')
    .eq('user_id', userId)
    .eq('notification_type', 'planning')
    .eq('is_active', true)
    .single();

  if (!notification?.scheduled_time) {
    // Fall back to user's default notification time
    const { data: user } = await supabase
      .from('users')
      .select('notification_time')
      .eq('id', userId)
      .single();

    if (!user?.notification_time) {
      console.log('No notification time set for user:', userId);
      return null;
    }

    // Use the default time
    const [hours, minutes] = user.notification_time.split(':').map(Number);
    const scheduledFor = setMinutes(setHours(date, hours), minutes);

    return scheduleNotification({
      userId,
      type: 'planning',
      title: 'Time for Evening Planning',
      message: 'Let\'s plan tomorrow\'s goals together. What will you commit to?',
      scheduledFor,
      data: {
        url: '/planning',
        date: format(date, 'yyyy-MM-dd'),
      },
    });
  }

  // Use the specific planning time
  const [hours, minutes] = notification.scheduled_time.split(':').map(Number);
  const scheduledFor = setMinutes(setHours(date, hours), minutes);

  return scheduleNotification({
    userId,
    type: 'planning',
    title: 'Time for Evening Planning',
    message: notification.message_template || 'Let\'s plan tomorrow\'s goals together.',
    scheduledFor,
    data: {
      url: '/planning',
      date: format(date, 'yyyy-MM-dd'),
    },
  });
}

/**
 * Schedule check-in reminder for the next day
 */
export async function scheduleCheckinReminder(userId: string, date: Date) {
  const supabase = await createClient();
  
  // Get user's check-in reminder preference
  const { data: notification } = await supabase
    .from('notifications')
    .select('scheduled_time, message_template')
    .eq('user_id', userId)
    .eq('notification_type', 'checkin')
    .eq('is_active', true)
    .single();

  if (!notification?.scheduled_time) {
    // Default to 8:30 PM if no specific time set
    const scheduledFor = setMinutes(setHours(date, 20), 30);
    
    return scheduleNotification({
      userId,
      type: 'checkin',
      title: 'Time for Your Check-in',
      message: 'How did today go? Let\'s review your progress.',
      scheduledFor,
      data: {
        url: '/checkin',
        date: format(date, 'yyyy-MM-dd'),
      },
    });
  }

  const [hours, minutes] = notification.scheduled_time.split(':').map(Number);
  const scheduledFor = setMinutes(setHours(date, hours), minutes);

  return scheduleNotification({
    userId,
    type: 'checkin',
    title: 'Time for Your Check-in',
    message: notification.message_template || 'How did today go? Let\'s review your progress.',
    scheduledFor,
    data: {
      url: '/checkin',
      date: format(date, 'yyyy-MM-dd'),
    },
  });
}

/**
 * Send accountability reminder based on patterns
 */
export async function sendAccountabilityReminder(
  userId: string,
  goalText: string,
  pattern?: string
) {
  let message = `Remember your commitment: ${goalText}`;
  
  if (pattern) {
    // Customize message based on detected pattern
    const patternMessages: Record<string, string> = {
      'friday_skip': 'It\'s Friday. You usually skip this. Not today.',
      'morning_miss': 'Good morning! Yesterday you said "definitely tomorrow." Well, it\'s tomorrow.',
      'evening_excuse': 'Before you make an excuse, remember why you started.',
      'weekend_slack': 'Weekend warrior or weekend worrier? Your choice.',
    };
    
    message = patternMessages[pattern] || message;
  }

  return sendImmediateNotification(
    userId,
    '💪 Accountability Check',
    message,
    { type: 'reminder', pattern }
  );
}

/**
 * Store scheduled notification in database for tracking
 */
async function storeScheduledNotification(
  userId: string,
  type: string,
  onesignalId: string,
  scheduledFor: Date
) {
  const supabase = await createClient();
  
  try {
    await supabase
      .from('scheduled_notifications')
      .insert({
        user_id: userId,
        notification_type: type,
        onesignal_id: onesignalId,
        scheduled_for: scheduledFor,
        status: 'scheduled',
      });
  } catch (error) {
    console.error('Error storing scheduled notification:', error);
    // Non-critical error, don't throw
  }
}

/**
 * Get all scheduled notifications for a user
 */
export async function getScheduledNotifications(userId: string) {
  const supabase = await createClient();
  
  const { data, error } = await supabase
    .from('scheduled_notifications')
    .select('*')
    .eq('user_id', userId)
    .eq('status', 'scheduled')
    .gte('scheduled_for', new Date().toISOString())
    .order('scheduled_for', { ascending: true });

  if (error) {
    console.error('Error fetching scheduled notifications:', error);
    return [];
  }

  return data || [];
}

/**
 * Schedule all daily notifications for a user
 */
export async function scheduleAllDailyNotifications(userId: string) {
  const tomorrow = addDays(new Date(), 1);
  
  try {
    // Schedule planning reminder for tomorrow evening
    await schedulePlanningReminder(userId, tomorrow);
    
    // Schedule check-in reminder for tomorrow
    await scheduleCheckinReminder(userId, tomorrow);
    
    return { success: true };
  } catch (error) {
    console.error('Error scheduling daily notifications:', error);
    return { success: false, error };
  }
}