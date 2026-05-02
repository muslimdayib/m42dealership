
-- ============ Employees ============
CREATE SEQUENCE IF NOT EXISTS public.employee_code_seq START 1;

CREATE TABLE public.employees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE,
  branch_id uuid,
  user_id uuid,
  full_name text NOT NULL,
  email text,
  phone text,
  national_id text,
  position text,
  department text,
  employment_type text NOT NULL DEFAULT 'full_time',
  hire_date date NOT NULL DEFAULT CURRENT_DATE,
  termination_date date,
  status text NOT NULL DEFAULT 'active',
  base_salary numeric NOT NULL DEFAULT 0,
  pay_frequency text NOT NULL DEFAULT 'monthly',
  bank_name text,
  bank_account text,
  emergency_contact_name text,
  emergency_contact_phone text,
  address text,
  avatar_url text,
  notes text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.set_employee_code()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.code IS NULL OR NEW.code = '' THEN
    NEW.code := 'EMP-' || lpad(nextval('public.employee_code_seq')::text, 4, '0');
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER trg_employees_code BEFORE INSERT ON public.employees
FOR EACH ROW EXECUTE FUNCTION public.set_employee_code();

CREATE TRIGGER trg_employees_updated BEFORE UPDATE ON public.employees
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;

CREATE POLICY emp_select ON public.employees FOR SELECT TO authenticated USING (
  has_role(auth.uid(),'admin') OR has_role(auth.uid(),'manager')
  OR branch_id = user_branch_id() OR user_id = auth.uid()
);
CREATE POLICY emp_insert ON public.employees FOR INSERT TO authenticated WITH CHECK (
  has_role(auth.uid(),'admin') OR has_role(auth.uid(),'manager')
);
CREATE POLICY emp_update ON public.employees FOR UPDATE TO authenticated USING (
  has_role(auth.uid(),'admin') OR has_role(auth.uid(),'manager')
);
CREATE POLICY emp_delete ON public.employees FOR DELETE TO authenticated USING (
  has_role(auth.uid(),'admin')
);

-- ============ Attendance ============
CREATE TABLE public.attendance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL,
  branch_id uuid,
  work_date date NOT NULL DEFAULT CURRENT_DATE,
  check_in timestamptz,
  check_out timestamptz,
  hours_worked numeric,
  status text NOT NULL DEFAULT 'present',
  notes text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (employee_id, work_date)
);

CREATE TRIGGER trg_attendance_updated BEFORE UPDATE ON public.attendance
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;

CREATE POLICY att_select ON public.attendance FOR SELECT TO authenticated USING (
  has_role(auth.uid(),'admin') OR has_role(auth.uid(),'manager')
  OR branch_id = user_branch_id()
  OR EXISTS (SELECT 1 FROM public.employees e WHERE e.id = attendance.employee_id AND e.user_id = auth.uid())
);
CREATE POLICY att_insert ON public.attendance FOR INSERT TO authenticated WITH CHECK (
  has_role(auth.uid(),'admin') OR has_role(auth.uid(),'manager')
  OR EXISTS (SELECT 1 FROM public.employees e WHERE e.id = attendance.employee_id AND e.user_id = auth.uid())
);
CREATE POLICY att_update ON public.attendance FOR UPDATE TO authenticated USING (
  has_role(auth.uid(),'admin') OR has_role(auth.uid(),'manager')
  OR EXISTS (SELECT 1 FROM public.employees e WHERE e.id = attendance.employee_id AND e.user_id = auth.uid())
);
CREATE POLICY att_delete ON public.attendance FOR DELETE TO authenticated USING (
  has_role(auth.uid(),'admin') OR has_role(auth.uid(),'manager')
);

