-- Add motivation column to existing goals table
ALTER TABLE public.goals 
ADD COLUMN IF NOT EXISTS motivation TEXT;

-- For existing goals, set a default motivation (optional)
UPDATE public.goals 
SET motivation = 'To improve my life and reach my potential'
WHERE motivation IS NULL;

-- Make it required for future goals
ALTER TABLE public.goals 
ALTER COLUMN motivation SET NOT NULL;