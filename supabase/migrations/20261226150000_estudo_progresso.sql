-- App de estudo de mandarim: o progresso completo de cada conta, para celular e computador ficarem iguais.
-- Só acrescenta uma tabela; nada do que já existe muda.
create table public.estudo_progresso (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  dados jsonb not null
    constraint estudo_progresso_dados check (jsonb_typeof(dados) = 'object' and octet_length(dados::text) <= 4194304),
  -- Sobe 1 a cada gravação: um aparelho só grava por cima da versão que ele leu.
  versao bigint not null default 1,
  -- Quando a última mudança foi feita no aparelho.
  atualizado_em timestamptz not null default now()
);
alter table public.estudo_progresso enable row level security;
create policy "estudo: ler o próprio" on public.estudo_progresso
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "estudo: criar o próprio" on public.estudo_progresso
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "estudo: mudar o próprio" on public.estudo_progresso
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.estudo_progresso from anon, authenticated;
grant select, insert, update on public.estudo_progresso to authenticated;
