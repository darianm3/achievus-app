import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET() {
  try {
    const supabase = await createClient();
    
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: userData, error } = await supabase
      .from('users')
      .select('personality_level, name, timezone, notification_time')
      .eq('id', user.id)
      .single();

    if (error) {
      console.error('Error fetching user settings:', error);
      return NextResponse.json({ 
        personality_level: 5,
        name: null,
        timezone: 'America/New_York',
        notification_time: '20:00'
      });
    }

    return NextResponse.json(userData || {
      personality_level: 5,
      name: null,
      timezone: 'America/New_York',
      notification_time: '20:00'
    });
    
  } catch (error) {
    console.error('Error in user settings:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}