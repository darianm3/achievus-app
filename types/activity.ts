export interface ActivityType {
  id: string;
  name: string;
  display_name: string;
  category: string;
  unit: string | null;
  default_quantity: number;
  icon: string | null;
  is_positive: boolean | null;
  quick_log: boolean;
  created_at: string;
}

export interface Activity {
  id: string;
  user_id: string;
  activity_type_id: string;
  timestamp: string;
  quantity: number;
  context_note: string | null;
  mood: string | null;
  location: string | null;
  embedding_id: string | null;
  created_at: string;
}

export interface GoalActivity {
  id: string;
  goal_id: string;
  activity_type_id: string | null;
  activity_category: string | null;
  impact_direction: 'positive' | 'negative';
  impact_multiplier: number;
  created_at: string;
}

export interface CreateActivityInput {
  activity_type_id: string;
  quantity?: number;
  context_note?: string;
  mood?: string;
  location?: string;
}

export interface CreateCustomActivityTypeInput {
  display_name: string;
  category: string;
  unit?: string;
  default_quantity?: number;
  icon?: string;
  is_positive?: boolean;
  quick_log?: boolean;
}

export interface ActivityWithType extends Activity {
  activity_type: ActivityType;
}

export interface GroupedActivityTypes {
  [category: string]: ActivityType[];
}