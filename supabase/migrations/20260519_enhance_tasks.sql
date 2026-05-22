-- Add started_at and completed_at timestamps to tasks table
ALTER TABLE public.tasks 
ADD COLUMN IF NOT EXISTS started_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ;