-- ============ Leave Requests ============
CREATE TABLE public.leave_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL,
  branch_id uuid,
  leave_type text NOT NULL DEFAULT 'annual',
  start_date date NOT NULL,
  end_date date NOT NULL,
  days numeric,
  reason text,
  status text NOT NULL DEFAULT 'pending',
  approved_by uuid,
  approved_at timestamptz,
  decision_notes text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_leave_updated BEFORE UPDATE ON public.leave_requests
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.leave_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY lv_select ON public.leave_requests FOR SELECT TO authenticated USING (
  has_role(auth.uid(),'admin') OR has_role(auth.uid(),'manager')
  OR branch_id = user_branch_id()
  OR EXISTS (SELECT 1 FROM public.employees e WHERE e.id = leave_requests.employee_id AND e.user_id = auth.uid())
);
CREATE POLICY lv_insert ON public.leave_requests FOR INSERT TO authenticated WITH CHECK (
  has_role(auth.uid(),'admin') OR has_role(auth.uid(),'manager')
  OR EXISTS (SELECT 1 FROM public.employees e WHERE e.id = leave_requests.employee_id AND e.user_id = auth.uid())
);
CREATE POLICY lv_update ON public.leave_requests FOR UPDATE TO authenticated USING (
  has_role(auth.uid(),'admin') OR has_role(auth.uid(),'manager')
);
CREATE POLICY lv_delete ON public.leave_requests FOR DELETE TO authenticated USING (
  has_role(auth.uid(),'admin') OR has_role(auth.uid(),'manager')
);

-- ============ Salary Payments ============
CREATE SEQUENCE IF NOT EXISTS public.salary_code_seq START 1;

CREATE TABLE public.salary_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE,
  employee_id uuid NOT NULL,
  branch_id uuid,
  period_start date NOT NULL,
  period_end date NOT NULL,
  basic_salary numeric NOT NULL DEFAULT 0,
  bonuses numeric NOT NULL DEFAULT 0,
  deductions numeric NOT NULL DEFAULT 0,
  net_pay numeric NOT NULL DEFAULT 0,
  payment_method text NOT NULL DEFAULT 'bank',
  payment_date date NOT NULL DEFAULT CURRENT_DATE,
  status text NOT NULL DEFAULT 'paid',
  notes text,
  business_expense_id uuid,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.set_salary_code()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.code IS NULL OR NEW.code = '' THEN
    NEW.code := 'PAY-' || lpad(nextval('public.salary_code_seq')::text, 4, '0');
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER trg_salary_code BEFORE INSERT ON public.salary_payments
FOR EACH ROW EXECUTE FUNCTION public.set_salary_code();

CREATE TRIGGER trg_salary_updated BEFORE UPDATE ON public.salary_payments
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Auto-create business expense for paid salaries
CREATE OR REPLACE FUNCTION public.sync_salary_to_expense()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_cat_id uuid;
  v_emp_name text;
  v_exp_id uuid;
BEGIN
  IF NEW.status <> 'paid' THEN RETURN NEW; END IF;
  IF NEW.business_expense_id IS NOT NULL THEN RETURN NEW; END IF;

  SELECT id INTO v_cat_id FROM public.business_expense_categories
   WHERE lower(name) = 'salaries' OR lower(name) = 'salary' OR lower(name) = 'payroll'
   ORDER BY is_default DESC LIMIT 1;
  IF v_cat_id IS NULL THEN
    INSERT INTO public.business_expense_categories (name, group_name, is_default)
    VALUES ('Salaries','Payroll', true) RETURNING id INTO v_cat_id;
  END IF;

  SELECT full_name INTO v_emp_name FROM public.employees WHERE id = NEW.employee_id;

  INSERT INTO public.business_expenses
    (branch_id, category_id, sub_category, amount, expense_date, description, payment_method, created_by)
  VALUES
    (NEW.branch_id, v_cat_id, 'Salary', NEW.net_pay, NEW.payment_date,
     'Salary ' || COALESCE(NEW.code,'') || ' - ' || COALESCE(v_emp_name,'employee') ||
       ' (' || NEW.period_start || ' to ' || NEW.period_end || ')',
     NEW.payment_method, NEW.created_by)
  RETURNING id INTO v_exp_id;

  NEW.business_expense_id := v_exp_id;
  RETURN NEW;
END $$;

CREATE TRIGGER trg_salary_to_expense BEFORE INSERT ON public.salary_payments
FOR EACH ROW EXECUTE FUNCTION public.sync_salary_to_expense();

ALTER TABLE public.salary_payments ENABLE ROW LEVEL SECURITY;

