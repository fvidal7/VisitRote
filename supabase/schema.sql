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

-- ------------------------------------------------------------
-- 9. Fotos das visitas
--    O arquivo mora no Storage; o banco guarda só o caminho. O
--    caminho começa com o couple_id justamente para a policy do
--    Storage conseguir separar um casal do outro pela pasta:
--      fotos/<couple_id>/<visit_id>/<uuid>.jpg
-- ------------------------------------------------------------

-- Bucket privado (dá para criar aqui mesmo, sem passar pelo painel).
insert into storage.buckets (id, name, public)
values ('fotos', 'fotos', false)
on conflict (id) do nothing;

create table if not exists public.visit_photos (
  id          uuid primary key default gen_random_uuid(),
  visit_id    uuid not null references public.visits (id) on delete cascade,
  couple_id   uuid not null default public.my_couple_id()
                references public.couples (id) on delete cascade,
  path        text not null unique,
  bytes       integer,
  created_by  uuid not null references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now()
);

create index if not exists visit_photos_visit_id_idx  on public.visit_photos (visit_id);
create index if not exists visit_photos_couple_id_idx on public.visit_photos (couple_id);

alter table public.visit_photos enable row level security;

drop policy if exists "casal le fotos"    on public.visit_photos;
drop policy if exists "casal cria fotos"  on public.visit_photos;
drop policy if exists "casal apaga fotos" on public.visit_photos;

create policy "casal le fotos" on public.visit_photos
  for select using (couple_id = public.my_couple_id());

create policy "casal cria fotos" on public.visit_photos
  for insert with check (
    couple_id = public.my_couple_id() and created_by = auth.uid()
  );

create policy "casal apaga fotos" on public.visit_photos
  for delete using (couple_id = public.my_couple_id());

-- Os arquivos em si. `storage.foldername(name)` devolve as pastas do
-- caminho; a primeira é o couple_id, então um casal não alcança o
-- arquivo do outro nem sabendo a URL.
drop policy if exists "casal le arquivos"    on storage.objects;
drop policy if exists "casal envia arquivos" on storage.objects;
drop policy if exists "casal apaga arquivos" on storage.objects;

create policy "casal le arquivos" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'fotos'
    and (storage.foldername(name))[1] = public.my_couple_id()::text
  );

create policy "casal envia arquivos" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'fotos'
    and (storage.foldername(name))[1] = public.my_couple_id()::text
  );

create policy "casal apaga arquivos" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'fotos'
    and (storage.foldername(name))[1] = public.my_couple_id()::text
  );

-- A foto que um sobe aparece na hora no celular do outro.
do $$
begin
  alter publication supabase_realtime add table public.visit_photos;
exception
  when duplicate_object then null;
end $$;

-- ------------------------------------------------------------
-- 10. Lista de desejos ("quero ir")
--     É uma lista de recados, não histórico: um lugar aparece uma
--     vez só por casal, e o desejo some quando a visita acontece.
--     Por isso não tem update — só entra e sai.
-- ------------------------------------------------------------

create table if not exists public.wishes (
  id          uuid primary key default gen_random_uuid(),
  place_id    text not null,
  couple_id   uuid not null default public.my_couple_id()
                references public.couples (id) on delete cascade,
  created_by  uuid not null references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now(),
  unique (couple_id, place_id)
);

create index if not exists wishes_couple_id_idx on public.wishes (couple_id);

alter table public.wishes enable row level security;

drop policy if exists "casal le desejos"    on public.wishes;
drop policy if exists "casal cria desejos"  on public.wishes;
drop policy if exists "casal apaga desejos" on public.wishes;

create policy "casal le desejos" on public.wishes
  for select using (couple_id = public.my_couple_id());

create policy "casal cria desejos" on public.wishes
  for insert with check (
    couple_id = public.my_couple_id() and created_by = auth.uid()
  );

create policy "casal apaga desejos" on public.wishes
  for delete using (couple_id = public.my_couple_id());

