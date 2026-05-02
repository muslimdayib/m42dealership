-- Customer code auto-generation, national ID, soft delete
CREATE SEQUENCE IF NOT EXISTS public.customer_code_seq;

ALTER TABLE public.customers
  ADD COLUMN IF NOT EXISTS code text UNIQUE,
  ADD COLUMN IF NOT EXISTS national_id text,
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

CREATE OR REPLACE FUNCTION public.set_customer_code()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.code IS NULL OR NEW.code = '' THEN
    NEW.code := 'CUST-' || lpad(nextval('public.customer_code_seq')::text, 4, '0');
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_set_customer_code ON public.customers;
CREATE TRIGGER trg_set_customer_code
BEFORE INSERT ON public.customers
FOR EACH ROW EXECUTE FUNCTION public.set_customer_code();

-- Backfill existing customers
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT id FROM public.customers WHERE code IS NULL OR code = '' ORDER BY created_at LOOP
    UPDATE public.customers
       SET code = 'CUST-' || lpad(nextval('public.customer_code_seq')::text, 4, '0')
     WHERE id = r.id;
  END LOOP;
END $$;