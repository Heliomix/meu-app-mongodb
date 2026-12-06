CREATE TYPE public.app_role AS ENUM ('admin', 'user');

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "team reads profiles" ON public.profiles FOR SELECT TO authenticated USING (true);

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE POLICY "team reads roles" ON public.user_roles FOR SELECT TO authenticated USING (true);

DROP POLICY own ON public.suppliers;
DROP POLICY own ON public.products;
DROP POLICY own ON public.price_history;
DROP POLICY own ON public.orders;
CREATE POLICY team ON public.suppliers FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY team ON public.products FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY team ON public.price_history FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY team ON public.orders FOR ALL TO authenticated USING (true) WITH CHECK (true);