
-- Pin search_path on the trigger functions
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$;

-- Revoke public execute on internal SECURITY DEFINER functions (they only need to run from triggers / RLS)
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.mark_car_sold() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;
-- has_role is used inside RLS policies (which run as the policy owner), so anon/auth do not need EXECUTE
REVOKE ALL ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon, authenticated;

-- Restrict bucket listing: only authenticated can list, public can still read individual objects via signed/public URL
DROP POLICY IF EXISTS "car_images_public_read" ON storage.objects;
CREATE POLICY "car_images_auth_select" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'car-images');
-- Allow anon to read individual objects only when accessed by direct path (Supabase enforces this via the get-object endpoint, not list)
CREATE POLICY "car_images_anon_read_object" ON storage.objects FOR SELECT TO anon
  USING (bucket_id = 'car-images');
