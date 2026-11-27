-- Cria a única tabela que o app usa. Rode no SQL Editor do seu projeto Supabase.
CREATE TABLE public.user_app_data (
  user_id uuid PRIMARY KEY,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_app_data TO authenticated;
GRANT ALL ON public.user_app_data TO service_role;
ALTER TABLE public.user_app_data ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own data select" ON public.user_app_data FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own data insert" ON public.user_app_data FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own data update" ON public.user_app_data FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);