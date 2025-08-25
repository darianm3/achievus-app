// Goal-related types for the application

export type GoalLevel = 'milestone' | 'goal' | 'activity_target';
export type GoalDirection = 'maximize' | 'minimize';
export type GoalFrequency = 'one-time' | 'daily' | 'weekly' | 'monthly';
export type GoalStatus = 'active' | 'completed' | 'abandoned' | 'paused';
export type GoalCategory = 'fitness' | 'nutrition' | 'productivity' | 'learning' | 'health' | 'finance' | 'relationships' | 'other';
export type ProgressCalculation = 'auto' | 'manual' | 'ai_evaluated';
export type ContributionType = 'progress' | 'completion' | 'both';
export type WeeklyTrend = 'improving' | 'stable' | 'declining';

// New milestone review types
export type MilestoneType = 'achievement' | 'identity';
export type ReviewCadence = 'none' | 'weekly' | 'monthly' | 'quarterly';
export type HealthStatus = 'on-track' | 'at-risk' | 'off-track';

export interface Goal {
  id: string;
  user_id: string;
  goal_text: string;
  motivation: string;
  previous_attempts?: string | null;
  category?: GoalCategory | null;
  target_value?: number | null;
  target_unit?: string | null;
  frequency?: GoalFrequency | null;
  goal_direction?: GoalDirection;
  created_at: string;
  completed_at?: string | null;
  status?: GoalStatus;
  updated_at?: string;
  
  // Hierarchy fields
  parent_goal_id?: string | null;
  goal_level?: GoalLevel | null;
  target_date?: string | null;
  progress_calculation?: ProgressCalculation;
  
  // Milestone review fields
  milestone_type?: MilestoneType;
  review_cadence?: ReviewCadence;
  success_criteria?: MilestoneSuccessCriteria;
  last_review_date?: string | null;
  next_review_date?: string | null;
  
  // Computed fields (from joins)
  child_goals?: Goal[];
  parent_goals?: Goal[];
  connections?: GoalConnection[];
  current_progress?: number;
  current_health_status?: HealthStatus;
  milestone_progress?: MilestoneProgress;
}

export interface GoalConnection {
  id: string;
  child_goal_id: string;
  parent_goal_id: string;
  weight: number;
  contribution_type: ContributionType;
  created_at: string;
  updated_at?: string;
  
  // Joined data
  child_goal?: Goal;
  parent_goal?: Goal;
}

export interface MilestoneProgress {
  id: string;
  user_id: string;
  goal_id: string;
  date: string;
  progress_percentage: number;
  activities_completed: number;
  goals_met: number;
  goals_total: number;
  weekly_trend?: WeeklyTrend | null;
  ai_summary?: string | null;
  key_achievements?: any;
  blockers?: any;
  created_at: string;
  
  // Joined data
  goal?: Goal;
}

// Helper type for creating new goals
export interface CreateGoalInput {
  goal_text: string;
  motivation: string;
  previous_attempts?: string;
  category?: GoalCategory;
  target_value?: number;
  target_unit?: string;
  frequency?: GoalFrequency;
  goal_direction?: GoalDirection;
  status?: GoalStatus;
  
  // Hierarchy fields
  parent_goal_id?: string;
  goal_level?: GoalLevel;
  target_date?: string;
  progress_calculation?: ProgressCalculation;
  
  // Milestone review fields
  milestone_type?: MilestoneType;
  review_cadence?: ReviewCadence;
  success_criteria?: MilestoneSuccessCriteria;
}

// Helper type for updating goals
export interface UpdateGoalInput extends Partial<CreateGoalInput> {
  id: string;
}

// Type for goal hierarchy tree structure
export interface GoalHierarchyNode {
  goal: Goal;
  children: GoalHierarchyNode[];
  connections: GoalConnection[];
  progress: {
    percentage: number;
    activities_today: number;
    goals_met_today: number;
    trend: WeeklyTrend | null;
  };
}

// Type for goal with all related data
export interface GoalWithRelations extends Goal {
  activities?: any[]; // From existing activity types
  daily_progress?: any[]; // From existing daily_progress table
  child_goals: Goal[];
  parent_goals: Goal[];
  milestone_progress_history?: MilestoneProgress[]; // Renamed to avoid conflict with Goal's milestone_progress field
}

// Type for milestone dashboard view
export interface MilestoneDashboard {
  milestones: GoalWithRelations[];
  today_impact: {
    milestone_id: string;
    milestone_name: string;
    progress_delta: number;
    activities_contributed: number;
  }[];
  upcoming_targets: {
    date: string;
    milestone_id: string;
    milestone_name: string;
    days_remaining: number;
  }[];
}

// Type for progress rollup calculation
export interface ProgressRollup {
  goal_id: string;
  date: string;
  direct_progress: number;
  child_progress: number;
  weighted_progress: number;
  activities_count: number;
  goals_met: number;
  goals_total: number;
}

// Milestone review types
export interface MilestoneSuccessCriteria {
  goal_weights?: Record<string, number>;
  reflection_prompts?: string[];
  custom_metrics?: Record<string, any>;
}

export interface ReflectionResponse {
  prompt: string;
  response: string;
}

export interface MilestoneReview {
  id: string;
  user_id: string;
  milestone_id: string;
  review_date: string;
  health_score: number;
  health_status: HealthStatus;
  reflection_responses: ReflectionResponse[];
  linked_goals_performance: Record<string, number>;
  ai_summary?: string | null;
  created_at: string;
  updated_at?: string;
}

export interface MilestoneHealthScore {
  score: number;
  status: HealthStatus;
  goalScores: Record<string, number>;
}

// Helper type for creating milestone reviews
export interface CreateMilestoneReviewInput {
  milestone_id: string;
  review_date?: string;
  reflection_responses: ReflectionResponse[];
}

// Helper type for milestone review with related data
export interface MilestoneReviewWithRelations extends MilestoneReview {
  milestone: Goal;
  linked_goals: Goal[];
}