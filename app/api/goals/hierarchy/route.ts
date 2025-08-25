import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { Goal, GoalHierarchyNode } from '@/types/goals';

export async function GET() {
  try {
    const supabase = await createClient();
    
    // Get current user
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get all goals with connections
    const { data: goals, error } = await supabase
      .from('goals')
      .select(`
        *,
        parent_connections:goal_connections!child_goal_id(
          id,
          parent_goal_id,
          weight,
          contribution_type
        ),
        child_connections:goal_connections!parent_goal_id(
          id,
          child_goal_id,
          weight,
          contribution_type
        ),
        milestone_progress(
          progress_percentage,
          activities_completed,
          goals_met,
          goals_total,
          weekly_trend,
          date
        ),
        daily_progress(
          total_value,
          activity_count,
          date
        )
      `)
      .eq('user_id', user.id)
      .eq('status', 'active')
      .order('goal_level', { ascending: false }) // milestones first
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching goals hierarchy:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Build hierarchy tree
    const goalsMap = new Map<string, Goal>();
    const hierarchy: GoalHierarchyNode[] = [];
    const today = new Date().toISOString().split('T')[0];

    // First pass: create map of all goals
    goals?.forEach(goal => {
      goalsMap.set(goal.id, goal);
    });

    // Second pass: build tree structure
    const processedIds = new Set<string>();
    
    const buildNode = (goal: any): GoalHierarchyNode => {
      processedIds.add(goal.id);
      
      // Get today's progress
      const todayMilestoneProgress = goal.milestone_progress?.find(
        (p: any) => p.date === today
      );
      const todayDailyProgress = goal.daily_progress?.find(
        (p: any) => p.date === today
      );
      
      // Find child goals
      const childGoals: GoalHierarchyNode[] = [];
      goal.child_connections?.forEach((connection: any) => {
        const childGoal = goalsMap.get(connection.child_goal_id);
        if (childGoal && !processedIds.has(connection.child_goal_id)) {
          childGoals.push(buildNode(childGoal));
        }
      });
      
      return {
        goal: {
          ...goal,
          child_connections: undefined,
          parent_connections: undefined,
          milestone_progress: undefined,
          daily_progress: undefined
        },
        children: childGoals,
        connections: goal.child_connections || [],
        progress: {
          percentage: todayMilestoneProgress?.progress_percentage || 
                     (todayDailyProgress && goal.target_value ? 
                       Math.min(100, (todayDailyProgress.total_value / goal.target_value) * 100) : 0),
          activities_today: todayMilestoneProgress?.activities_completed || 
                           todayDailyProgress?.activity_count || 0,
          goals_met_today: todayMilestoneProgress?.goals_met || 0,
          trend: todayMilestoneProgress?.weekly_trend || null
        }
      };
    };

    // Build tree starting from milestones (top-level goals)
    goals?.forEach(goal => {
      if (goal.goal_level === 'milestone' && !processedIds.has(goal.id)) {
        hierarchy.push(buildNode(goal));
      }
    });
    
    // Add any standalone goals (not connected to milestones)
    goals?.forEach(goal => {
      if (!processedIds.has(goal.id) && goal.parent_connections?.length === 0) {
        hierarchy.push(buildNode(goal));
      }
    });

    // Calculate summary statistics
    const stats = {
      total_milestones: hierarchy.filter(n => n.goal.goal_level === 'milestone').length,
      total_goals: goals?.length || 0,
      active_today: goals?.filter(g => {
        const progress = g.daily_progress?.find((p: any) => p.date === today);
        return progress && progress.activity_count > 0;
      }).length || 0,
      average_progress: hierarchy
        .filter(n => n.goal.goal_level === 'milestone')
        .reduce((sum, n) => sum + n.progress.percentage, 0) / 
        (hierarchy.filter(n => n.goal.goal_level === 'milestone').length || 1)
    };

    return NextResponse.json({ 
      hierarchy,
      stats,
      last_updated: new Date().toISOString()
    });
  } catch (error) {
    console.error('Unexpected error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch goal hierarchy' },
      { status: 500 }
    );
  }
}