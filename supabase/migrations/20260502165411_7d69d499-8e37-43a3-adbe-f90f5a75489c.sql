
REVOKE SELECT ON public.cars FROM anon;
GRANT SELECT
  (id, code, branch_id, status, make, model, year, color, mileage, vin,
   engine_type, transmission, selling_price, condition, title_type,
   arrival_date, shipping_details, created_at, updated_at)
  ON public.cars TO anon;

DROP POLICY IF EXISTS bs_select_anon ON public.business_settings;

DROP POLICY IF EXISTS att_select ON public.attendance;
CREATE POLICY att_select ON public.attendance FOR SELECT TO authenticated USING (
  has_role(auth.uid(),'admin') OR has_role(auth.uid(),'manager')
  OR EXISTS (SELECT 1 FROM public.employees e WHERE e.id = attendance.employee_id AND e.user_id = auth.uid())
);

DROP POLICY IF EXISTS lv_select ON public.leave_requests;
CREATE POLICY lv_select ON public.leave_requests FOR SELECT TO authenticated USING (
  has_role(auth.uid(),'admin') OR has_role(auth.uid(),'manager')
  OR EXISTS (SELECT 1 FROM public.employees e WHERE e.id = leave_requests.employee_id AND e.user_id = auth.uid())
);

DROP POLICY IF EXISTS expense_receipts_select_auth ON storage.objects;
DROP POLICY IF EXISTS expense_receipts_insert_auth ON storage.objects;
DROP POLICY IF EXISTS expense_receipts_delete_auth ON storage.objects;

CREATE POLICY expense_receipts_select ON storage.objects FOR SELECT TO authenticated USING (
  bucket_id = 'expense-receipts' AND (
    has_role(auth.uid(),'admin') OR has_role(auth.uid(),'manager')
    OR (storage.foldername(name))[1] = user_branch_id()::text
    OR ((storage.foldername(name))[1] = 'repairs' AND (storage.foldername(name))[2] = user_branch_id()::text)
  )
);
CREATE POLICY expense_receipts_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK (
  bucket_id = 'expense-receipts' AND (
    has_role(auth.uid(),'admin') OR has_role(auth.uid(),'manager')
    OR (storage.foldername(name))[1] = user_branch_id()::text
    OR ((storage.foldername(name))[1] = 'repairs' AND (storage.foldername(name))[2] = user_branch_id()::text)
  )
);
CREATE POLICY expense_receipts_delete ON storage.objects FOR DELETE TO authenticated USING (
  bucket_id = 'expense-receipts' AND (
    has_role(auth.uid(),'admin') OR has_role(auth.uid(),'manager')
    OR (storage.foldername(name))[1] = user_branch_id()::text
    OR ((storage.foldername(name))[1] = 'repairs' AND (storage.foldername(name))[2] = user_branch_id()::text)
  )
);

DROP POLICY IF EXISTS installment_proofs_select_auth ON storage.objects;
DROP POLICY IF EXISTS installment_proofs_insert_auth ON storage.objects;
DROP POLICY IF EXISTS installment_proofs_update_auth ON storage.objects;
DROP POLICY IF EXISTS installment_proofs_delete_auth ON storage.objects;

CREATE POLICY installment_proofs_select ON storage.objects FOR SELECT TO authenticated USING (
  bucket_id = 'installment-proofs' AND (
    has_role(auth.uid(),'admin') OR has_role(auth.uid(),'manager')
    OR EXISTS (
      SELECT 1 FROM public.installment_plans p
      WHERE p.id::text = (storage.foldername(name))[1]
        AND p.branch_id = user_branch_id()
    )
  )
);
CREATE POLICY installment_proofs_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK (
  bucket_id = 'installment-proofs' AND (
    has_role(auth.uid(),'admin') OR has_role(auth.uid(),'manager')
    OR EXISTS (
      SELECT 1 FROM public.installment_plans p
      WHERE p.id::text = (storage.foldername(name))[1]
        AND p.branch_id = user_branch_id()
    )
  )
);
CREATE POLICY installment_proofs_update ON storage.objects FOR UPDATE TO authenticated USING (
  bucket_id = 'installment-proofs' AND (
    has_role(auth.uid(),'admin') OR has_role(auth.uid(),'manager')
  )
);
CREATE POLICY installment_proofs_delete ON storage.objects FOR DELETE TO authenticated USING (
  bucket_id = 'installment-proofs' AND (
    has_role(auth.uid(),'admin') OR has_role(auth.uid(),'manager')
  )
);
