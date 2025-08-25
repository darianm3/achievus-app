export type GoalCategory = 
  | 'fitness' 
  | 'nutrition' 
  | 'productivity' 
  | 'learning' 
  | 'health' 
  | 'finance' 
  | 'relationships' 
  | 'other';

export type GoalFrequency = 'one-time' | 'daily' | 'weekly' | 'monthly';

export type GoalStatus = 'active' | 'completed' | 'abandoned' | 'paused';

export type GoalDirection = 'maximize' | 'minimize'; // maximize = more is better, minimize = less is better

export interface Goal {
  id: string;
  user_id: string;
  goal_text: string;
  motivation: string;
  previous_attempts: string | null;
  category: GoalCategory | null;
  target_value: number | null;
  target_unit: string | null;
  frequency: GoalFrequency | null;
  goal_direction: GoalDirection | null;
  status: GoalStatus;
  created_at: string;
  completed_at: string | null;
  updated_at: string;
  goal_activities?: { id: string }[];
}

export interface CreateGoalInput {
  goal_text: string;
  motivation: string;
  previous_attempts?: string;
  category?: GoalCategory;
  target_value?: number;
  target_unit?: string;
  frequency?: GoalFrequency;
  goal_direction?: GoalDirection;
  linked_activities?: {
    activity_type_ids?: string[];
    activity_categories?: string[];
    new_activities?: {
      display_name: string;
      category: string;
      unit?: string;
      icon?: string;
    }[];
  };
}

export interface UpdateGoalInput {
  goal_text?: string;
  motivation?: string;
  previous_attempts?: string;
  category?: GoalCategory;
  target_value?: number;
  target_unit?: string;
  frequency?: GoalFrequency;
  goal_direction?: GoalDirection;
  status?: GoalStatus;
}