-- ============================================================
--  VisitRote — esquema do banco (multi-casal)
--  Rodar no Supabase em: SQL Editor → New query → Run
--
--  Idempotente e incremental: serve tanto para um banco vazio
--  quanto para um que já rodou a versão anterior (de um casal só).
--  Rodar de novo não quebra nada.
-- ============================================================

-- ------------------------------------------------------------
-- 1. Tabelas base
-- ------------------------------------------------------------

-- Cada casal é um espaço isolado: só enxerga as próprias visitas.
create table if not exists public.couples (
  id         uuid primary key default gen_random_uuid(),
  nome       text not null unique,
  criado_em  timestamptz not null default now()
);

create table if not exists public.members (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  nome       text not null,
  criado_em  timestamptz not null default now()
);

-- place_id casa com o id de src/data/places.js (os pontos seguem
-- versionados em código, só as visitas ficam no banco).
create table if not exists public.visits (
  id          uuid primary key default gen_random_uuid(),
  place_id    text not null,
  visited_on  date not null default current_date,
  note        text,
  created_by  uuid not null references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ------------------------------------------------------------
-- 2. Vínculo com o casal
--    Via ALTER (e não no CREATE) para migrar quem já rodou a
--    versão anterior sem perder dados.
-- ------------------------------------------------------------

alter table public.members
  add column if not exists couple_id uuid references public.couples (id) on delete cascade;

alter table public.visits
  add column if not exists couple_id uuid references public.couples (id) on delete cascade;

-- ------------------------------------------------------------
-- 3. A qual casal pertence quem está logado
--    SECURITY DEFINER é essencial: a função consulta `members`,
--    e sem isso a policy de `members` chamaria a si mesma em recursão.
--    Devolve NULL para quem não é membro — e como `couple_id = NULL`
--    nunca é verdadeiro, estranho nenhum enxerga linha alguma.
-- ------------------------------------------------------------

create or replace function public.my_couple_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select couple_id from public.members where user_id = auth.uid();
$$;

-- O banco carimba o casal sozinho: o app não precisa mandar couple_id.
alter table public.visits
  alter column couple_id set default public.my_couple_id();

-- ------------------------------------------------------------
-- 4. Migração de dados já existentes
--    Só age se houver linha órfã (banco vindo da versão anterior).
-- ------------------------------------------------------------

do $$
declare
  casal uuid;
begin
  if exists (select 1 from public.members where couple_id is null)
     or exists (select 1 from public.visits where couple_id is null)
  then
    insert into public.couples (nome) values ('Casal inicial')
    on conflict (nome) do nothing;

    select id into casal from public.couples where nome = 'Casal inicial';

    update public.members set couple_id = casal where couple_id is null;
    update public.visits  set couple_id = casal where couple_id is null;
  end if;
end $$;

alter table public.members alter column couple_id set not null;
alter table public.visits  alter column couple_id set not null;

create index if not exists members_couple_id_idx  on public.members (couple_id);
create index if not exists visits_couple_id_idx   on public.visits (couple_id);
create index if not exists visits_place_id_idx    on public.visits (place_id);
create index if not exists visits_visited_on_idx  on public.visits (visited_on desc);

-- ------------------------------------------------------------
-- 5. updated_at automático
-- ------------------------------------------------------------

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists visits_touch_updated_at on public.visits;
create trigger visits_touch_updated_at
  before update on public.visits
  for each row execute function public.touch_updated_at();

-- ------------------------------------------------------------
-- 6. Row Level Security — tudo comparado contra o casal
-- ------------------------------------------------------------

alter table public.couples enable row level security;
alter table public.members enable row level security;
alter table public.visits  enable row level security;

drop policy if exists "vejo meu casal" on public.couples;
create policy "vejo meu casal" on public.couples
  for select using (id = public.my_couple_id());

drop policy if exists "membros leem membros" on public.members;
create policy "membros leem membros" on public.members
  for select using (couple_id = public.my_couple_id());

drop policy if exists "membros leem visitas"   on public.visits;
drop policy if exists "membros criam visitas"  on public.visits;
drop policy if exists "membros editam visitas" on public.visits;
drop policy if exists "membros apagam visitas" on public.visits;
drop policy if exists "casal le visitas"       on public.visits;
drop policy if exists "casal cria visitas"     on public.visits;
drop policy if exists "casal edita visitas"    on public.visits;
drop policy if exists "casal apaga visitas"    on public.visits;

create policy "casal le visitas" on public.visits
  for select using (couple_id = public.my_couple_id());

create policy "casal cria visitas" on public.visits
  for insert with check (
    couple_id = public.my_couple_id() and created_by = auth.uid()
  );

create policy "casal edita visitas" on public.visits
  for update using (couple_id = public.my_couple_id())
          with check (couple_id = public.my_couple_id());

create policy "casal apaga visitas" on public.visits
  for delete using (couple_id = public.my_couple_id());

-- A função da versão de um casal só não é mais usada.
drop function if exists public.is_member();

-- ------------------------------------------------------------
-- 7. Realtime (o check de um aparece na hora no celular do outro)
-- ------------------------------------------------------------

do $$
begin
  alter publication supabase_realtime add table public.visits;
exception
  when duplicate_object then null;
end $$;

-- ------------------------------------------------------------
-- 8. Ping do keep-alive
--    O projeto free pausa depois de ~7 dias sem atividade — e pausa
--    justo quando o casal passa uma semana sem passear. O workflow
--    .github/workflows/keep-supabase-awake.yml chama esta função duas
--    vezes por semana.
--
--    Ela toca a tabela `visits` de propósito (um SELECT de mentira não
--    contaria como atividade de banco), mas não devolve dado nenhum:
--    só a string 'ok'. SECURITY DEFINER porque quem chama é o `anon`,
--    que não tem permissão em `visits`.
-- ------------------------------------------------------------

create or replace function public.ping()
returns text
language plpgsql
security definer
set search_path = public
as $$
begin
  perform 1 from public.visits limit 1;
  return 'ok';
end;
$$;

revoke all on function public.ping() from public;
grant execute on function public.ping() to anon, authenticated;
