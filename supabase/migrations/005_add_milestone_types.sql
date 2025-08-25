-- Migration: Add Milestone Types and Review System
-- Description: Adds support for achievement vs identity milestones, health scoring, and weekly/monthly reviews

-- Add milestone type and review fields to goals table
ALTER TABLE public.goals
  ADD COLUMN IF NOT EXISTS milestone_type TEXT DEFAULT 'achievement' 
    CHECK (milestone_type IN ('achievement', 'identity')),
  ADD COLUMN IF NOT EXISTS review_cadence TEXT DEFAULT 'none'
    CHECK (review_cadence IN ('none', 'weekly', 'monthly', 'quarterly')),
  ADD COLUMN IF NOT EXISTS success_criteria JSONB DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS last_review_date DATE,
  ADD COLUMN IF NOT EXISTS next_review_date DATE;

-- Update existing milestones based on target_date
UPDATE public.goals 
SET milestone_type = CASE 
  WHEN target_date IS NOT NULL THEN 'achievement'
  ELSE 'identity'
END
WHERE goal_level = 'milestone';

-- Set default review cadence for identity milestones
UPDATE public.goals
SET review_cadence = 'weekly',
    next_review_date = DATE_TRUNC('week', CURRENT_DATE) + INTERVAL '6 days'
WHERE goal_level = 'milestone' 
  AND milestone_type = 'identity';

