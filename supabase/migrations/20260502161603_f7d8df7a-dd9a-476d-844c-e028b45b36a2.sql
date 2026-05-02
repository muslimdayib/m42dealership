-- =========================================================
-- INSTALLMENT PLANS
-- =========================================================
CREATE SEQUENCE IF NOT EXISTS public.installment_plan_code_seq;

CREATE TABLE public.installment_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE,
  sale_id uuid NOT NULL UNIQUE,
  customer_id uuid,
  car_id uuid NOT NULL,
  branch_id uuid NOT NULL,
  total_price numeric NOT NULL DEFAULT 0,
  down_payment numeric NOT NULL DEFAULT 0,
  financed_amount numeric NOT NULL DEFAULT 0,
  num_installments integer NOT NULL DEFAULT 1,
  frequency text NOT NULL DEFAULT 'monthly', -- weekly|biweekly|monthly
  first_due_date date NOT NULL,
  status text NOT NULL DEFAULT 'active', -- active|completed|overdue|defaulted
  notes text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.set_installment_plan_code()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.code IS NULL OR NEW.code = '' THEN
    NEW.code := 'INST-' || lpad(nextval('public.installment_plan_code_seq')::text, 4, '0');
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER trg_set_installment_plan_code
BEFORE INSERT ON public.installment_plans
FOR EACH ROW EXECUTE FUNCTION public.set_installment_plan_code();

CREATE TRIGGER trg_installment_plans_updated_at
BEFORE UPDATE ON public.installment_plans
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.installment_plans ENABLE ROW LEVEL SECURITY;

CREATE POLICY ip_select_branch ON public.installment_plans FOR SELECT TO authenticated
USING (has_role(auth.uid(),'admin'::app_role) OR branch_id = user_branch_id());

CREATE POLICY ip_insert_auth ON public.installment_plans FOR INSERT TO authenticated
WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY ip_update ON public.installment_plans FOR UPDATE TO authenticated
USING (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'manager'::app_role) OR created_by = auth.uid());

CREATE POLICY ip_delete_admin ON public.installment_plans FOR DELETE TO authenticated
USING (has_role(auth.uid(),'admin'::app_role));

-- =========================================================
-- INSTALLMENT PAYMENTS (schedule)
-- =========================================================
CREATE TABLE public.installment_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id uuid NOT NULL,
  payment_number integer NOT NULL,
  due_date date NOT NULL,
  amount_due numeric NOT NULL DEFAULT 0,
  amount_paid numeric NOT NULL DEFAULT 0,
  paid_date date,
  payment_method text,
  notes text,
  proof_url text,
  proof_path text,
  status text NOT NULL DEFAULT 'pending', -- pending|paid|partial|late
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (plan_id, payment_number)
);

CREATE TRIGGER trg_installment_payments_updated_at
BEFORE UPDATE ON public.installment_payments
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.installment_payments ENABLE ROW LEVEL SECURITY;

CREATE POLICY ipay_select ON public.installment_payments FOR SELECT TO authenticated
USING (
  EXISTS (SELECT 1 FROM public.installment_plans p WHERE p.id = plan_id
          AND (has_role(auth.uid(),'admin'::app_role) OR p.branch_id = user_branch_id()))
);

CREATE POLICY ipay_insert ON public.installment_payments FOR INSERT TO authenticated
WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY ipay_update ON public.installment_payments FOR UPDATE TO authenticated
USING (
  has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'manager'::app_role)
  OR EXISTS (SELECT 1 FROM public.installment_plans p WHERE p.id = plan_id AND p.created_by = auth.uid())
);

CREATE POLICY ipay_delete_admin ON public.installment_payments FOR DELETE TO authenticated
USING (has_role(auth.uid(),'admin'::app_role));

CREATE INDEX idx_installment_payments_plan ON public.installment_payments(plan_id);
CREATE INDEX idx_installment_payments_due ON public.installment_payments(due_date);

-- =========================================================
-- INVOICES (universal)
-- =========================================================
CREATE SEQUENCE IF NOT EXISTS public.invoice_sale_seq;
CREATE SEQUENCE IF NOT EXISTS public.invoice_installment_seq;
CREATE SEQUENCE IF NOT EXISTS public.invoice_repair_seq;
CREATE SEQUENCE IF NOT EXISTS public.invoice_service_seq;
CREATE SEQUENCE IF NOT EXISTS public.invoice_proforma_seq;

CREATE TABLE public.invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE,
  type text NOT NULL, -- sale|installment|repair|service|proforma
  branch_id uuid,
  sale_id uuid,
  repair_id uuid,
  installment_plan_id uuid,
  installment_payment_id uuid,
  customer_id uuid,
  car_id uuid,
  amount numeric NOT NULL DEFAULT 0,
  amount_paid numeric NOT NULL DEFAULT 0,
  balance numeric NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'USD',
  status text NOT NULL DEFAULT 'unpaid', -- paid|partial|unpaid
  issued_at timestamptz NOT NULL DEFAULT now(),
  due_date date,
  snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  notes text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.set_invoice_code()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.code IS NULL OR NEW.code = '' THEN
    NEW.code := CASE NEW.type
      WHEN 'sale'        THEN 'INV-'      || lpad(nextval('public.invoice_sale_seq')::text, 4, '0')
      WHEN 'installment' THEN 'INST-INV-' || lpad(nextval('public.invoice_installment_seq')::text, 4, '0')
      WHEN 'repair'      THEN 'REP-INV-'  || lpad(nextval('public.invoice_repair_seq')::text, 4, '0')
      WHEN 'service'     THEN 'SRV-INV-'  || lpad(nextval('public.invoice_service_seq')::text, 4, '0')
      WHEN 'proforma'    THEN 'PRO-INV-'  || lpad(nextval('public.invoice_proforma_seq')::text, 4, '0')
      ELSE 'INV-' || lpad(nextval('public.invoice_sale_seq')::text, 4, '0')
    END;
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER trg_set_invoice_code
BEFORE INSERT ON public.invoices
FOR EACH ROW EXECUTE FUNCTION public.set_invoice_code();

CREATE TRIGGER trg_invoices_updated_at
BEFORE UPDATE ON public.invoices
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;

CREATE POLICY inv_select_branch ON public.invoices FOR SELECT TO authenticated
USING (has_role(auth.uid(),'admin'::app_role) OR branch_id = user_branch_id() OR branch_id IS NULL);

CREATE POLICY inv_insert_auth ON public.invoices FOR INSERT TO authenticated
WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY inv_update ON public.invoices FOR UPDATE TO authenticated
USING (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'manager'::app_role) OR created_by = auth.uid());

CREATE POLICY inv_delete_admin ON public.invoices FOR DELETE TO authenticated
USING (has_role(auth.uid(),'admin'::app_role));

CREATE INDEX idx_invoices_type ON public.invoices(type);
CREATE INDEX idx_invoices_customer ON public.invoices(customer_id);
CREATE INDEX idx_invoices_sale ON public.invoices(sale_id);

-- =========================================================
-- STORAGE: installment payment proofs
-- =========================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('installment-proofs', 'installment-proofs', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "installment_proofs_select_auth" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'installment-proofs');

CREATE POLICY "installment_proofs_insert_auth" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'installment-proofs');

CREATE POLICY "installment_proofs_update_auth" ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'installment-proofs');

CREATE POLICY "installment_proofs_delete_auth" ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'installment-proofs');