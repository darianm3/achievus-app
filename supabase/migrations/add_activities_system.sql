-- Activities System Migration
-- This migration adds the activities-based tracking system to replace simple goal counters

-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =====================================================
-- ACTIVITY TYPES CATALOG
-- =====================================================
-- Simplified activity types catalog (keep it simple!)
CREATE TABLE IF NOT EXISTS public.activity_types (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT UNIQUE NOT NULL, -- 'healthy_meal', 'cardio', 'water'
  display_name TEXT NOT NULL, -- 'Healthy Meal', 'Cardio', 'Water'
  category TEXT NOT NULL, -- 'meals', 'exercise', 'hydration'
  unit TEXT, -- 'meals', 'minutes', 'glasses'
  default_quantity NUMERIC DEFAULT 1,
  icon TEXT, -- emoji icon
  is_positive BOOLEAN DEFAULT true, -- true for good, false for bad, null for neutral
  quick_log BOOLEAN DEFAULT true, -- show in quick log buttons
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index for category lookups
CREATE INDEX idx_activity_types_category ON public.activity_types(category);

-- =====================================================
-- ACTIVITY LOGS
-- =====================================================
-- Activity logs (the actual events)
CREATE TABLE IF NOT EXISTS public.activities (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
  activity_type_id UUID REFERENCES public.activity_types(id) NOT NULL,
  
  -- Core data
  timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  quantity NUMERIC NOT NULL DEFAULT 1,
  
  -- SIMPLIFIED: Just one flexible context field
  context_note TEXT, -- "Big Mac and fries", "30 min run in the park", "stressed, ate cookies"
  
  -- Optional structured data (can be null)
  mood TEXT, -- 'energetic', 'tired', 'stressed' (optional)
  location TEXT, -- 'home', 'office', 'gym' (optional)
  
  -- For Pinecone
  embedding_id TEXT, -- reference to vector storage
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes for efficient querying
CREATE INDEX idx_activities_user_id ON public.activities(user_id);
CREATE INDEX idx_activities_timestamp ON public.activities(timestamp DESC);
CREATE INDEX idx_activities_type_id ON public.activities(activity_type_id);
CREATE INDEX idx_activities_user_type_date ON public.activities(user_id, activity_type_id, timestamp);

-- =====================================================
-- GOAL-ACTIVITY LINKING
-- =====================================================
-- Link goals to activity types OR categories they track
CREATE TABLE IF NOT EXISTS public.goal_activities (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  goal_id UUID REFERENCES public.goals(id) ON DELETE CASCADE,
  
  -- EITHER link to specific activity OR category (not both)
  activity_type_id UUID REFERENCES public.activity_types(id),
  activity_category TEXT, -- 'cardio', 'strength', 'alcohol', etc.
  
  -- How this activity affects the goal
  impact_direction TEXT CHECK (impact_direction IN ('positive', 'negative')),
  impact_multiplier NUMERIC DEFAULT 1, -- for weighted activities
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  -- Ensure only one type of link is used
  CHECK (
    (activity_type_id IS NOT NULL AND activity_category IS NULL) OR
    (activity_type_id IS NULL AND activity_category IS NOT NULL)
  ),
  
  -- Unique constraints for both types
  UNIQUE(goal_id, activity_type_id),
  UNIQUE(goal_id, activity_category)
);

-- Indexes for goal-activity lookups
CREATE INDEX idx_goal_activities_goal_id ON public.goal_activities(goal_id);
CREATE INDEX idx_goal_activities_type_id ON public.goal_activities(activity_type_id);
CREATE INDEX idx_goal_activities_category ON public.goal_activities(activity_category);

-- =====================================================
-- DAILY PROGRESS CACHE
-- =====================================================
-- Calculated daily progress (cached for performance)
CREATE TABLE IF NOT EXISTS public.daily_progress (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
  goal_id UUID REFERENCES public.goals(id) ON DELETE CASCADE NOT NULL,
  date DATE NOT NULL,
  
  -- Calculated from activities
  total_value NUMERIC DEFAULT 0,
  activity_count INTEGER DEFAULT 0,
  
  -- Cache key info
  last_activity_id UUID REFERENCES public.activities(id),
  calculated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  UNIQUE(user_id, goal_id, date)
);

-- Indexes for progress lookups
CREATE INDEX idx_daily_progress_user_date ON public.daily_progress(user_id, date);
CREATE INDEX idx_daily_progress_goal_date ON public.daily_progress(goal_id, date);

-- =====================================================
-- ACTIVITY PATTERNS
-- =====================================================
-- Activity patterns detected by AI
CREATE TABLE IF NOT EXISTS public.activity_patterns (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
  pattern_type TEXT, -- 'trigger', 'cascade', 'time_based', 'context_based'
  
  -- Pattern details
  trigger_activity_type UUID REFERENCES public.activity_types(id),
  result_activity_type UUID REFERENCES public.activity_types(id),
  
  pattern_description TEXT, -- "Coffee after 3pm → Poor sleep"
  confidence_score NUMERIC CHECK (confidence_score >= 0 AND confidence_score <= 1),
  occurrence_count INTEGER DEFAULT 1,
  
  -- Time patterns
  common_time TIME,
  common_day_of_week INTEGER CHECK (common_day_of_week >= 0 AND common_day_of_week <= 6),
  
  first_detected TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  last_occurred TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes for pattern analysis
CREATE INDEX idx_activity_patterns_user_id ON public.activity_patterns(user_id);
CREATE INDEX idx_activity_patterns_type ON public.activity_patterns(pattern_type);
CREATE INDEX idx_activity_patterns_confidence ON public.activity_patterns(confidence_score DESC);

-- =====================================================
-- ROW LEVEL SECURITY
-- =====================================================
-- Enable RLS on all new tables
ALTER TABLE public.activity_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.goal_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_patterns ENABLE ROW LEVEL SECURITY;

-- RLS Policies for activity_types (public read, admin write)
CREATE POLICY "Anyone can view activity types" ON public.activity_types
    FOR SELECT USING (true);

-- RLS Policies for activities
CREATE POLICY "Users can view own activities" ON public.activities
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own activities" ON public.activities
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own activities" ON public.activities
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own activities" ON public.activities
    FOR DELETE USING (auth.uid() = user_id);

-- RLS Policies for goal_activities
CREATE POLICY "Users can view own goal activities" ON public.goal_activities
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.goals 
            WHERE goals.id = goal_activities.goal_id 
            AND goals.user_id = auth.uid()
        )
    );

CREATE POLICY "Users can manage own goal activities" ON public.goal_activities
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.goals 
            WHERE goals.id = goal_activities.goal_id 
            AND goals.user_id = auth.uid()
        )
    );

