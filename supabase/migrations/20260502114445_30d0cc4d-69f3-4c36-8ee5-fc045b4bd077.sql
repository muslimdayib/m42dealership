-- Sales code (auto SALE-0001)
CREATE SEQUENCE IF NOT EXISTS public.sale_code_seq START 1;

ALTER TABLE public.sales ADD COLUMN IF NOT EXISTS code text;

CREATE OR REPLACE FUNCTION public.set_sale_code()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.code IS NULL OR NEW.code = '' THEN
    NEW.code := 'SALE-' || lpad(nextval('public.sale_code_seq')::text, 4, '0');
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_set_sale_code ON public.sales;
CREATE TRIGGER trg_set_sale_code BEFORE INSERT ON public.sales
FOR EACH ROW EXECUTE FUNCTION public.set_sale_code();

-- Backfill any existing sales without a code
UPDATE public.sales SET code = 'SALE-' || lpad(nextval('public.sale_code_seq')::text, 4, '0')
WHERE code IS NULL OR code = '';

CREATE UNIQUE INDEX IF NOT EXISTS sales_code_unique ON public.sales(code);

-- Mark car sold on sale insert
DROP TRIGGER IF EXISTS trg_mark_car_sold ON public.sales;
CREATE TRIGGER trg_mark_car_sold AFTER INSERT ON public.sales
FOR EACH ROW EXECUTE FUNCTION public.mark_car_sold();

-- On sale delete, return car to available
CREATE OR REPLACE FUNCTION public.revert_car_on_sale_delete()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.cars SET status = 'available' WHERE id = OLD.car_id;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_revert_car_on_sale_delete ON public.sales;
CREATE TRIGGER trg_revert_car_on_sale_delete AFTER DELETE ON public.sales
FOR EACH ROW EXECUTE FUNCTION public.revert_car_on_sale_delete();