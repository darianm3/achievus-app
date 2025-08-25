import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

// Server-side OneSignal API configuration
const ONESIGNAL_APP_ID = process.env.ONESIGNAL_APP_ID!;
const ONESIGNAL_REST_API_KEY = process.env.ONESIGNAL_REST_API_KEY!;

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { title, message } = await request.json();
    
    // Try different targeting methods
    const notificationData = {
      app_id: ONESIGNAL_APP_ID,
      included_segments: ['All'], // Try 'All' instead of 'Subscribed Users'
      headings: { en: title || '🎯 Test Notification' },
      contents: { en: message || 'This is a test notification from Wenze!' },
      chrome_web_icon: 'http://localhost:3000/icon-192x192.png',
      chrome_web_badge: 'http://localhost:3000/badge-72x72.png',
      firefox_icon: 'http://localhost:3000/icon-192x192.png',
      chrome_web_image: 'http://localhost:3000/icon-192x192.png',
    };

    console.log('Sending broadcast notification:', notificationData);

    const response = await fetch('https://onesignal.com/api/v1/notifications', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Basic ${ONESIGNAL_REST_API_KEY}`,
      },
      body: JSON.stringify(notificationData),
    });

    const responseText = await response.text();
    console.log('OneSignal broadcast response:', response.status, responseText);

    if (!response.ok) {
      return NextResponse.json(
        { error: `OneSignal error: ${responseText}` },
        { status: response.status }
      );
    }

    const result = JSON.parse(responseText);
    
    return NextResponse.json({ 
      success: true,
      notification_id: result.id,
      recipients: result.recipients,
      external_id: result.external_id
    });
  } catch (error: any) {
    console.error('Test broadcast error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to send broadcast' },
      { status: 500 }
    );
  }
}