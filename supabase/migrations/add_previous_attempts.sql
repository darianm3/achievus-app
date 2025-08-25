-- Add previous_attempts column to existing goals table
ALTER TABLE public.goals 
ADD COLUMN IF NOT EXISTS previous_attempts TEXT;