
-- ============================================================
-- 1) Expand repairs table
-- ============================================================
CREATE SEQUENCE IF NOT EXISTS public.repair_code_seq START 1;

ALTER TABLE public.repairs
  ADD COLUMN IF NOT EXISTS code text,
  ADD COLUMN IF NOT EXISTS category text,
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS mechanic_name text,
  ADD COLUMN IF NOT EXISTS notes text,
  ADD COLUMN IF NOT EXISTS images jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

CREATE OR REPLACE FUNCTION public.set_repair_code()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.code IS NULL OR NEW.code = '' THEN
    NEW.code := 'REP-' || lpad(nextval('public.repair_code_seq')::text, 4, '0');
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_set_repair_code ON public.repairs;
CREATE TRIGGER trg_set_repair_code
BEFORE INSERT ON public.repairs
FOR EACH ROW EXECUTE FUNCTION public.set_repair_code();

DROP TRIGGER IF EXISTS trg_repairs_updated_at ON public.repairs;
CREATE TRIGGER trg_repairs_updated_at
BEFORE UPDATE ON public.repairs
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Backfill codes
UPDATE public.repairs
SET code = 'REP-' || lpad(nextval('public.repair_code_seq')::text, 4, '0')
WHERE code IS NULL OR code = '';

-- ============================================================
-- 2) Business expenses (separate from per-car expenses)
-- ============================================================
CREATE SEQUENCE IF NOT EXISTS public.business_expense_code_seq START 1;

CREATE TABLE IF NOT EXISTS public.business_expense_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  group_name text NOT NULL DEFAULT 'Other',
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.business_expense_categories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS bec_select_auth ON public.business_expense_categories;
CREATE POLICY bec_select_auth ON public.business_expense_categories
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS bec_insert_auth ON public.business_expense_categories;
CREATE POLICY bec_insert_auth ON public.business_expense_categories
  FOR INSERT TO authenticated WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS bec_update_admin ON public.business_expense_categories;
CREATE POLICY bec_update_admin ON public.business_expense_categories
  FOR UPDATE TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS bec_delete_admin ON public.business_expense_categories;
CREATE POLICY bec_delete_admin ON public.business_expense_categories
  FOR DELETE TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));

INSERT INTO public.business_expense_categories (name, group_name, is_default) VALUES
  ('Rent', 'Fixed', true),
  ('Staff Salaries', 'Fixed', true),
  ('Insurance', 'Fixed', true),
  ('Internet & Phone', 'Fixed', true),
  ('Software Subscriptions', 'Fixed', true),
  ('Utilities', 'Operational', true),
  ('Office Supplies', 'Operational', true),
  ('Fuel', 'Operational', true),
  ('Maintenance & Cleaning', 'Operational', true),
  ('Security', 'Operational', true),
  ('Social Media Ads', 'Marketing', true),
  ('Website Costs', 'Marketing', true),
  ('Photography/Videography', 'Marketing', true),
  ('Printed Materials', 'Marketing', true),
  ('Business License Fees', 'Legal', true),
  ('Council Tax', 'Legal', true),
  ('Import/Export Fees', 'Legal', true),
  ('Accountant Fees', 'Legal', true),
  ('Legal Fees', 'Legal', true),
  ('Shipping Costs', 'Transport', true),
  ('Delivery Fees', 'Transport', true),
  ('Parking Fees', 'Transport', true),
  ('Miscellaneous', 'Other', true)
ON CONFLICT (name) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.business_expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text,
  branch_id uuid,
  category_id uuid REFERENCES public.business_expense_categories(id) ON DELETE SET NULL,
  sub_category text,
  amount numeric NOT NULL DEFAULT 0,
  expense_date date NOT NULL DEFAULT CURRENT_DATE,
  description text,
  payment_method text NOT NULL DEFAULT 'cash',
  receipt_url text,
  receipt_path text,
  is_recurring boolean NOT NULL DEFAULT false,
  recurring_frequency text,
  next_due_date date,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.business_expenses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS be_select_branch ON public.business_expenses;
CREATE POLICY be_select_branch ON public.business_expenses
  FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR branch_id = user_branch_id());

DROP POLICY IF EXISTS be_insert_auth ON public.business_expenses;
CREATE POLICY be_insert_auth ON public.business_expenses
  FOR INSERT TO authenticated WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS be_update ON public.business_expenses;
CREATE POLICY be_update ON public.business_expenses
  FOR UPDATE TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR created_by = auth.uid());

DROP POLICY IF EXISTS be_delete ON public.business_expenses;
CREATE POLICY be_delete ON public.business_expenses
  FOR DELETE TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role));

CREATE OR REPLACE FUNCTION public.set_business_expense_code()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.code IS NULL OR NEW.code = '' THEN
    NEW.code := 'EXP-' || lpad(nextval('public.business_expense_code_seq')::text, 4, '0');
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_set_business_expense_code ON public.business_expenses;
CREATE TRIGGER trg_set_business_expense_code
BEFORE INSERT ON public.business_expenses
FOR EACH ROW EXECUTE FUNCTION public.set_business_expense_code();

DROP TRIGGER IF EXISTS trg_business_expenses_updated_at ON public.business_expenses;
CREATE TRIGGER trg_business_expenses_updated_at
BEFORE UPDATE ON public.business_expenses
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================
-- 3) Storage bucket for business expense receipts (reuse documents)
-- ============================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('expense-receipts', 'expense-receipts', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "expense_receipts_select_auth" ON storage.objects;
CREATE POLICY "expense_receipts_select_auth" ON storage.objects
  FOR SELECT TO authenticated USING (bucket_id = 'expense-receipts');

DROP POLICY IF EXISTS "expense_receipts_insert_auth" ON storage.objects;
CREATE POLICY "expense_receipts_insert_auth" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (bucket_id = 'expense-receipts');

DROP POLICY IF EXISTS "expense_receipts_delete_auth" ON storage.objects;
CREATE POLICY "expense_receipts_delete_auth" ON storage.objects
  FOR DELETE TO authenticated USING (bucket_id = 'expense-receipts');
