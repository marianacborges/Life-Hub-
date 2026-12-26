-- Estudo de chinês: o app local (estudo-chines.html) envia um resumo; o Life Hub só lê.
-- Só acrescenta tabelas e funções; nada do que já existe muda.

-- 1) Ligação: um código por conta, guardado só como hash (sha256).
create table public.chines_ligacao (
  user_id uuid primary key references auth.users (id) on delete cascade,
  codigo_hash text not null unique,
  criado_em timestamptz not null default now()
);
alter table public.chines_ligacao enable row level security;
-- A conta pode ver quando ligou (não o código) e apagar a ligação.
create policy "ligacao: ler a própria" on public.chines_ligacao
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "ligacao: apagar a própria" on public.chines_ligacao
  for delete to authenticated using ((select auth.uid()) = user_id);
revoke all on public.chines_ligacao from anon;
revoke insert, update on public.chines_ligacao from authenticated;
-- A coluna do hash nem aparece para a conta.
revoke select on public.chines_ligacao from authenticated;
grant select (user_id, criado_em), delete on public.chines_ligacao to authenticated;

-- 2) Resumo: o último resumo recebido de cada conta.
create table public.chines_resumo (
  user_id uuid primary key references auth.users (id) on delete cascade,
  resumo jsonb not null,
  enviado_em timestamptz not null,
  recebido_em timestamptz not null default now()
);
alter table public.chines_resumo enable row level security;
create policy "resumo: ler o próprio" on public.chines_resumo
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "resumo: apagar o próprio" on public.chines_resumo
  for delete to authenticated using ((select auth.uid()) = user_id);
revoke all on public.chines_resumo from anon;
revoke insert, update on public.chines_resumo from authenticated;
alter publication supabase_realtime add table public.chines_resumo;

-- 3) Gerar (ou trocar) o código: só logada. Mostra o código uma vez; o antigo deixa de valer.
create function public.gerar_codigo_chines()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  codigo text;
begin
  if uid is null then
    raise exception 'login necessário';
  end if;
  codigo := 'lhzh_' || encode(extensions.gen_random_bytes(24), 'hex');
  insert into public.chines_ligacao (user_id, codigo_hash)
  values (uid, encode(extensions.digest(codigo, 'sha256'), 'hex'))
  on conflict (user_id) do update
    set codigo_hash = excluded.codigo_hash, criado_em = now();
  return codigo;
end;
$$;
revoke all on function public.gerar_codigo_chines() from public, anon;
grant execute on function public.gerar_codigo_chines() to authenticated;

-- 4) Desligar: apaga a ligação e o resumo.
create function public.desligar_chines()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'login necessário';
  end if;
  delete from public.chines_resumo where user_id = auth.uid();
  delete from public.chines_ligacao where user_id = auth.uid();
end;
$$;
revoke all on function public.desligar_chines() from public, anon;
grant execute on function public.desligar_chines() to authenticated;

-- 5) Envio do app de estudo: a única porta sem login. Só grava, nunca devolve dados.
create function public.enviar_resumo_estudo(p_codigo text, p_resumo jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid;
  quando timestamptz;
begin
  if p_resumo is not null and octet_length(p_resumo::text) > 51200 then
    return jsonb_build_object('ok', false, 'motivo', 'grande_demais');
  end if;
  if p_codigo is null or length(p_codigo) < 20 or length(p_codigo) > 200 then
    return jsonb_build_object('ok', false, 'motivo', 'codigo_invalido');
  end if;
  select l.user_id into uid
  from public.chines_ligacao l
  where l.codigo_hash = encode(extensions.digest(p_codigo, 'sha256'), 'hex');
  if uid is null then
    return jsonb_build_object('ok', false, 'motivo', 'codigo_invalido');
  end if;
  if p_resumo is null or jsonb_typeof(p_resumo) <> 'object'
     or coalesce(jsonb_typeof(p_resumo -> 'versao'), '') <> 'number'
     or coalesce(jsonb_typeof(p_resumo -> 'enviadoEm'), '') <> 'string' then
    return jsonb_build_object('ok', false, 'motivo', 'resumo_invalido');
  end if;
  begin
    quando := (p_resumo ->> 'enviadoEm')::timestamptz;
  exception when others then
    return jsonb_build_object('ok', false, 'motivo', 'resumo_invalido');
  end;
  insert into public.chines_resumo (user_id, resumo, enviado_em, recebido_em)
  values (uid, p_resumo, quando, now())
  on conflict (user_id) do update
    set resumo = excluded.resumo, enviado_em = excluded.enviado_em, recebido_em = now()
    where public.chines_resumo.enviado_em <= excluded.enviado_em;
  return jsonb_build_object('ok', true);
end;
$$;
revoke all on function public.enviar_resumo_estudo(text, jsonb) from public;
grant execute on function public.enviar_resumo_estudo(text, jsonb) to anon, authenticated;