-- Create milestone_reviews table to store reflection responses and health scores
CREATE TABLE IF NOT EXISTS public.milestone_reviews (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  milestone_id UUID NOT NULL REFERENCES public.goals(id) ON DELETE CASCADE,
  review_date DATE NOT NULL,
  health_score DECIMAL(3,2) CHECK (health_score >= 0 AND health_score <= 1),
  health_status TEXT CHECK (health_status IN ('on-track', 'at-risk', 'off-track')),
  reflection_responses JSONB, -- Array of {prompt: string, response: string}
  linked_goals_performance JSONB, -- Object mapping goal_id to performance score
  ai_summary TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  UNIQUE(milestone_id, review_date)
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_milestone_reviews_milestone ON public.milestone_reviews(milestone_id);
CREATE INDEX IF NOT EXISTS idx_milestone_reviews_user ON public.milestone_reviews(user_id);
CREATE INDEX IF NOT EXISTS idx_milestone_reviews_date ON public.milestone_reviews(review_date DESC);
CREATE INDEX IF NOT EXISTS idx_goals_next_review ON public.goals(next_review_date) 
  WHERE goal_level = 'milestone' AND review_cadence != 'none';

-- Enable Row Level Security on milestone_reviews table
ALTER TABLE public.milestone_reviews ENABLE ROW LEVEL SECURITY;

-- RLS Policies for milestone_reviews table
CREATE POLICY "Users can view own milestone reviews" ON public.milestone_reviews
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own milestone reviews" ON public.milestone_reviews
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own milestone reviews" ON public.milestone_reviews
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own milestone reviews" ON public.milestone_reviews
    FOR DELETE USING (auth.uid() = user_id);

-- Add trigger for updated_at on milestone_reviews
CREATE TRIGGER update_milestone_reviews_updated_at BEFORE UPDATE ON public.milestone_reviews
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Function to update next review date after a review is completed
CREATE OR REPLACE FUNCTION update_next_review_date(p_milestone_id UUID)
RETURNS void AS $$
DECLARE
    v_cadence TEXT;
    v_interval INTERVAL;
BEGIN
    -- Get the review cadence for this milestone
    SELECT review_cadence INTO v_cadence
    FROM public.goals
    WHERE id = p_milestone_id;
    
    -- Calculate the next review date based on cadence
    v_interval := CASE v_cadence
        WHEN 'weekly' THEN INTERVAL '7 days'
        WHEN 'monthly' THEN INTERVAL '1 month'
        WHEN 'quarterly' THEN INTERVAL '3 months'
        ELSE NULL
    END;
    
    -- Update the milestone with next review date
    IF v_interval IS NOT NULL THEN
        UPDATE public.goals
        SET last_review_date = CURRENT_DATE,
            next_review_date = CURRENT_DATE + v_interval
        WHERE id = p_milestone_id;
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to calculate milestone health score based on linked goals
CREATE OR REPLACE FUNCTION calculate_milestone_health(
    p_milestone_id UUID,
    p_review_date DATE DEFAULT CURRENT_DATE
)
RETURNS TABLE (
    score DECIMAL(3,2),
    status TEXT,
    goal_scores JSONB
) AS $$
DECLARE
    v_total_weight NUMERIC := 0;
    v_weighted_score NUMERIC := 0;
    v_goal_scores JSONB := '{}';
    v_final_score DECIMAL(3,2);
    v_status TEXT;
    rec RECORD;
BEGIN
    -- Calculate scores for each linked goal
    FOR rec IN 
        SELECT 
            gc.child_goal_id,
            gc.weight,
            g.goal_text,
            g.frequency,
            g.target_value,
            g.goal_direction,
            g.status,
            COALESCE(
                -- For daily/weekly goals, check recent performance
                CASE 
                    WHEN g.frequency IN ('daily', 'weekly') THEN
                        (SELECT COUNT(*)::NUMERIC / 7
                         FROM public.checkins c
                         WHERE c.user_id = g.user_id
                         AND c.date >= p_review_date - INTERVAL '7 days'
                         AND c.date < p_review_date
                         AND c.goals_completed ? g.id::TEXT)
                    WHEN g.frequency = 'one-time' THEN
                        CASE WHEN g.status = 'completed' THEN 1 ELSE 0 END
                    ELSE 0
                END, 0
            ) as goal_score
        FROM public.goal_connections gc
        JOIN public.goals g ON g.id = gc.child_goal_id
        WHERE gc.parent_goal_id = p_milestone_id
        AND g.status IN ('active', 'completed')
    LOOP
        -- Cap score at 1.0
        rec.goal_score := LEAST(1, rec.goal_score);
        
        -- Add to weighted average
        v_weighted_score := v_weighted_score + (rec.goal_score * COALESCE(rec.weight, 1));
        v_total_weight := v_total_weight + COALESCE(rec.weight, 1);
        
        -- Store individual goal score
        v_goal_scores := v_goal_scores || jsonb_build_object(rec.child_goal_id::TEXT, rec.goal_score);
    END LOOP;
    
    -- Calculate final score
    IF v_total_weight > 0 THEN
        v_final_score := v_weighted_score / v_total_weight;
    ELSE
        v_final_score := 0;
    END IF;
    
    -- Determine health status
    v_status := CASE
        WHEN v_final_score >= 0.8 THEN 'on-track'
        WHEN v_final_score >= 0.5 THEN 'at-risk'
        ELSE 'off-track'
    END;
    
    RETURN QUERY SELECT v_final_score, v_status, v_goal_scores;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- View to get milestones due for review
CREATE OR REPLACE VIEW milestones_due_for_review AS
SELECT 
    g.*,
    u.timezone,
    (SELECT array_agg(
        json_build_object(
            'goal_id', gc.child_goal_id,
            'goal_text', cg.goal_text,
            'weight', gc.weight
        )
    )
    FROM public.goal_connections gc
    JOIN public.goals cg ON cg.id = gc.child_goal_id
    WHERE gc.parent_goal_id = g.id
    ) as linked_goals
FROM public.goals g
JOIN public.users u ON u.id = g.user_id
WHERE g.goal_level = 'milestone'
  AND g.milestone_type = 'identity'
  AND g.review_cadence != 'none'
  AND g.next_review_date <= CURRENT_DATE
  AND g.status = 'active';

-- Grant necessary permissions on the view
GRANT SELECT ON milestones_due_for_review TO authenticated;