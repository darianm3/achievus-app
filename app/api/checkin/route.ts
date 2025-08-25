import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { storeMemory, findSimilarPatterns } from '@/lib/pinecone';

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { 
      date, 
      goals_completed,
      excuse_given,
      ai_response,
      accountability_score,
      pattern_detected,
      is_catchup = false
    } = await request.json();

    if (!date) {
      return NextResponse.json(
        { error: 'Date is required' }, 
        { status: 400 }
      );
    }

    // Get the existing checkin for this date
    const { data: existingCheckin, error: fetchError } = await supabase
      .from('checkins')
      .select('*')
      .eq('user_id', user.id)
      .eq('date', date)
      .single();

    if (fetchError && fetchError.code !== 'PGRST116') {
      throw fetchError;
    }

    // For catch-up check-ins, create a new checkin if it doesn't exist
    if (is_catchup && !existingCheckin) {
      // Get user's recurring goals to populate goals_planned
      const { data: recurringGoals } = await supabase
        .from('goals')
        .select('*')
        .eq('user_id', user.id)
        .eq('status', 'active')
        .in('frequency', ['daily', 'weekly']);

      const dayOfWeek = new Date(date).getDay();
      const applicableGoals = recurringGoals?.filter(goal => {
        if (goal.frequency === 'daily') return true;
        if (goal.frequency === 'weekly' && dayOfWeek === 1) return true;
        return false;
      }) || [];

      const goals_planned = applicableGoals.map(goal => ({
        id: goal.id,
        goal_text: goal.goal_text,
        category: goal.category,
        frequency: goal.frequency,
        target_value: goal.target_value,
        target_unit: goal.target_unit,
        motivation: goal.motivation
      }));

      // Create the checkin with planned goals
      const { data: newCheckin, error: createError } = await supabase
        .from('checkins')
        .insert({
          user_id: user.id,
          date,
          goals_planned,
          goals_completed,
          excuse_given,
          ai_response: ai_response || 'Catch-up check-in',
          accountability_score,
          pattern_detected
        })
        .select()
        .single();

      if (createError) throw createError;

      return NextResponse.json({ 
        success: true, 
        checkin: newCheckin,
        is_catchup: true
      });
    }

    if (!existingCheckin && !is_catchup) {
      return NextResponse.json(
        { error: 'No planning session found for this date. Please plan your goals first.' }, 
        { status: 400 }
      );
    }

    // Update the checkin with completion data
    const { data: updatedCheckin, error: updateError } = await supabase
      .from('checkins')
      .update({
        goals_completed,
        excuse_given,
        ai_response,
        accountability_score,
        pattern_detected,
        updated_at: new Date().toISOString()
      })
      .eq('id', existingCheckin.id)
      .select()
      .single();

    if (updateError) {
      throw updateError;
    }

    // Save the check-in conversation
    if (ai_response) {
      const checkinMessage = `Evening check-in - Accountability Score: ${accountability_score}%. ${excuse_given || 'No additional notes.'}`;
      
      await supabase
        .from('conversations')
        .insert({
          user_id: user.id,
          message_type: 'checkin',
          user_message: checkinMessage,
          ai_response: ai_response,
          emotional_tone: accountability_score >= 80 ? 'supportive' : 
                          accountability_score >= 50 ? 'balanced' : 'challenging'
        });
    }

    // Fetch today's activities to include in context
    const { data: todayActivities } = await supabase
      .from('activity_logs')
      .select('activity_type, quantity, context_note, mood, location, logged_at')
      .eq('user_id', user.id)
      .gte('logged_at', `${date}T00:00:00`)
      .lte('logged_at', `${date}T23:59:59`)
      .order('logged_at', { ascending: true });

    // Store check-in in Pinecone for pattern detection (always, not just when AI response exists)
    try {
      console.log('📊 Check-in session - User ID:', user.id);
      console.log('📅 Check-in for date:', date);
      console.log('💯 Accountability score:', accountability_score || 'Not calculated');
      console.log('📝 Activities logged today:', todayActivities?.length || 0);
      
      const activitiesContext = todayActivities?.map(a => 
        `${a.activity_type}: ${a.quantity} at ${new Date(a.logged_at).toLocaleTimeString()}${a.context_note ? ` (${a.context_note})` : ''}${a.mood ? ` [mood: ${a.mood}]` : ''}`
      ).join('\n');
      
      const checkinContext = `Date: ${date}\nAccountability Score: ${accountability_score || 'N/A'}%\nExcuse: ${excuse_given || 'None'}\nAI Response: ${ai_response || 'None generated'}\nPatterns: ${pattern_detected || 'None detected'}\nGoals Completed: ${JSON.stringify(goals_completed || [])}\nActivities Today:\n${activitiesContext || 'No activities logged'}`;
      
      console.log('💾 Attempting to store check-in in Pinecone...');
      await storeMemory(user.id, checkinContext, {
        type: 'checkin',
        completed: accountability_score >= 70,
        excuse: excuse_given,
        pattern: pattern_detected,
        emotionalTone: accountability_score >= 80 ? 'supportive' : 
                      accountability_score >= 50 ? 'balanced' : 'challenging',
        content: checkinContext
      });
      console.log('✅ Check-in stored successfully in Pinecone');

      // Find similar past patterns
      if (excuse_given) {
        const similarExcuses = await findSimilarPatterns(user.id, excuse_given, { type: 'excuse' });
        console.log('🔍 Similar past excuses found:', similarExcuses.length);
      }
    } catch (error) {
      console.error('❌ Error storing check-in in Pinecone:', error);
      console.error('Full error:', JSON.stringify(error, null, 2));
      // Continue even if Pinecone storage fails
    }

    // Track patterns if detected
    if (pattern_detected) {
      const patterns = pattern_detected.split(';').map((p: string) => p.trim());
      
      for (const pattern of patterns) {
        // Check if this pattern already exists
        const { data: existingPattern } = await supabase
          .from('patterns')
          .select('id, occurrences')
          .eq('user_id', user.id)
          .eq('pattern_description', pattern)
          .single();

        if (existingPattern) {
          // Increment occurrence count
          await supabase
            .from('patterns')
            .update({
              occurrences: existingPattern.occurrences + 1,
              last_occurred: new Date().toISOString(),
              confidence_score: Math.min(1, (existingPattern.occurrences + 1) * 0.1),
              updated_at: new Date().toISOString()
            })
            .eq('id', existingPattern.id);
        } else {
          // Create new pattern
          await supabase
            .from('patterns')
            .insert({
              user_id: user.id,
              pattern_type: determinePatternType(pattern),
              pattern_description: pattern,
              occurrences: 1,
              confidence_score: 0.1,
              last_occurred: new Date().toISOString()
            });
        }
      }
    }

    // Calculate milestone impact from today's check-in
    const milestoneImpact = await calculateMilestoneImpact(supabase, user.id, goals_completed);

    // Analyze historical performance for advanced patterns
    await analyzeHistoricalPatterns(supabase, user.id);

    return NextResponse.json({ 
      success: true, 
      checkin: updatedCheckin,
      milestone_impact: milestoneImpact
    });
  } catch (error) {
    console.error('Checkin API error:', error);
    return NextResponse.json(
      { error: 'Failed to save check-in' },
      { status: 500 }
    );
  }
}

