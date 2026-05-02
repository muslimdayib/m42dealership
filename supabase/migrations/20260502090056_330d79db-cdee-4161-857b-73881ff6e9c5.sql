
-- Appointments table
CREATE TABLE IF NOT EXISTS public.appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  car_id uuid REFERENCES public.cars(id) ON DELETE SET NULL,
  branch_id uuid REFERENCES public.branches(id),
  customer_name text NOT NULL,
  customer_phone text NOT NULL,
  customer_email text,
  message text,
  preferred_date date,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;

CREATE POLICY appointments_insert_public ON public.appointments
  FOR INSERT TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY appointments_admin_manager_all ON public.appointments
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'manager'))
  WITH CHECK (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'manager'));

CREATE POLICY appointments_staff_select_branch ON public.appointments
  FOR SELECT TO authenticated
  USING (branch_id = public.user_branch_id());

CREATE TRIGGER appointments_set_updated_at
  BEFORE UPDATE ON public.appointments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Public read for available cars
CREATE POLICY cars_public_available_read ON public.cars
  FOR SELECT TO anon
  USING (status = 'available');

-- Public read for branches
CREATE POLICY branches_public_read ON public.branches
  FOR SELECT TO anon
  USING (true);

-- Manager write permissions
CREATE POLICY cars_manager_update ON public.cars
  FOR UPDATE TO authenticated
  USING (has_role(auth.uid(), 'manager'));

CREATE POLICY cars_manager_delete ON public.cars
  FOR DELETE TO authenticated
  USING (has_role(auth.uid(), 'manager'));

CREATE POLICY customers_manager_update ON public.customers
  FOR UPDATE TO authenticated
  USING (has_role(auth.uid(), 'manager'));

CREATE POLICY customers_manager_delete ON public.customers
  FOR DELETE TO authenticated
  USING (has_role(auth.uid(), 'manager'));

CREATE POLICY sales_manager_update ON public.sales
  FOR UPDATE TO authenticated
  USING (has_role(auth.uid(), 'manager'));

CREATE POLICY sales_manager_delete ON public.sales
  FOR DELETE TO authenticated
  USING (has_role(auth.uid(), 'manager'));
