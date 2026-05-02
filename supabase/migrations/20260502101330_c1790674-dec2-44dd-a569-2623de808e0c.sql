-- Documents table for storing dealership files (titles, invoices, contracts, IDs)
CREATE TABLE public.documents (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  branch_id UUID,
  car_id UUID,
  customer_id UUID,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'other',
  storage_path TEXT NOT NULL,
  mime_type TEXT,
  size_bytes BIGINT,
  uploaded_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_documents_branch ON public.documents(branch_id);
CREATE INDEX idx_documents_car ON public.documents(car_id);
CREATE INDEX idx_documents_customer ON public.documents(customer_id);

ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;

-- Admins see all; others restricted to their branch
CREATE POLICY "documents_select_branch"
ON public.documents FOR SELECT TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role) OR branch_id = user_branch_id());

CREATE POLICY "documents_insert_auth"
ON public.documents FOR INSERT TO authenticated
WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "documents_update_admin_or_uploader"
ON public.documents FOR UPDATE TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role) OR uploaded_by = auth.uid());

CREATE POLICY "documents_delete_admin_or_uploader"
ON public.documents FOR DELETE TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role) OR uploaded_by = auth.uid());

-- Private storage bucket for documents
INSERT INTO storage.buckets (id, name, public)
VALUES ('documents', 'documents', false)
ON CONFLICT (id) DO NOTHING;

-- Storage policies: only admin/manager can read/write documents bucket
CREATE POLICY "documents_storage_select_staff"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'documents'
  AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role))
);

CREATE POLICY "documents_storage_insert_staff"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'documents'
  AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role))
);

CREATE POLICY "documents_storage_delete_staff"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'documents'
  AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role))
);
