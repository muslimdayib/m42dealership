
-- ============ AUCTION SOURCES ============
CREATE SEQUENCE IF NOT EXISTS public.auction_source_seq;

CREATE TABLE IF NOT EXISTS public.auction_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE,
  name text NOT NULL,
  country text,
  website text,
  contact_person text,
  contact_phone text,
  contact_email text,
  account_number text,
  rating int CHECK (rating BETWEEN 1 AND 5),
  is_active boolean NOT NULL DEFAULT true,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.set_auction_source_code()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.code IS NULL OR NEW.code = '' THEN
    NEW.code := 'AUC-' || lpad(nextval('public.auction_source_seq')::text, 4, '0');
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_auc_src_code ON public.auction_sources;
CREATE TRIGGER trg_auc_src_code BEFORE INSERT ON public.auction_sources
  FOR EACH ROW EXECUTE FUNCTION public.set_auction_source_code();

DROP TRIGGER IF EXISTS trg_auc_src_updated ON public.auction_sources;
CREATE TRIGGER trg_auc_src_updated BEFORE UPDATE ON public.auction_sources
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.auction_sources ENABLE ROW LEVEL SECURITY;

CREATE POLICY "auc_src_select_auth" ON public.auction_sources
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "auc_src_insert_admin_mgr" ON public.auction_sources
  FOR INSERT TO authenticated WITH CHECK (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'manager'));
CREATE POLICY "auc_src_update_admin_mgr" ON public.auction_sources
  FOR UPDATE TO authenticated USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'manager'));
CREATE POLICY "auc_src_delete_admin" ON public.auction_sources
  FOR DELETE TO authenticated USING (has_role(auth.uid(), 'admin'));


-- ============ AUCTION PURCHASES ============
CREATE SEQUENCE IF NOT EXISTS public.auction_purchase_seq;

CREATE TABLE IF NOT EXISTS public.auction_purchases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE,
  branch_id uuid,
  car_id uuid REFERENCES public.cars(id) ON DELETE SET NULL,
  source_id uuid REFERENCES public.auction_sources(id) ON DELETE SET NULL,

  -- Purchase
  auction_date date,
  lot_number text,
  winning_bid numeric NOT NULL DEFAULT 0,
  buyer_premium numeric NOT NULL DEFAULT 0,
  gate_fee numeric NOT NULL DEFAULT 0,
  other_fees numeric NOT NULL DEFAULT 0,
  payment_method text,
  payment_date date,
  payment_proof_path text,
  payment_status text NOT NULL DEFAULT 'pending', -- pending|partial|paid

  -- Stage 3: title/docs
  title_received_date date,

  -- Stage 4: loaded
  pickup_date date,
  transport_company text,
  transport_cost numeric NOT NULL DEFAULT 0,

  -- Stage 5: in transit
  shipping_company text,
  container_number text,
  tracking_number text,
  estimated_arrival date,
  shipping_cost numeric NOT NULL DEFAULT 0,
  insurance_cost numeric NOT NULL DEFAULT 0,

  -- Stage 6: arrived at port
  port_arrival_date date,
  port_name text,
  port_fees numeric NOT NULL DEFAULT 0,

  -- Stage 7: customs
  customs_clearance_date date,
  customs_fees numeric NOT NULL DEFAULT 0,
  customs_agent text,

  -- Stage 8: delivered
  delivered_date date,
  delivery_cost numeric NOT NULL DEFAULT 0,
  arrival_condition text,

  -- Derived
  current_stage text NOT NULL DEFAULT 'purchased',
  -- purchased|payment|title|loaded|transit|port|customs|delivered

  notes text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_auc_purchase_branch ON public.auction_purchases(branch_id);
CREATE INDEX IF NOT EXISTS idx_auc_purchase_car ON public.auction_purchases(car_id);
CREATE INDEX IF NOT EXISTS idx_auc_purchase_stage ON public.auction_purchases(current_stage);

CREATE OR REPLACE FUNCTION public.set_auction_purchase_code()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.code IS NULL OR NEW.code = '' THEN
    NEW.code := 'APUR-' || lpad(nextval('public.auction_purchase_seq')::text, 4, '0');
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_auc_pur_code ON public.auction_purchases;
CREATE TRIGGER trg_auc_pur_code BEFORE INSERT ON public.auction_purchases
  FOR EACH ROW EXECUTE FUNCTION public.set_auction_purchase_code();

DROP TRIGGER IF EXISTS trg_auc_pur_updated ON public.auction_purchases;
CREATE TRIGGER trg_auc_pur_updated BEFORE UPDATE ON public.auction_purchases
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.auction_purchases ENABLE ROW LEVEL SECURITY;

CREATE POLICY "auc_pur_select_branch" ON public.auction_purchases
  FOR SELECT TO authenticated USING (
    has_role(auth.uid(), 'admin') OR branch_id = user_branch_id() OR branch_id IS NULL
  );
CREATE POLICY "auc_pur_insert_auth" ON public.auction_purchases
  FOR INSERT TO authenticated WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "auc_pur_update" ON public.auction_purchases
  FOR UPDATE TO authenticated USING (
    has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'manager') OR created_by = auth.uid()
  );
CREATE POLICY "auc_pur_delete_admin" ON public.auction_purchases
  FOR DELETE TO authenticated USING (has_role(auth.uid(), 'admin'));
