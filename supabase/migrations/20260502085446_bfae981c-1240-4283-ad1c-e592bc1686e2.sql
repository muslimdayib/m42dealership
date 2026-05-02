
-- 1. Add branch_id to profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS branch_id uuid REFERENCES public.branches(id);

-- 2. Helper function: returns the branch_id of the current user
CREATE OR REPLACE FUNCTION public.user_branch_id()
RETURNS uuid
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT branch_id FROM public.profiles WHERE id = auth.uid()
$$;

-- 3. Helper function: branch_id of a car
CREATE OR REPLACE FUNCTION public.car_branch_id(_car_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT branch_id FROM public.cars WHERE id = _car_id
$$;

-- 4. Update handle_new_user: do NOT auto-grant staff role
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  is_first BOOLEAN;
BEGIN
  INSERT INTO public.profiles (id, full_name, email, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(NEW.email,'@',1)),
    NEW.email,
    NEW.raw_user_meta_data->>'avatar_url'
  );

  -- Bootstrap: first ever user becomes admin. Subsequent users get NO role
  -- and must be granted access by an admin.
  SELECT NOT EXISTS (SELECT 1 FROM public.user_roles) INTO is_first;
  IF is_first THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin');
  END IF;
  RETURN NEW;
END;
$$;

-- ============= CARS =============
DROP POLICY IF EXISTS cars_select_auth ON public.cars;
DROP POLICY IF EXISTS cars_update_auth ON public.cars;

CREATE POLICY cars_select_branch ON public.cars
  FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'admin') OR branch_id = public.user_branch_id());

CREATE POLICY cars_update_admin_or_creator ON public.cars
  FOR UPDATE TO authenticated
  USING (has_role(auth.uid(), 'admin') OR created_by = auth.uid());

-- ============= CUSTOMERS =============
DROP POLICY IF EXISTS customers_select_auth ON public.customers;
DROP POLICY IF EXISTS customers_update_auth ON public.customers;

CREATE POLICY customers_select_branch ON public.customers
  FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'admin') OR branch_id = public.user_branch_id());

CREATE POLICY customers_update_admin_or_creator ON public.customers
  FOR UPDATE TO authenticated
  USING (has_role(auth.uid(), 'admin') OR created_by = auth.uid());

-- ============= SALES =============
DROP POLICY IF EXISTS sales_select_auth ON public.sales;

CREATE POLICY sales_select_branch ON public.sales
  FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'admin') OR branch_id = public.user_branch_id());

-- ============= CAR_EXPENSES =============
DROP POLICY IF EXISTS car_expenses_select_auth ON public.car_expenses;
DROP POLICY IF EXISTS car_expenses_update_auth ON public.car_expenses;
DROP POLICY IF EXISTS car_expenses_delete_auth ON public.car_expenses;

CREATE POLICY car_expenses_select_branch ON public.car_expenses
  FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'admin') OR public.car_branch_id(car_id) = public.user_branch_id());

CREATE POLICY car_expenses_update_admin_or_creator ON public.car_expenses
  FOR UPDATE TO authenticated
  USING (has_role(auth.uid(), 'admin') OR created_by = auth.uid());

CREATE POLICY car_expenses_delete_admin_or_creator ON public.car_expenses
  FOR DELETE TO authenticated
  USING (has_role(auth.uid(), 'admin') OR created_by = auth.uid());

-- ============= REPAIRS =============
DROP POLICY IF EXISTS repairs_select_auth ON public.repairs;
DROP POLICY IF EXISTS repairs_update_auth ON public.repairs;

CREATE POLICY repairs_select_branch ON public.repairs
  FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'admin') OR public.car_branch_id(car_id) = public.user_branch_id());

CREATE POLICY repairs_update_admin_or_creator ON public.repairs
  FOR UPDATE TO authenticated
  USING (has_role(auth.uid(), 'admin') OR created_by = auth.uid());

-- ============= CAR_IMAGES =============
-- Note: bucket itself stays public (customer-facing listings). We tighten
-- the metadata table reads + writes.
DROP POLICY IF EXISTS car_images_select_auth ON public.car_images;
DROP POLICY IF EXISTS car_images_update_auth ON public.car_images;
DROP POLICY IF EXISTS car_images_delete_auth ON public.car_images;

CREATE POLICY car_images_select_branch ON public.car_images
  FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'admin') OR public.car_branch_id(car_id) = public.user_branch_id());

-- Allow public SELECT on car_images metadata so listings can render image URLs
CREATE POLICY car_images_select_public ON public.car_images
  FOR SELECT TO anon
  USING (true);

CREATE POLICY car_images_update_admin ON public.car_images
  FOR UPDATE TO authenticated
  USING (has_role(auth.uid(), 'admin'));

CREATE POLICY car_images_delete_admin ON public.car_images
  FOR DELETE TO authenticated
  USING (has_role(auth.uid(), 'admin'));