-- RLS Policies for daily_progress
CREATE POLICY "Users can view own daily progress" ON public.daily_progress
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can manage own daily progress" ON public.daily_progress
    FOR ALL USING (auth.uid() = user_id);

-- RLS Policies for activity_patterns
CREATE POLICY "Users can view own activity patterns" ON public.activity_patterns
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can manage own activity patterns" ON public.activity_patterns
    FOR ALL USING (auth.uid() = user_id);

-- =====================================================
-- INITIAL ACTIVITY TYPES DATA
-- =====================================================
-- SIMPLIFIED: Core activity types only (users can add details in context_note)
INSERT INTO public.activity_types (name, display_name, category, unit, icon, is_positive, quick_log) VALUES
  -- Meals (just 5 simple options)
  ('healthy_meal', 'Healthy Meal', 'meals', 'meals', '😊', true, true),
  ('unhealthy_meal', 'Unhealthy Meal', 'meals', 'meals', '😔', false, true),
  ('moderate_meal', 'Moderate Meal', 'meals', 'meals', '😐', null, true),
  ('snack', 'Snack', 'meals', 'snacks', '🍿', null, true),
  ('skipped_meal', 'Skipped Meal', 'meals', 'meals', '⏭️', false, false),
  
  -- Exercise (simple categories, details in context)
  ('cardio', 'Cardio', 'exercise', 'minutes', '🏃', true, true),
  ('strength', 'Strength Training', 'exercise', 'minutes', '💪', true, true),
  ('flexibility', 'Flexibility/Yoga', 'exercise', 'minutes', '🧘', true, true),
  ('sports', 'Sports/Recreation', 'exercise', 'minutes', '⚽', true, true),
  
  -- Hydration
  ('water', 'Water', 'hydration', 'glasses', '💧', true, true),
  ('other_hydration', 'Other Hydration', 'hydration', 'servings', '🥤', null, false),
  
  -- Substances (simple tracking)
  ('alcohol', 'Alcohol', 'substances', 'drinks', '🍺', false, true),
  ('caffeine', 'Caffeine', 'substances', 'servings', '☕', null, true),
  ('smoking', 'Smoking', 'substances', 'times', '🚬', false, false),
  
  -- Productivity
  ('deep_work', 'Deep Work', 'productivity', 'minutes', '🎯', true, true),
  ('distraction', 'Distraction', 'productivity', 'minutes', '📱', false, false),
  
  -- Wellness
  ('meditation', 'Meditation', 'wellness', 'minutes', '🧘', true, true),
  ('sleep', 'Sleep', 'wellness', 'hours', '😴', true, true),
  ('stress_relief', 'Stress Relief', 'wellness', 'sessions', '😌', true, false)
ON CONFLICT (name) DO NOTHING;