function determinePatternType(pattern: string): string {
  const lowerPattern = pattern.toLowerCase();
  
  if (lowerPattern.includes('fail') || lowerPattern.includes('skip')) {
    return 'failure_trigger';
  } else if (lowerPattern.includes('success') || lowerPattern.includes('complet')) {
    return 'success_pattern';
  } else if (lowerPattern.includes('time') || lowerPattern.includes('day') || lowerPattern.includes('week')) {
    return 'time_pattern';
  } else {
    return 'excuse_pattern';
  }
}

async function analyzeHistoricalPatterns(supabase: any, userId: string) {
  try {
    // Get last 30 days of check-ins
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    
    const { data: recentCheckins } = await supabase
      .from('checkins')
      .select('*')
      .eq('user_id', userId)
      .gte('date', thirtyDaysAgo.toISOString().split('T')[0])
      .order('date', { ascending: false });

    if (!recentCheckins || recentCheckins.length < 5) {
      return; // Not enough data for pattern analysis
    }

    // Analyze day of week patterns
    const dayPerformance: { [key: string]: number[] } = {
      Monday: [], Tuesday: [], Wednesday: [], Thursday: [], 
      Friday: [], Saturday: [], Sunday: []
    };

    recentCheckins.forEach((checkin: any) => {
      if (checkin.accountability_score !== null) {
        const dayName = new Date(checkin.date).toLocaleDateString('en-US', { weekday: 'long' });
        dayPerformance[dayName].push(checkin.accountability_score);
      }
    });

    // Find consistently poor performing days
    for (const [day, scores] of Object.entries(dayPerformance)) {
      if (scores.length >= 3) {
        const avgScore = scores.reduce((a, b) => a + b, 0) / scores.length;
        if (avgScore < 50) {
          const pattern = `Consistently poor performance on ${day}s (avg: ${Math.round(avgScore)}%)`;
          
          // Check if pattern exists
          const { data: existingPattern } = await supabase
            .from('patterns')
            .select('id')
            .eq('user_id', userId)
            .eq('pattern_description', pattern)
            .single();

          if (!existingPattern) {
            await supabase
              .from('patterns')
              .insert({
                user_id: userId,
                pattern_type: 'time_pattern',
                pattern_description: pattern,
                occurrences: scores.length,
                confidence_score: Math.min(1, scores.length * 0.15),
                last_occurred: new Date().toISOString()
              });
          }
        }
      }
    }

    // Analyze excuse patterns
    const excuses = recentCheckins
      .filter((c: any) => c.excuse_given && c.accountability_score < 60)
      .map((c: any) => c.excuse_given.toLowerCase());

    const commonWords = ['tired', 'busy', 'forgot', 'late', 'sick', 'meeting', 'work'];
    const excuseFrequency: { [key: string]: number } = {};

    excuses.forEach((excuse: string) => {
      commonWords.forEach(word => {
        if (excuse.includes(word)) {
          excuseFrequency[word] = (excuseFrequency[word] || 0) + 1;
        }
      });
    });

    // Create patterns for frequent excuses
    for (const [word, count] of Object.entries(excuseFrequency)) {
      if (count >= 3) {
        const pattern = `Frequent excuse: "${word}" (${count} times in last 30 days)`;
        
        const { data: existingPattern } = await supabase
          .from('patterns')
          .select('id')
          .eq('user_id', userId)
          .eq('pattern_description', pattern)
          .single();

        if (!existingPattern) {
          await supabase
            .from('patterns')
            .insert({
              user_id: userId,
              pattern_type: 'excuse_pattern',
              pattern_description: pattern,
              occurrences: count,
              confidence_score: Math.min(1, count * 0.2),
              last_occurred: new Date().toISOString()
            });
        }
      }
    }

  } catch (error) {
    console.error('Error analyzing historical patterns:', error);
  }
}