CREATE POLICY sal_select ON public.salary_payments FOR SELECT TO authenticated USING (
  has_role(auth.uid(),'admin') OR has_role(auth.uid(),'manager')
  OR EXISTS (SELECT 1 FROM public.employees e WHERE e.id = salary_payments.employee_id AND e.user_id = auth.uid())
);
CREATE POLICY sal_insert ON public.salary_payments FOR INSERT TO authenticated WITH CHECK (
  has_role(auth.uid(),'admin') OR has_role(auth.uid(),'manager')
);
CREATE POLICY sal_update ON public.salary_payments FOR UPDATE TO authenticated USING (
  has_role(auth.uid(),'admin') OR has_role(auth.uid(),'manager')
);
CREATE POLICY sal_delete ON public.salary_payments FOR DELETE TO authenticated USING (
  has_role(auth.uid(),'admin')
);

-- ============ Performance Notes ============
CREATE TABLE public.performance_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL,
  branch_id uuid,
  note_date date NOT NULL DEFAULT CURRENT_DATE,
  rating integer,
  category text,
  title text NOT NULL,
  body text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_perf_updated BEFORE UPDATE ON public.performance_notes
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.performance_notes ENABLE ROW LEVEL SECURITY;

CREATE POLICY perf_select ON public.performance_notes FOR SELECT TO authenticated USING (
  has_role(auth.uid(),'admin') OR has_role(auth.uid(),'manager')
  OR EXISTS (SELECT 1 FROM public.employees e WHERE e.id = performance_notes.employee_id AND e.user_id = auth.uid())
);
CREATE POLICY perf_insert ON public.performance_notes FOR INSERT TO authenticated WITH CHECK (
  has_role(auth.uid(),'admin') OR has_role(auth.uid(),'manager')
);
CREATE POLICY perf_update ON public.performance_notes FOR UPDATE TO authenticated USING (
  has_role(auth.uid(),'admin') OR has_role(auth.uid(),'manager')
);
CREATE POLICY perf_delete ON public.performance_notes FOR DELETE TO authenticated USING (
  has_role(auth.uid(),'admin') OR has_role(auth.uid(),'manager')
);

-- ============ Employee Documents ============
CREATE TABLE public.employee_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL,
  branch_id uuid,
  name text NOT NULL,
  category text NOT NULL DEFAULT 'other',
  storage_path text NOT NULL,
  mime_type text,
  size_bytes bigint,
  expiry_date date,
  uploaded_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.employee_documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY edoc_select ON public.employee_documents FOR SELECT TO authenticated USING (
  has_role(auth.uid(),'admin') OR has_role(auth.uid(),'manager')
  OR EXISTS (SELECT 1 FROM public.employees e WHERE e.id = employee_documents.employee_id AND e.user_id = auth.uid())
);
CREATE POLICY edoc_insert ON public.employee_documents FOR INSERT TO authenticated WITH CHECK (
  has_role(auth.uid(),'admin') OR has_role(auth.uid(),'manager')
);
CREATE POLICY edoc_update ON public.employee_documents FOR UPDATE TO authenticated USING (
  has_role(auth.uid(),'admin') OR has_role(auth.uid(),'manager')
);
CREATE POLICY edoc_delete ON public.employee_documents FOR DELETE TO authenticated USING (
  has_role(auth.uid(),'admin') OR has_role(auth.uid(),'manager')
);

-- ============ Storage bucket ============
INSERT INTO storage.buckets (id, name, public)
VALUES ('employee-docs','employee-docs', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "employee_docs_read" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'employee-docs' AND (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'manager')));

CREATE POLICY "employee_docs_write" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'employee-docs' AND (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'manager')));

CREATE POLICY "employee_docs_update" ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'employee-docs' AND (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'manager')));

CREATE POLICY "employee_docs_delete" ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'employee-docs' AND (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'manager')));

-- Indexes
CREATE INDEX idx_emp_branch ON public.employees(branch_id);
CREATE INDEX idx_emp_user ON public.employees(user_id);
CREATE INDEX idx_att_emp_date ON public.attendance(employee_id, work_date);
CREATE INDEX idx_lv_emp ON public.leave_requests(employee_id);
CREATE INDEX idx_sal_emp ON public.salary_payments(employee_id);
CREATE INDEX idx_perf_emp ON public.performance_notes(employee_id);
CREATE INDEX idx_edoc_emp ON public.employee_documents(employee_id);
