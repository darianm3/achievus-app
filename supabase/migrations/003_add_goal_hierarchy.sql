-- Migration: Add Goal Hierarchy Support for Long-term Goals
-- Description: Enables milestone goals with hierarchical sub-goals and progress rollup

-- Add hierarchy fields to goals table
ALTER TABLE public.goals 
ADD COLUMN IF NOT EXISTS parent_goal_id UUID REFERENCES public.goals(id) ON DELETE CASCADE,
ADD COLUMN IF NOT EXISTS goal_level TEXT CHECK (goal_level IN ('milestone', 'goal', 'activity_target')),
ADD COLUMN IF NOT EXISTS target_date DATE,
ADD COLUMN IF NOT EXISTS progress_calculation TEXT DEFAULT 'auto' CHECK (progress_calculation IN ('auto', 'manual', 'ai_evaluated'));

-- Set default values for existing goals
UPDATE public.goals 
SET goal_level = 'goal',
    progress_calculation = 'auto'
WHERE goal_level IS NULL;

-- Create goal_connections table for many-to-many relationships
-- This allows a weekly/monthly goal to contribute to multiple milestones
CREATE TABLE IF NOT EXISTS public.goal_connections (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    child_goal_id UUID REFERENCES public.goals(id) ON DELETE CASCADE NOT NULL,
    parent_goal_id UUID REFERENCES public.goals(id) ON DELETE CASCADE NOT NULL,
    weight NUMERIC DEFAULT 1.0 CHECK (weight >= 0 AND weight <= 1),
    contribution_type TEXT DEFAULT 'progress' CHECK (contribution_type IN ('progress', 'completion', 'both')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(child_goal_id, parent_goal_id)
);

-- Create milestone_progress table for tracking long-term goal progress
CREATE TABLE IF NOT EXISTS public.milestone_progress (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
    goal_id UUID REFERENCES public.goals(id) ON DELETE CASCADE NOT NULL,
    date DATE NOT NULL,
    progress_percentage NUMERIC CHECK (progress_percentage >= 0 AND progress_percentage <= 100),
    activities_completed INTEGER DEFAULT 0,
    goals_met INTEGER DEFAULT 0,
    goals_total INTEGER DEFAULT 0,
    weekly_trend TEXT CHECK (weekly_trend IN ('improving', 'stable', 'declining')),
    ai_summary TEXT,
    key_achievements JSONB,
    blockers JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(goal_id, date)
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_goals_parent_goal_id ON public.goals(parent_goal_id);
CREATE INDEX IF NOT EXISTS idx_goals_goal_level ON public.goals(goal_level);
CREATE INDEX IF NOT EXISTS idx_goals_target_date ON public.goals(target_date);
CREATE INDEX IF NOT EXISTS idx_goal_connections_child ON public.goal_connections(child_goal_id);
CREATE INDEX IF NOT EXISTS idx_goal_connections_parent ON public.goal_connections(parent_goal_id);
CREATE INDEX IF NOT EXISTS idx_milestone_progress_goal_date ON public.milestone_progress(goal_id, date DESC);
CREATE INDEX IF NOT EXISTS idx_milestone_progress_user ON public.milestone_progress(user_id);

-- Enable RLS for new tables
ALTER TABLE public.goal_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.milestone_progress ENABLE ROW LEVEL SECURITY;

-- RLS Policies for goal_connections
CREATE POLICY "Users can view own goal connections" ON public.goal_connections
    FOR SELECT 
    USING (
        EXISTS (
            SELECT 1 FROM public.goals 
            WHERE id IN (child_goal_id, parent_goal_id) 
            AND user_id = auth.uid()
        )
    );

CREATE POLICY "Users can create own goal connections" ON public.goal_connections
    FOR INSERT 
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.goals 
            WHERE id = child_goal_id 
            AND user_id = auth.uid()
        ) AND
        EXISTS (
            SELECT 1 FROM public.goals 
            WHERE id = parent_goal_id 
            AND user_id = auth.uid()
        )
    );

CREATE POLICY "Users can delete own goal connections" ON public.goal_connections
    FOR DELETE 
    USING (
        EXISTS (
            SELECT 1 FROM public.goals 
            WHERE id IN (child_goal_id, parent_goal_id) 
            AND user_id = auth.uid()
        )
    );

-- RLS Policies for milestone_progress
CREATE POLICY "Users can view own milestone progress" ON public.milestone_progress
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own milestone progress" ON public.milestone_progress
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own milestone progress" ON public.milestone_progress
    FOR UPDATE USING (auth.uid() = user_id);

-- Function to calculate rolled-up progress
CREATE OR REPLACE FUNCTION calculate_milestone_progress(milestone_id UUID, calc_date DATE DEFAULT CURRENT_DATE)
RETURNS TABLE (
    progress_percentage NUMERIC,
    activities_completed INTEGER,
    goals_met INTEGER,
    goals_total INTEGER
) AS $$
DECLARE
    total_weight NUMERIC;
    weighted_progress NUMERIC := 0;
    activities_count INTEGER := 0;
    met_count INTEGER := 0;
    total_count INTEGER := 0;
