CREATE TABLE public.device_sessions (
  id text PRIMARY KEY,
  user_id uuid NOT NULL,
  device text NOT NULL DEFAULT 'web',
  activity text NOT NULL DEFAULT 'app',
  title text,
  last_seen timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX device_sessions_user_idx ON public.device_sessions(user_id, last_seen);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.device_sessions TO authenticated;
GRANT ALL ON public.device_sessions TO service_role;
ALTER TABLE public.device_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own sessions read" ON public.device_sessions FOR SELECT TO authenticated USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Own sessions insert" ON public.device_sessions FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Own sessions update" ON public.device_sessions FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Own sessions delete" ON public.device_sessions FOR DELETE TO authenticated USING (auth.uid() = user_id);