-- 1) Revoke EXECUTE on SECURITY DEFINER functions from anon and authenticated.
--    Trigger functions don't need EXECUTE granted to API roles — they run as owner via triggers.
--    Helper functions used in RLS policies still need to be callable by authenticated users.

DO $$
DECLARE
  fn text;
  trigger_only_fns text[] := ARRAY[
    'handle_new_user()',
    'mark_car_sold()',
    'set_invoice_code()',
    'set_car_code()',
    'set_salary_code()',
    'set_auction_source_code()',
    'sync_salary_to_expense()',
    'set_customer_code()',
    'set_sale_code()',
    'revert_car_on_sale_delete()',
    'set_receipt_code()',
    'set_business_expense_code()',
    'set_repair_code()',
    'set_document_code()',
    'create_receipt_for_sale()',
    'set_auction_purchase_code()',
    'handle_sale_cancellation()',
    'set_installment_plan_code()',
    'set_employee_code()',
    'set_updated_at()'
  ];
BEGIN
  FOREACH fn IN ARRAY trigger_only_fns LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon, authenticated', fn);
  END LOOP;
END$$;

-- Helper functions used inside RLS: keep authenticated EXECUTE, revoke from anon/public.
REVOKE ALL ON FUNCTION public.has_role(uuid, app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, app_role) TO authenticated;

REVOKE ALL ON FUNCTION public.user_branch_id() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.user_branch_id() TO authenticated;

REVOKE ALL ON FUNCTION public.car_branch_id(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.car_branch_id(uuid) TO authenticated;

-- 2) Tighten the always-true public INSERT policy on appointments.
--    Public visitors can still request appointments, but must provide a name + phone,
--    and cannot pre-set staff-only fields.
DROP POLICY IF EXISTS appointments_insert_public ON public.appointments;

CREATE POLICY appointments_insert_public
ON public.appointments
FOR INSERT
TO anon, authenticated
WITH CHECK (
  status = 'pending'
  AND length(btrim(customer_name)) BETWEEN 2 AND 120
  AND length(btrim(customer_phone)) BETWEEN 5 AND 30
  AND (customer_email IS NULL OR length(customer_email) <= 160)
  AND (message IS NULL OR length(message) <= 2000)
);