do $$
begin
  alter publication supabase_realtime add table public.wishes;
exception
  when duplicate_object then null;
end $$;

-- ------------------------------------------------------------
-- 11. Lugares criados pelo casal
--     Os 46 originais seguem versionados em src/data/places.js e são
--     iguais para todo mundo; esta tabela é o que cada casal acrescenta.
--     O id vem do cliente (crypto.randomUUID) para a visita conseguir
--     apontar para o lugar mesmo sem sinal — e por isso `visits.place_id`
--     nunca teve FK.
--
--     `category` é texto livre de propósito: hoje o app só oferece as 6
--     categorias do código, mas criar uma nova não vai exigir migração.
-- ------------------------------------------------------------

create table if not exists public.places (
  id           uuid primary key default gen_random_uuid(),
  couple_id    uuid not null default public.my_couple_id()
                 references public.couples (id) on delete cascade,
  name         text not null,
  city         text not null,
  category     text not null,
  lat          double precision not null,
  lng          double precision not null,
  description  text,
  created_by   uuid not null references auth.users (id) on delete cascade,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists places_couple_id_idx on public.places (couple_id);

drop trigger if exists places_touch_updated_at on public.places;
create trigger places_touch_updated_at
  before update on public.places
  for each row execute function public.touch_updated_at();

alter table public.places enable row level security;

drop policy if exists "casal le lugares"    on public.places;
drop policy if exists "casal cria lugares"  on public.places;
drop policy if exists "casal edita lugares" on public.places;
drop policy if exists "casal apaga lugares" on public.places;

create policy "casal le lugares" on public.places
  for select using (couple_id = public.my_couple_id());

create policy "casal cria lugares" on public.places
  for insert with check (
    couple_id = public.my_couple_id() and created_by = auth.uid()
  );

create policy "casal edita lugares" on public.places
  for update using (couple_id = public.my_couple_id())
          with check (couple_id = public.my_couple_id());

create policy "casal apaga lugares" on public.places
  for delete using (couple_id = public.my_couple_id());

do $$
begin
  alter publication supabase_realtime add table public.places;
exception
  when duplicate_object then null;
end $$;

-- ------------------------------------------------------------
-- 12. Regiões
--     A região de casa (os 46 do código) NÃO mora aqui: ela é a
--     REGIAO_BASE de src/data/places.js, existe para todo casal e não
--     pode ser apagada. Esta tabela guarda só as regiões que o casal
--     acrescenta — a viagem para Ouro Preto, o fim de semana na serra.
--
--     `places.region_id` nulo significa "região de casa", e é o que faz
--     os lugares já cadastrados continuarem exatamente onde estavam sem
--     precisar de backfill.
--
--     O progresso ("12 de 46 · 26%") passa a ser contado por região.
--     Sem isso, importar uma cidade nova diluiria a conta de todo mundo.
-- ------------------------------------------------------------

create table if not exists public.regions (
  id          uuid primary key default gen_random_uuid(),
  couple_id   uuid not null default public.my_couple_id()
                references public.couples (id) on delete cascade,
  nome        text not null,
  lat         double precision not null,
  lng         double precision not null,
  zoom        smallint not null default 12,
  created_by  uuid not null references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now(),
  unique (couple_id, nome)
);

create index if not exists regions_couple_id_idx on public.regions (couple_id);

alter table public.regions enable row level security;

drop policy if exists "casal le regioes"    on public.regions;
drop policy if exists "casal cria regioes"  on public.regions;
drop policy if exists "casal edita regioes" on public.regions;
drop policy if exists "casal apaga regioes" on public.regions;

create policy "casal le regioes" on public.regions
  for select using (couple_id = public.my_couple_id());

create policy "casal cria regioes" on public.regions
  for insert with check (
    couple_id = public.my_couple_id() and created_by = auth.uid()
  );

create policy "casal edita regioes" on public.regions
  for update using (couple_id = public.my_couple_id())
          with check (couple_id = public.my_couple_id());

create policy "casal apaga regioes" on public.regions
  for delete using (couple_id = public.my_couple_id());

-- Apagar a região leva junto os lugares dela. Quem barra o tiro no pé é
-- o app, com a mesma regra que o PlaceForm já usa: lugar com visita
-- registrada não se apaga.
alter table public.places
  add column if not exists region_id uuid references public.regions (id) on delete cascade;

create index if not exists places_region_id_idx on public.places (region_id);

do $$
begin
  alter publication supabase_realtime add table public.regions;
exception
  when duplicate_object then null;
end $$;

-- ------------------------------------------------------------
-- 13. Importação de região (OpenStreetMap + Wikipédia)
--
--     A região importada guarda a moldura (bbox) porque duas coisas
--     precisam dela depois: repetir a busca de pontos e baixar os tiles
--     do mapa para a viagem funcionar sem sinal.
--
--     `candidatos` é a lista crua devolvida pela busca, inclusive o que
--     o casal NÃO escolheu. Sem isso, "o que mais tem por aqui?" no meio
--     da viagem exigiria internet para refazer a consulta inteira.
--
--     Em `places`, `source_ref` é a identidade do ponto lá na fonte
--     ('node/123456'). O índice único é o que faz reimportar a mesma
--     região não duplicar nada — e é parcial porque lugar cadastrado à
--     mão não tem fonte nenhuma.
-- ------------------------------------------------------------

alter table public.regions
  add column if not exists min_lat       double precision,
  add column if not exists min_lng       double precision,
  add column if not exists max_lat       double precision,
  add column if not exists max_lng       double precision,
  -- O contorno do município no Overpass (area(3600…)). Sem guardar, o
  -- "buscar mais" depois cairia no retângulo, que é impreciso e pesado.
  add column if not exists area_osm      bigint,
  add column if not exists candidatos    jsonb,
  add column if not exists importado_em  timestamptz;

alter table public.places
  add column if not exists source     text,
  add column if not exists source_ref text;

create unique index if not exists places_source_ref_uniq
  on public.places (couple_id, source_ref)
  where source_ref is not null;

-- ------------------------------------------------------------
-- 14. Pacote de região embutido
--
--     Os 46 lugares de src/data/places.js e a REGIAO_BASE que os
--     contém sempre valeram para todo mundo, porque só existia um
--     espaço. Com mais de um, isso deixa de ser verdade: quem mora em
--     Belo Horizonte não quer abrir o app e encontrar "0 de 46" praias
--     do litoral fluminense que não consegue apagar.
--
--     Esta coluna diz qual pacote embutido o espaço carrega. Hoje só
--     existe 'rio-das-ostras'. Espaço novo entra com NULL: começa vazio
--     e importa a própria cidade pela busca de região.
--
--     Não é uma tabela de pacotes porque não há o que guardar — o
--     conteúdo mora no código, versionado. A coluna é só o interruptor.
--
--     Por que não migrar os 46 para a tabela `places` e acabar com a
--     exceção: o id deles é uma string estável ('rdo-praia-centro') e
--     `visits.place_id` aponta para ela sem FK, de propósito, para a
--     visita funcionar offline. Em `places` o id é uuid, então a
--     migração quebraria o vínculo de todas as visitas já registradas.
-- ------------------------------------------------------------

do $$
begin
  -- A condição é o que torna isto seguro de rodar de novo: sem ela, o
  -- update carimbaria 'rio-das-ostras' nos espaços novos, que são
  -- justamente os que precisam ficar em NULL.
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name   = 'couples'
      and column_name  = 'base_region'
  ) then
    alter table public.couples add column base_region text;
    -- Quem já existe na primeira vez que isto roda é o casal original,
    -- dono dos 46 do código.
    update public.couples set base_region = 'rio-das-ostras';
  end if;
end $$;