BEGIN
    -- Get all connected child goals
    WITH child_goals AS (
        SELECT 
            gc.child_goal_id,
            gc.weight,
            g.frequency,
            g.target_value,
            g.goal_direction
        FROM goal_connections gc
        JOIN goals g ON g.id = gc.child_goal_id
        WHERE gc.parent_goal_id = milestone_id
        AND g.status = 'active'
    ),
    goal_progress AS (
        SELECT 
            cg.child_goal_id,
            cg.weight,
            COALESCE(
                -- Get progress from daily_progress if available
                (SELECT dp.total_value 
                 FROM daily_progress dp 
                 WHERE dp.goal_id = cg.child_goal_id 
                 AND dp.date = calc_date),
                0
            ) as current_value,
            cg.target_value,
            CASE 
                WHEN cg.target_value IS NULL OR cg.target_value = 0 THEN 0
                WHEN cg.goal_direction = 'maximize' THEN 
                    LEAST(100, (COALESCE(current_value, 0) / cg.target_value) * 100)
                WHEN cg.goal_direction = 'minimize' THEN 
                    GREATEST(0, 100 - ((COALESCE(current_value, 0) / cg.target_value) * 100))
                ELSE 0
            END as progress_pct,
            CASE 
                WHEN cg.target_value IS NULL THEN 
                    CASE WHEN COALESCE(current_value, 0) > 0 THEN 1 ELSE 0 END
                WHEN cg.goal_direction = 'maximize' AND COALESCE(current_value, 0) >= cg.target_value THEN 1
                WHEN cg.goal_direction = 'minimize' AND COALESCE(current_value, 0) <= cg.target_value THEN 1
                ELSE 0
            END as is_met
        FROM child_goals cg
    )
    SELECT 
        SUM(weight) as total_weight,
        SUM(progress_pct * weight) / NULLIF(SUM(weight), 0) as weighted_progress,
        COUNT(DISTINCT a.id) as activities_count,
        SUM(is_met)::INTEGER as met_count,
        COUNT(*)::INTEGER as total_count
    INTO total_weight, weighted_progress, activities_count, met_count, total_count
    FROM goal_progress gp
    LEFT JOIN activities a ON a.timestamp::date = calc_date 
        AND EXISTS (
            SELECT 1 FROM goal_activities ga 
            WHERE ga.goal_id = gp.child_goal_id 
            AND ga.activity_type_id = a.activity_type_id
        );

    RETURN QUERY SELECT 
        COALESCE(weighted_progress, 0)::NUMERIC,
        COALESCE(activities_count, 0)::INTEGER,
        COALESCE(met_count, 0)::INTEGER,
        COALESCE(total_count, 0)::INTEGER;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to update milestone progress when child goals change
CREATE OR REPLACE FUNCTION update_milestone_progress_on_change()
RETURNS TRIGGER AS $$
BEGIN
    -- Update all parent milestones when a goal's progress changes
    INSERT INTO milestone_progress (
        user_id,
        goal_id,
        date,
        progress_percentage,
        activities_completed,
        goals_met,
        goals_total
    )
    SELECT 
        g.user_id,
        gc.parent_goal_id,
        CURRENT_DATE,
        calc.progress_percentage,
        calc.activities_completed,
        calc.goals_met,
        calc.goals_total
    FROM goal_connections gc
    JOIN goals g ON g.id = gc.parent_goal_id
    CROSS JOIN LATERAL calculate_milestone_progress(gc.parent_goal_id, CURRENT_DATE) calc
    WHERE gc.child_goal_id = COALESCE(NEW.goal_id, OLD.goal_id)
    AND g.goal_level = 'milestone'
    ON CONFLICT (goal_id, date) DO UPDATE SET
        progress_percentage = EXCLUDED.progress_percentage,
        activities_completed = EXCLUDED.activities_completed,
        goals_met = EXCLUDED.goals_met,
        goals_total = EXCLUDED.goals_total,
        created_at = NOW();
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for daily_progress updates
CREATE TRIGGER update_milestone_on_daily_progress
    AFTER INSERT OR UPDATE ON public.daily_progress
    FOR EACH ROW EXECUTE FUNCTION update_milestone_progress_on_change();

-- Add trigger for goal_connections changes
CREATE TRIGGER update_milestone_on_connection_change
    AFTER INSERT OR DELETE ON public.goal_connections
    FOR EACH ROW EXECUTE FUNCTION update_milestone_progress_on_change();

-- Update triggers for updated_at
CREATE TRIGGER update_goal_connections_updated_at BEFORE UPDATE ON public.goal_connections
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Sample data helper: Create a milestone goal
-- Example usage:
-- INSERT INTO goals (user_id, goal_text, motivation, goal_level, target_date, frequency, status)
-- VALUES (auth.uid(), 'Complete an Ironman', 'Prove my endurance', 'milestone', '2025-12-31', 'one-time', 'active');