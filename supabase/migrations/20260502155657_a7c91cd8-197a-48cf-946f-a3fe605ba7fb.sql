-- ============================================================
-- DOCUMENTS MODULE: extend with expiry, custom categories, etc.
-- ============================================================

-- Custom document categories (replaces the hard-coded enum-ish list)
CREATE TABLE IF NOT EXISTS public.document_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  is_default BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.document_categories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "doc_cat_select_auth" ON public.document_categories FOR SELECT TO authenticated USING (true);
CREATE POLICY "doc_cat_insert_auth" ON public.document_categories FOR INSERT TO authenticated WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "doc_cat_update_admin" ON public.document_categories FOR UPDATE TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "doc_cat_delete_admin" ON public.document_categories FOR DELETE TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));

-- Seed default categories
INSERT INTO public.document_categories (name, is_default) VALUES
  ('Government', true),
  ('Business License', true),
  ('Tax', true),
  ('Insurance', true),
  ('Contract', true),
  ('Banking', true),
  ('Import/Export', true),
  ('Property', true),
  ('Supplier', true),
  ('Employee', true),
  ('Legal', true),
  ('Car Title', true),
  ('Auction Invoice', true),
  ('Inspection', true),
  ('Other', true)
ON CONFLICT (name) DO NOTHING;

-- Auto code DOC-0001
CREATE SEQUENCE IF NOT EXISTS public.document_code_seq START 1;

ALTER TABLE public.documents
  ADD COLUMN IF NOT EXISTS code TEXT,
  ADD COLUMN IF NOT EXISTS description TEXT,
  ADD COLUMN IF NOT EXISTS issue_date DATE,
  ADD COLUMN IF NOT EXISTS expiry_date DATE,
  ADD COLUMN IF NOT EXISTS issuing_authority TEXT,
  ADD COLUMN IF NOT EXISTS tags TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS admin_only BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS category_id UUID REFERENCES public.document_categories(id);

CREATE OR REPLACE FUNCTION public.set_document_code()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  IF NEW.code IS NULL OR NEW.code = '' THEN
    NEW.code := 'DOC-' || lpad(nextval('public.document_code_seq')::text, 4, '0');
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_documents_code ON public.documents;
CREATE TRIGGER trg_documents_code BEFORE INSERT ON public.documents
FOR EACH ROW EXECUTE FUNCTION public.set_document_code();

-- Backfill codes for existing rows
UPDATE public.documents SET code = 'DOC-' || lpad(nextval('public.document_code_seq')::text, 4, '0')
WHERE code IS NULL OR code = '';

-- Restrict admin_only docs from non-admin/manager via RLS
DROP POLICY IF EXISTS "documents_select_branch" ON public.documents;
CREATE POLICY "documents_select_branch" ON public.documents FOR SELECT TO authenticated
USING (
  (has_role(auth.uid(), 'admin'::app_role) OR branch_id = user_branch_id())
  AND (NOT admin_only OR has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role))
);

-- ============================================================
-- BUDGETS MODULE
-- ============================================================
CREATE TABLE IF NOT EXISTS public.budgets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id UUID,
  category_id UUID REFERENCES public.business_expense_categories(id) ON DELETE CASCADE,
  period TEXT NOT NULL CHECK (period IN ('monthly','yearly')),
  period_start DATE NOT NULL,           -- first day of month or year
  amount NUMERIC NOT NULL DEFAULT 0,
  notes TEXT,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (branch_id, category_id, period, period_start)
);

ALTER TABLE public.budgets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "budgets_select_branch" ON public.budgets FOR SELECT TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role) OR branch_id = user_branch_id() OR branch_id IS NULL);

CREATE POLICY "budgets_insert_admin_mgr" ON public.budgets FOR INSERT TO authenticated
WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role));

CREATE POLICY "budgets_update_admin_mgr" ON public.budgets FOR UPDATE TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role));

CREATE POLICY "budgets_delete_admin" ON public.budgets FOR DELETE TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER trg_budgets_updated_at BEFORE UPDATE ON public.budgets
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();