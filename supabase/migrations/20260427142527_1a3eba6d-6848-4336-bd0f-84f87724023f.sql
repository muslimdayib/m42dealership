
-- =========================
-- ENUMS
-- =========================
CREATE TYPE public.app_role AS ENUM ('admin', 'staff');
CREATE TYPE public.car_condition AS ENUM ('new', 'used', 'damaged');
CREATE TYPE public.title_type AS ENUM ('clean', 'salvage', 'rebuilt', 'other');
CREATE TYPE public.car_status AS ENUM ('available', 'reserved', 'sold');
CREATE TYPE public.payment_method AS ENUM ('cash', 'transfer', 'installment');

-- =========================
-- BRANCHES
-- =========================
CREATE TABLE public.branches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  country TEXT NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.branches (name, country, currency) VALUES
  ('USA HQ', 'USA', 'USD'),
  ('Somalia Branch', 'Somalia', 'USD'),
  ('Zambia Branch', 'Zambia', 'USD');

-- =========================
-- PROFILES
-- =========================
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  email TEXT,
  avatar_url TEXT,
  default_branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =========================
-- USER ROLES (separate table for security)
-- =========================
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;

-- Auto-create profile + default staff role on signup; first user becomes admin
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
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

  SELECT NOT EXISTS (SELECT 1 FROM public.user_roles) INTO is_first;
  IF is_first THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin');
  ELSE
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'staff');
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- updated_at helper
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$;