-- =====================================================
-- HELPER VIEWS
-- =====================================================
-- Create category summary view for easier querying
CREATE OR REPLACE VIEW public.activity_categories AS
SELECT DISTINCT 
  category,
  COUNT(*) as activity_count,
  BOOL_AND(is_positive) as all_positive,
  BOOL_OR(is_positive = false) as has_negative
FROM public.activity_types
GROUP BY category;

-- Create view for user's recent activities with type info
CREATE OR REPLACE VIEW public.recent_activities AS
SELECT 
  a.*,
  at.display_name,
  at.category,
  at.unit,
  at.icon,
  at.is_positive
FROM public.activities a
JOIN public.activity_types at ON a.activity_type_id = at.id
ORDER BY a.timestamp DESC;

-- =====================================================
-- HELPER FUNCTIONS
-- =====================================================
-- Function to calculate goal progress from activities
CREATE OR REPLACE FUNCTION public.calculate_goal_progress(
  p_goal_id UUID,
  p_date DATE
) RETURNS NUMERIC AS $$
DECLARE
  v_total NUMERIC := 0;
  v_activity_record RECORD;
BEGIN
  -- Sum up all activities that contribute to this goal
  FOR v_activity_record IN
    SELECT 
      a.quantity,
      ga.impact_direction,
      ga.impact_multiplier
    FROM public.activities a
    JOIN public.goal_activities ga ON (
      (ga.activity_type_id = a.activity_type_id) OR
      (ga.activity_category = (SELECT category FROM public.activity_types WHERE id = a.activity_type_id))
    )
    WHERE ga.goal_id = p_goal_id
      AND DATE(a.timestamp) = p_date
  LOOP
    IF v_activity_record.impact_direction = 'positive' THEN
      v_total := v_total + (v_activity_record.quantity * COALESCE(v_activity_record.impact_multiplier, 1));
    ELSE
      v_total := v_total - (v_activity_record.quantity * COALESCE(v_activity_record.impact_multiplier, 1));
    END IF;
  END LOOP;
  
  RETURN v_total;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to update daily progress cache
CREATE OR REPLACE FUNCTION public.update_daily_progress_cache(
  p_user_id UUID,
  p_goal_id UUID,
  p_date DATE
) RETURNS VOID AS $$
BEGIN
  INSERT INTO public.daily_progress (user_id, goal_id, date, total_value, activity_count)
  VALUES (
    p_user_id,
    p_goal_id,
    p_date,
    public.calculate_goal_progress(p_goal_id, p_date),
    (
      SELECT COUNT(*)
      FROM public.activities a
      JOIN public.goal_activities ga ON (
        (ga.activity_type_id = a.activity_type_id) OR
        (ga.activity_category = (SELECT category FROM public.activity_types WHERE id = a.activity_type_id))
      )
      WHERE ga.goal_id = p_goal_id
        AND a.user_id = p_user_id
        AND DATE(a.timestamp) = p_date
    )
  )
  ON CONFLICT (user_id, goal_id, date)
  DO UPDATE SET
    total_value = EXCLUDED.total_value,
    activity_count = EXCLUDED.activity_count,
    calculated_at = NOW();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to update progress cache when activities are logged
CREATE OR REPLACE FUNCTION public.trigger_update_progress_cache()
RETURNS TRIGGER AS $$
BEGIN
  -- Update progress for all goals affected by this activity
  PERFORM public.update_daily_progress_cache(
    NEW.user_id,
    ga.goal_id,
    DATE(NEW.timestamp)
  )
  FROM public.goal_activities ga
  WHERE ga.activity_type_id = NEW.activity_type_id
     OR ga.activity_category = (SELECT category FROM public.activity_types WHERE id = NEW.activity_type_id);
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_progress_on_activity_insert
  AFTER INSERT ON public.activities
  FOR EACH ROW
  EXECUTE FUNCTION public.trigger_update_progress_cache();

CREATE TRIGGER update_progress_on_activity_update
  AFTER UPDATE ON public.activities
  FOR EACH ROW
  EXECUTE FUNCTION public.trigger_update_progress_cache();

-- Add updated_at triggers for new tables
CREATE TRIGGER update_activities_updated_at BEFORE UPDATE ON public.activities
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =====================================================
-- MIGRATION HELPERS
-- =====================================================
-- Function to migrate existing goal progress to activities (optional, can be run manually)
CREATE OR REPLACE FUNCTION public.migrate_existing_progress()
RETURNS void AS $$
DECLARE
  v_goal RECORD;
  v_checkin RECORD;
BEGIN
  -- This is a placeholder for migrating existing data
  -- Would need to be customized based on actual data structure
  -- For now, just log that migration is available
  RAISE NOTICE 'Migration helper ready. Run custom migration based on existing data.';
END;
$$ LANGUAGE plpgsql;

-- Add comment to document the migration
COMMENT ON FUNCTION public.migrate_existing_progress() IS 'Helper function to migrate existing goal progress to activities system. Customize based on current data.';