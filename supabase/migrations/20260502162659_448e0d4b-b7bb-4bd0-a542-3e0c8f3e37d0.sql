
ALTER TABLE public.sales
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS cancellation_reason text,
  ADD COLUMN IF NOT EXISTS cancelled_at timestamptz,
  ADD COLUMN IF NOT EXISTS cancelled_by uuid;

CREATE INDEX IF NOT EXISTS idx_sales_status ON public.sales(status);

CREATE OR REPLACE FUNCTION public.handle_sale_cancellation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status = 'cancelled' AND COALESCE(OLD.status,'active') <> 'cancelled' THEN
    -- Return car to available
    UPDATE public.cars SET status = 'available' WHERE id = NEW.car_id;
    -- Void invoices linked to this sale
    UPDATE public.invoices SET status = 'void' WHERE sale_id = NEW.id;
    -- Cancel installment plans linked to this sale
    UPDATE public.installment_plans SET status = 'cancelled' WHERE sale_id = NEW.id;
    IF NEW.cancelled_at IS NULL THEN
      NEW.cancelled_at := now();
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sales_cancel ON public.sales;
CREATE TRIGGER trg_sales_cancel
  BEFORE UPDATE ON public.sales
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_sale_cancellation();
