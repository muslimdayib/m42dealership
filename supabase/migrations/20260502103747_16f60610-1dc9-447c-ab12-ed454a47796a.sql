-- 1) Ensure has_role() is executable by authenticated/anon roles (fixes "permission denied for function has_role")
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, anon, service_role;
GRANT EXECUTE ON FUNCTION public.user_branch_id() TO authenticated, anon, service_role;
GRANT EXECUTE ON FUNCTION public.car_branch_id(uuid) TO authenticated, anon, service_role;

-- 2) Auto-generated human-friendly car code: CAR-0001, CAR-0002, ...
CREATE SEQUENCE IF NOT EXISTS public.car_code_seq START 1;

ALTER TABLE public.cars ADD COLUMN IF NOT EXISTS code text;

CREATE OR REPLACE FUNCTION public.set_car_code()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.code IS NULL OR NEW.code = '' THEN
    NEW.code := 'CAR-' || lpad(nextval('public.car_code_seq')::text, 4, '0');
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_set_car_code ON public.cars;
CREATE TRIGGER trg_set_car_code
BEFORE INSERT ON public.cars
FOR EACH ROW
EXECUTE FUNCTION public.set_car_code();

-- Backfill any existing rows missing a code
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT id FROM public.cars WHERE code IS NULL OR code = '' ORDER BY created_at LOOP
    UPDATE public.cars
       SET code = 'CAR-' || lpad(nextval('public.car_code_seq')::text, 4, '0')
     WHERE id = r.id;
  END LOOP;
END $$;

ALTER TABLE public.cars ADD CONSTRAINT cars_code_unique UNIQUE (code);

-- 3) Updated_at trigger if missing
DROP TRIGGER IF EXISTS trg_cars_updated_at ON public.cars;
CREATE TRIGGER trg_cars_updated_at
BEFORE UPDATE ON public.cars
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();