CREATE TRIGGER profiles_updated_at BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- =========================
-- CARS
-- =========================
CREATE TABLE public.cars (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE RESTRICT,
  make TEXT NOT NULL,
  model TEXT NOT NULL,
  year INTEGER NOT NULL,
  vin TEXT UNIQUE,
  color TEXT,
  mileage INTEGER,
  engine_type TEXT,
  transmission TEXT,
  purchase_price NUMERIC(12,2) NOT NULL DEFAULT 0,
  selling_price NUMERIC(12,2),
  minimum_price NUMERIC(12,2),
  condition public.car_condition NOT NULL DEFAULT 'used',
  title_type public.title_type NOT NULL DEFAULT 'clean',
  auction_source TEXT,
  shipping_details TEXT,
  arrival_date DATE,
  status public.car_status NOT NULL DEFAULT 'available',
  notes TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX cars_branch_idx ON public.cars(branch_id);
CREATE INDEX cars_status_idx ON public.cars(status);
CREATE TRIGGER cars_updated_at BEFORE UPDATE ON public.cars
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- =========================
-- CAR IMAGES
-- =========================
CREATE TABLE public.car_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  car_id UUID NOT NULL REFERENCES public.cars(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  storage_path TEXT,
  is_primary BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX car_images_car_idx ON public.car_images(car_id);

-- =========================
-- CUSTOMERS
-- =========================
CREATE TABLE public.customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  phone TEXT,
  email TEXT,
  address TEXT,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TRIGGER customers_updated_at BEFORE UPDATE ON public.customers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- =========================
-- SALES
-- =========================
CREATE TABLE public.sales (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  car_id UUID NOT NULL REFERENCES public.cars(id) ON DELETE RESTRICT,
  customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE RESTRICT,
  selling_price NUMERIC(12,2) NOT NULL,
  discount NUMERIC(12,2) NOT NULL DEFAULT 0,
  final_price NUMERIC(12,2) GENERATED ALWAYS AS (selling_price - discount) STORED,
  payment_method public.payment_method NOT NULL DEFAULT 'cash',
  sale_date DATE NOT NULL DEFAULT CURRENT_DATE,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX sales_car_idx ON public.sales(car_id);
CREATE INDEX sales_branch_idx ON public.sales(branch_id);
CREATE INDEX sales_date_idx ON public.sales(sale_date);

-- Mark car as sold when a sale is recorded
CREATE OR REPLACE FUNCTION public.mark_car_sold()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.cars SET status = 'sold' WHERE id = NEW.car_id;
  RETURN NEW;
END;
$$;
CREATE TRIGGER sales_mark_car_sold AFTER INSERT ON public.sales
  FOR EACH ROW EXECUTE FUNCTION public.mark_car_sold();

-- =========================
-- EXPENSE CATEGORIES
-- =========================
CREATE TABLE public.expense_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  is_default BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.expense_categories (name, is_default) VALUES
  ('Auction Fees', true),
  ('Transport / Shipping', true),
  ('Clearing / Customs', true),
  ('Repair', true),
  ('Spare Parts', true),
  ('Mechanic Labor', true),
  ('Painting', true),
  ('Car Washing', true),
  ('Fuel', true),
  ('Parking / Storage', true),
  ('Marketing / Advertising', true),
  ('Miscellaneous', true);

-- =========================
-- CAR EXPENSES
-- =========================
CREATE TABLE public.car_expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  car_id UUID NOT NULL REFERENCES public.cars(id) ON DELETE CASCADE,
  category_id UUID REFERENCES public.expense_categories(id) ON DELETE SET NULL,
  description TEXT,
  amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX car_expenses_car_idx ON public.car_expenses(car_id);

-- =========================
-- REPAIRS
-- =========================
CREATE TABLE public.repairs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  car_id UUID NOT NULL REFERENCES public.cars(id) ON DELETE CASCADE,
  issue_description TEXT NOT NULL,
  parts_used TEXT,
  parts_cost NUMERIC(12,2) NOT NULL DEFAULT 0,
  labor_cost NUMERIC(12,2) NOT NULL DEFAULT 0,
  total_cost NUMERIC(12,2) GENERATED ALWAYS AS (parts_cost + labor_cost) STORED,
  repair_date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX repairs_car_idx ON public.repairs(car_id);

-- =========================
-- ENABLE RLS
-- =========================
ALTER TABLE public.branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cars ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.car_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expense_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.car_expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.repairs ENABLE ROW LEVEL SECURITY;

-- =========================
-- RLS POLICIES
-- =========================

-- Branches: any signed-in user reads; only admins manage
CREATE POLICY "branches_select" ON public.branches FOR SELECT TO authenticated USING (true);
CREATE POLICY "branches_admin_all" ON public.branches FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Profiles
CREATE POLICY "profiles_select_own_or_admin" ON public.profiles FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "profiles_update_own" ON public.profiles FOR UPDATE TO authenticated
  USING (id = auth.uid()) WITH CHECK (id = auth.uid());
CREATE POLICY "profiles_admin_all" ON public.profiles FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- User roles: only admins manage; users can read their own roles
CREATE POLICY "user_roles_select_own" ON public.user_roles FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "user_roles_admin_all" ON public.user_roles FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Helper macro: signed-in users can read+write business data; only admins delete
-- Cars
CREATE POLICY "cars_select_auth" ON public.cars FOR SELECT TO authenticated USING (true);
CREATE POLICY "cars_insert_auth" ON public.cars FOR INSERT TO authenticated WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "cars_update_auth" ON public.cars FOR UPDATE TO authenticated USING (auth.uid() IS NOT NULL);
CREATE POLICY "cars_delete_admin" ON public.cars FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- Car images
CREATE POLICY "car_images_select_auth" ON public.car_images FOR SELECT TO authenticated USING (true);
CREATE POLICY "car_images_insert_auth" ON public.car_images FOR INSERT TO authenticated WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "car_images_update_auth" ON public.car_images FOR UPDATE TO authenticated USING (auth.uid() IS NOT NULL);
CREATE POLICY "car_images_delete_auth" ON public.car_images FOR DELETE TO authenticated USING (auth.uid() IS NOT NULL);

-- Customers
CREATE POLICY "customers_select_auth" ON public.customers FOR SELECT TO authenticated USING (true);
CREATE POLICY "customers_insert_auth" ON public.customers FOR INSERT TO authenticated WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "customers_update_auth" ON public.customers FOR UPDATE TO authenticated USING (auth.uid() IS NOT NULL);
CREATE POLICY "customers_delete_admin" ON public.customers FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- Sales
CREATE POLICY "sales_select_auth" ON public.sales FOR SELECT TO authenticated USING (true);
CREATE POLICY "sales_insert_auth" ON public.sales FOR INSERT TO authenticated WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "sales_update_admin" ON public.sales FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "sales_delete_admin" ON public.sales FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- Expense categories
CREATE POLICY "expense_categories_select_auth" ON public.expense_categories FOR SELECT TO authenticated USING (true);
CREATE POLICY "expense_categories_insert_auth" ON public.expense_categories FOR INSERT TO authenticated WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "expense_categories_admin_modify" ON public.expense_categories FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "expense_categories_admin_delete" ON public.expense_categories FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- Car expenses
CREATE POLICY "car_expenses_select_auth" ON public.car_expenses FOR SELECT TO authenticated USING (true);
CREATE POLICY "car_expenses_insert_auth" ON public.car_expenses FOR INSERT TO authenticated WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "car_expenses_update_auth" ON public.car_expenses FOR UPDATE TO authenticated USING (auth.uid() IS NOT NULL);
CREATE POLICY "car_expenses_delete_auth" ON public.car_expenses FOR DELETE TO authenticated USING (auth.uid() IS NOT NULL);

-- Repairs
CREATE POLICY "repairs_select_auth" ON public.repairs FOR SELECT TO authenticated USING (true);
CREATE POLICY "repairs_insert_auth" ON public.repairs FOR INSERT TO authenticated WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "repairs_update_auth" ON public.repairs FOR UPDATE TO authenticated USING (auth.uid() IS NOT NULL);
CREATE POLICY "repairs_delete_admin" ON public.repairs FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- =========================
-- STORAGE BUCKET for car images
-- =========================
INSERT INTO storage.buckets (id, name, public)
VALUES ('car-images', 'car-images', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "car_images_public_read" ON storage.objects FOR SELECT
  USING (bucket_id = 'car-images');
CREATE POLICY "car_images_auth_insert" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'car-images');
CREATE POLICY "car_images_auth_update" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'car-images');
CREATE POLICY "car_images_auth_delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'car-images');
