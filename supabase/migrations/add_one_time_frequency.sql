-- Update frequency constraint to include 'one-time' option
ALTER TABLE public.goals 
DROP CONSTRAINT IF EXISTS goals_frequency_check;

ALTER TABLE public.goals 
ADD CONSTRAINT goals_frequency_check 
CHECK (frequency IN ('one-time', 'daily', 'weekly', 'monthly'));