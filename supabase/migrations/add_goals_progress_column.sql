-- Add goals_progress column to checkins table to track goal progress values
ALTER TABLE public.checkins 
ADD COLUMN IF NOT EXISTS goals_progress JSONB DEFAULT '{}'::jsonb;

-- Add index for better performance
CREATE INDEX IF NOT EXISTS idx_checkins_goals_progress ON public.checkins USING gin(goals_progress);