import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    
    if (authError || !user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const startDate = searchParams.get('start_date');
    const endDate = searchParams.get('end_date');
    const category = searchParams.get('category');
    const activityType = searchParams.get('activity_type');
    const limit = parseInt(searchParams.get('limit') || '100');
    const offset = parseInt(searchParams.get('offset') || '0');

    // Build the query
    let query = supabase
      .from('activities')
      .select(`
        *,
        activity_type:activity_types(*)
      `, { count: 'exact' })
      .eq('user_id', user.id)
      .order('timestamp', { ascending: false })
      .range(offset, offset + limit - 1);

    // Apply filters
    if (startDate) {
      query = query.gte('timestamp', startDate);
    }
    if (endDate) {
      query = query.lte('timestamp', endDate);
    }
    if (activityType) {
      // First get the activity type ID
      const { data: typeData } = await supabase
        .from('activity_types')
        .select('id')
        .eq('name', activityType)
        .single();
      
      if (typeData) {
        query = query.eq('activity_type_id', typeData.id);
      }
    }

    const { data: activities, error, count } = await query;

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
    }

    // Filter by category if specified (done after fetching due to join complexity)
    let filteredActivities = activities;
    if (category) {
      filteredActivities = activities?.filter((a: { activity_type: { category: string } }) => 
        a.activity_type.category === category
      );
    }

    // Calculate patterns if we have enough data
    const patterns = analyzeActivityPatterns(filteredActivities || []);

    return NextResponse.json({
      activities: filteredActivities,
      total_count: category ? filteredActivities?.length : count,
      patterns,
      pagination: {
        limit,
        offset,
        has_more: (offset + limit) < (count || 0)
      }
    });

  } catch (error) {
    console.error('Error fetching activity history:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

interface ActivityWithType {
  timestamp: string;
  activity_type: {
    name: string;
    category?: string;
  };
}

interface PatternAnalysis {
  time_patterns: Record<string, Record<string, number>>;
  day_patterns: Record<string, Record<string, number>>;
  common_sequences: Array<{
    sequence: string;
    count: number;
    avg_time_gap_minutes: number;
  }>;
}

function analyzeActivityPatterns(activities: ActivityWithType[]): PatternAnalysis | null {
  if (activities.length < 10) {
    return null; // Not enough data for patterns
  }

  // Simple pattern analysis - will be enhanced with AI
  const timePatterns: Record<string, Record<string, number>> = {};
  const dayPatterns: Record<string, Record<string, number>> = {};
  const sequences: Array<{ first: string; second: string; time_gap_minutes: number }> = [];

  activities.forEach((activity, index) => {
    const date = new Date(activity.timestamp);
    const hour = date.getHours();
    const day = date.getDay();
    const type = activity.activity_type.name;

    // Time patterns
    const timeSlot = `${hour}:00-${hour + 1}:00`;
    if (!timePatterns[type]) timePatterns[type] = {};
    timePatterns[type][timeSlot] = (timePatterns[type][timeSlot] || 0) + 1;

    // Day patterns
    const dayName = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][day];
    if (!dayPatterns[type]) dayPatterns[type] = {};
    dayPatterns[type][dayName] = (dayPatterns[type][dayName] || 0) + 1;

    // Look for sequences (activities that often follow each other)
    if (index > 0) {
      const prevActivity = activities[index - 1];
      const timeDiff = new Date(prevActivity.timestamp).getTime() - date.getTime();
      
      // If activities are within 2 hours of each other
      if (Math.abs(timeDiff) < 2 * 60 * 60 * 1000) {
        sequences.push({
          first: type,
          second: prevActivity.activity_type.name,
          time_gap_minutes: Math.abs(timeDiff) / (60 * 1000)
        });
      }
    }
  });

  return {
    time_patterns: timePatterns,
    day_patterns: dayPatterns,
    common_sequences: findCommonSequences(sequences)
  };
}

function findCommonSequences(sequences: Array<{ first: string; second: string; time_gap_minutes: number }>): Array<{ sequence: string; count: number; avg_time_gap_minutes: number }> {
  const sequenceCounts: Record<string, { count: number; avg_time_gap: number }> = {};
  
  sequences.forEach(seq => {
    const key = `${seq.first} → ${seq.second}`;
    if (!sequenceCounts[key]) {
      sequenceCounts[key] = { count: 0, avg_time_gap: 0 };
    }
    sequenceCounts[key].count++;
    sequenceCounts[key].avg_time_gap = 
      (sequenceCounts[key].avg_time_gap * (sequenceCounts[key].count - 1) + seq.time_gap_minutes) / 
      sequenceCounts[key].count;
  });

  // Return top 5 most common sequences
  return Object.entries(sequenceCounts)
    .filter(([, data]) => data.count >= 2)
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, 5)
    .map(([sequence, data]) => ({
      sequence,
      count: data.count,
      avg_time_gap_minutes: Math.round(data.avg_time_gap)
    }));
}