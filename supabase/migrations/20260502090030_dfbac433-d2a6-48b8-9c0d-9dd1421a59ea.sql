
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'manager';
ALTER TABLE public.cars ADD COLUMN IF NOT EXISTS internal_notes text;
