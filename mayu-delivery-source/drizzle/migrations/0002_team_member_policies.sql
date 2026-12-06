CREATE OR REPLACE FUNCTION public.is_team_member(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = _user_id)
$$;

DROP POLICY team ON public.suppliers;
DROP POLICY team ON public.products;
DROP POLICY team ON public.price_history;
DROP POLICY team ON public.orders;
CREATE POLICY team ON public.suppliers FOR ALL TO authenticated USING (public.is_team_member(auth.uid())) WITH CHECK (public.is_team_member(auth.uid()));
CREATE POLICY team ON public.products FOR ALL TO authenticated USING (public.is_team_member(auth.uid())) WITH CHECK (public.is_team_member(auth.uid()));
CREATE POLICY team ON public.price_history FOR ALL TO authenticated USING (public.is_team_member(auth.uid())) WITH CHECK (public.is_team_member(auth.uid()));
CREATE POLICY team ON public.orders FOR ALL TO authenticated USING (public.is_team_member(auth.uid())) WITH CHECK (public.is_team_member(auth.uid()));

DROP POLICY "team reads profiles" ON public.profiles;
CREATE POLICY "team reads profiles" ON public.profiles FOR SELECT TO authenticated USING (public.is_team_member(auth.uid()));

DROP POLICY "team reads roles" ON public.user_roles;
CREATE POLICY "own role or admin" ON public.user_roles FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));