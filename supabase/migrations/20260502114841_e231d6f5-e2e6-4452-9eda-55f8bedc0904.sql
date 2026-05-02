-- ==========================================
-- BUSINESS SETTINGS
-- ==========================================
CREATE TABLE IF NOT EXISTS public.business_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid UNIQUE,
  business_name text NOT NULL DEFAULT 'Taaj Motors',
  logo_url text,
  address text,
  phone text,
  email text,
  footer_message text DEFAULT 'Thank you for your business!',
  terms text DEFAULT 'All sales are final. No refunds after vehicle handover.',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.business_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS bs_select_auth ON public.business_settings;
CREATE POLICY bs_select_auth ON public.business_settings
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS bs_select_anon ON public.business_settings;
CREATE POLICY bs_select_anon ON public.business_settings
  FOR SELECT TO anon USING (true);

DROP POLICY IF EXISTS bs_insert_admin ON public.business_settings;
CREATE POLICY bs_insert_admin ON public.business_settings
  FOR INSERT TO authenticated
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role));

DROP POLICY IF EXISTS bs_update_admin ON public.business_settings;
CREATE POLICY bs_update_admin ON public.business_settings
  FOR UPDATE TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role));

DROP TRIGGER IF EXISTS trg_bs_updated_at ON public.business_settings;
CREATE TRIGGER trg_bs_updated_at BEFORE UPDATE ON public.business_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Seed a default global row (no branch) so new installs have something to show
INSERT INTO public.business_settings (branch_id, business_name)
SELECT NULL, 'Taaj Motors'
WHERE NOT EXISTS (SELECT 1 FROM public.business_settings WHERE branch_id IS NULL);

-- ==========================================
-- RECEIPTS
-- ==========================================
CREATE SEQUENCE IF NOT EXISTS public.receipt_code_seq START 1;

CREATE TABLE IF NOT EXISTS public.receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE,
  sale_id uuid NOT NULL REFERENCES public.sales(id) ON DELETE CASCADE,
  branch_id uuid,
  -- Snapshot data (kept even if sale is edited later)
  snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  amount_paid numeric NOT NULL DEFAULT 0,
  balance_remaining numeric NOT NULL DEFAULT 0,
  issued_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS receipts_sale_id_idx ON public.receipts(sale_id);

ALTER TABLE public.receipts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS receipts_select_branch ON public.receipts;
CREATE POLICY receipts_select_branch ON public.receipts
  FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR branch_id = user_branch_id());

DROP POLICY IF EXISTS receipts_insert_auth ON public.receipts;
CREATE POLICY receipts_insert_auth ON public.receipts
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() IS NOT NULL);

-- Auto-generate code REC-0001
CREATE OR REPLACE FUNCTION public.set_receipt_code()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.code IS NULL OR NEW.code = '' THEN
    NEW.code := 'REC-' || lpad(nextval('public.receipt_code_seq')::text, 4, '0');
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_set_receipt_code ON public.receipts;
CREATE TRIGGER trg_set_receipt_code BEFORE INSERT ON public.receipts
  FOR EACH ROW EXECUTE FUNCTION public.set_receipt_code();

-- Auto-create a receipt whenever a sale is inserted
CREATE OR REPLACE FUNCTION public.create_receipt_for_sale()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_car jsonb;
  v_customer jsonb;
  v_amount numeric;
BEGIN
  SELECT to_jsonb(c) INTO v_car FROM public.cars c WHERE c.id = NEW.car_id;
  SELECT to_jsonb(cu) INTO v_customer FROM public.customers cu WHERE cu.id = NEW.customer_id;
  v_amount := COALESCE(NEW.final_price, NEW.selling_price - COALESCE(NEW.discount,0), 0);

  INSERT INTO public.receipts (sale_id, branch_id, snapshot, amount_paid, balance_remaining)
  VALUES (
    NEW.id,
    NEW.branch_id,
    jsonb_build_object(
      'sale_code', NEW.code,
      'sale_date', NEW.sale_date,
      'selling_price', NEW.selling_price,
      'discount', NEW.discount,
      'final_price', v_amount,
      'payment_method', NEW.payment_method,
      'notes', NEW.notes,
      'car', v_car,
      'customer', v_customer
    ),
    CASE WHEN NEW.payment_method = 'installment' THEN 0 ELSE v_amount END,
    CASE WHEN NEW.payment_method = 'installment' THEN v_amount ELSE 0 END
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_create_receipt_for_sale ON public.sales;
CREATE TRIGGER trg_create_receipt_for_sale AFTER INSERT ON public.sales
  FOR EACH ROW EXECUTE FUNCTION public.create_receipt_for_sale();

-- Backfill receipts for any existing sales that have none
INSERT INTO public.receipts (sale_id, branch_id, snapshot, amount_paid, balance_remaining)
SELECT
  s.id,
  s.branch_id,
  jsonb_build_object(
    'sale_code', s.code,
    'sale_date', s.sale_date,
    'selling_price', s.selling_price,
    'discount', s.discount,
    'final_price', COALESCE(s.final_price, s.selling_price - COALESCE(s.discount,0), 0),
    'payment_method', s.payment_method,
    'notes', s.notes,
    'car', (SELECT to_jsonb(c) FROM public.cars c WHERE c.id = s.car_id),
    'customer', (SELECT to_jsonb(cu) FROM public.customers cu WHERE cu.id = s.customer_id)
  ),
  CASE WHEN s.payment_method = 'installment' THEN 0 ELSE COALESCE(s.final_price, s.selling_price - COALESCE(s.discount,0), 0) END,
  CASE WHEN s.payment_method = 'installment' THEN COALESCE(s.final_price, s.selling_price - COALESCE(s.discount,0), 0) ELSE 0 END
FROM public.sales s
WHERE NOT EXISTS (SELECT 1 FROM public.receipts r WHERE r.sale_id = s.id);

-- ==========================================
-- LOGOS BUCKET
-- ==========================================
INSERT INTO storage.buckets (id, name, public) VALUES ('logos', 'logos', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "logos_public_read" ON storage.objects;
CREATE POLICY "logos_public_read" ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = 'logos');

DROP POLICY IF EXISTS "logos_auth_write" ON storage.objects;
CREATE POLICY "logos_auth_write" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'logos');

DROP POLICY IF EXISTS "logos_auth_update" ON storage.objects;
CREATE POLICY "logos_auth_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'logos');

DROP POLICY IF EXISTS "logos_auth_delete" ON storage.objects;
CREATE POLICY "logos_auth_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'logos');