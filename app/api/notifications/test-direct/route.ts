import { NextRequest, NextResponse } from 'next/server';

const ONESIGNAL_APP_ID = process.env.ONESIGNAL_APP_ID!;
const ONESIGNAL_REST_API_KEY = process.env.ONESIGNAL_REST_API_KEY!;

export async function POST(request: NextRequest) {
  try {
    const { playerId } = await request.json();
    
    if (!playerId) {
      return NextResponse.json({ error: 'Player ID required' }, { status: 400 });
    }

    // Send directly to a specific player ID
    const notificationData = {
      app_id: ONESIGNAL_APP_ID,
      include_player_ids: [playerId], // Direct player targeting
      headings: { en: '✅ Direct Test Success!' },
      contents: { en: 'If you see this, notifications are working perfectly!' },
      chrome_web_icon: 'http://localhost:3000/icon-192x192.png',
      chrome_web_badge: 'http://localhost:3000/badge-72x72.png',
    };

    console.log('Sending direct notification to player:', playerId);

    const response = await fetch('https://onesignal.com/api/v1/notifications', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Basic ${ONESIGNAL_REST_API_KEY}`,
      },
      body: JSON.stringify(notificationData),
    });

    const responseText = await response.text();
    console.log('OneSignal direct response:', response.status, responseText);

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
      recipients: result.recipients
    });
  } catch (error: any) {
    console.error('Direct notification error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to send direct notification' },
      { status: 500 }
    );
  }
}