-- Add goal_direction column to existing goals table
ALTER TABLE public.goals 
ADD COLUMN IF NOT EXISTS goal_direction TEXT DEFAULT 'maximize' 
CHECK (goal_direction IN ('maximize', 'minimize'));