async function calculateMilestoneImpact(supabase: any, userId: string, goalsCompleted: any) {
  try {
    // Get user's milestones
    const { data: milestones } = await supabase
      .from('goals')
      .select('id, goal_text, target_date')
      .eq('user_id', userId)
      .eq('goal_level', 'milestone')
      .eq('status', 'active');

    if (!milestones || milestones.length === 0) {
      return null;
    }

    // Get completed goal IDs
    const completedGoalIds = goalsCompleted
      ?.filter((g: any) => g.completed)
      ?.map((g: any) => g.id) || [];

    const impacts = [];

    for (const milestone of milestones) {
      // Count how many completed goals contribute to this milestone
      const { data: connections } = await supabase
        .from('goal_connections')
        .select('child_goal_id')
        .eq('parent_goal_id', milestone.id)
        .in('child_goal_id', completedGoalIds);

      const contributingGoals = connections?.length || 0;

      if (contributingGoals > 0) {
        // Calculate progress boost
        const { data: todayProgress } = await supabase
          .rpc('calculate_milestone_progress', {
            milestone_id: milestone.id,
            calc_date: new Date().toISOString().split('T')[0]
          });

        const progressBoost = todayProgress?.[0]?.progress_percentage || 0;

        impacts.push({
          milestone_id: milestone.id,
          milestone_name: milestone.goal_text,
          contributing_goals: contributingGoals,
          progress_boost: progressBoost,
          message: `${contributingGoals} completed goals contributed to "${milestone.goal_text}"`
        });
      }
    }

    return impacts.length > 0 ? impacts : null;
  } catch (error) {
    console.error('Error calculating milestone impact:', error);
    return null;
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
      // Get most recent patterns
      const { data: patterns, error } = await supabase
        .from('patterns')
        .select('*')
        .eq('user_id', user.id)
        .order('confidence_score', { ascending: false })
        .limit(5);

      if (error) {
        throw error;
      }

      return NextResponse.json({ patterns });
    }

    // Get specific date checkin
    const { data: checkin, error } = await supabase
      .from('checkins')
      .select('*')
      .eq('user_id', user.id)
      .eq('date', date)
      .single();

    if (error && error.code !== 'PGRST116') {
      throw error;
    }

    return NextResponse.json({ checkin });
  } catch (error) {
    console.error('Checkin GET error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch check-in data' },
      { status: 500 }
    );
  }
}