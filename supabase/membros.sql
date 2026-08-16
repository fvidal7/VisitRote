-- ============================================================
--  Cadastrar espaços e suas pessoas.
--
--  Rodar DEPOIS de criar os usuários em:
--  Authentication → Users → Add user (com "Auto Confirm User" ligado)
--
--  Um espaço é uma caixa isolada: quem está num não vê as visitas do
--  outro. Ele pode ter duas pessoas (o casal, que foi a origem do app) ou
--  uma só — o código não exige nada quanto a isso, e a tabela se chama
--  `couples` por história, não por regra.
--
--  Sem a linha em `members`, a pessoa loga e não enxerga nada: é ela que
--  faz `my_couple_id()` responder, e é contra essa função que todo o RLS
--  compara. Esse é o passo que não pode faltar.
--
--  `couples.base_region` diz qual pacote de lugares embutido o espaço
--  carrega. Só existe um, 'rio-das-ostras', com os 46 de places.js.
--  Espaço novo entra NULL: começa vazio e escolhe a própria região no
--  primeiro acesso. Sem isso, quem mora longe daqui abriria o app com 46
--  praias do litoral fluminense que não consegue apagar.
--
--  Troque nomes e e-mails pelos reais.
-- ============================================================

-- ------------------------------------------------------------
-- Espaço 1 — o casal original, dono do pacote de Rio das Ostras
--
-- O `do nothing` protege o `base_region` que a seção 14 do schema.sql
-- carimbou aqui: rodar este arquivo de novo não devolve o espaço para
-- NULL e não faz os 46 sumirem do mapa de vocês.
-- ------------------------------------------------------------

insert into public.couples (nome, base_region)
values ('Andripe', 'rio-das-ostras')
on conflict (nome) do nothing;

insert into public.members (user_id, couple_id, nome)
select u.id, c.id, 'Felipe'
  from auth.users u, public.couples c
 where u.email = 'felipe@gmail.com'
   and c.nome  = 'Andripe'
on conflict (user_id) do update
   set couple_id = excluded.couple_id,
       nome      = excluded.nome;

insert into public.members (user_id, couple_id, nome)
select u.id, c.id, 'Andreza'
  from auth.users u, public.couples c
 where u.email = 'azerdnaf@gmail.com'
   and c.nome  = 'Andripe'
on conflict (user_id) do update
   set couple_id = excluded.couple_id,
       nome      = excluded.nome;

-- ------------------------------------------------------------
-- Espaço de uma pessoa só — descomente e ajuste
--
-- É o mesmo desenho: um espaço com um membro. `base_region` fica NULL,
-- então a pessoa cai na tela de boas-vindas e importa a cidade dela.
-- ------------------------------------------------------------

-- insert into public.couples (nome, base_region)
-- values ('Fulano', null)
-- on conflict (nome) do nothing;
--
-- insert into public.members (user_id, couple_id, nome)
-- select u.id, c.id, 'Fulano'
--   from auth.users u, public.couples c
--  where u.email = 'fulano@exemplo.com'
--    and c.nome  = 'Fulano'
-- on conflict (user_id) do update
--    set couple_id = excluded.couple_id, nome = excluded.nome;

-- ------------------------------------------------------------
-- Outro casal — descomente e ajuste
-- ------------------------------------------------------------

-- insert into public.couples (nome, base_region)
-- values ('Ciclana e Beltrano', null)
-- on conflict (nome) do nothing;
--
-- insert into public.members (user_id, couple_id, nome)
-- select u.id, c.id, 'Ciclana'
--   from auth.users u, public.couples c
--  where u.email = 'ciclana@exemplo.com'
--    and c.nome  = 'Ciclana e Beltrano'
-- on conflict (user_id) do update
--    set couple_id = excluded.couple_id, nome = excluded.nome;
--
-- insert into public.members (user_id, couple_id, nome)
-- select u.id, c.id, 'Beltrano'
--   from auth.users u, public.couples c
--  where u.email = 'beltrano@exemplo.com'
--    and c.nome  = 'Ciclana e Beltrano'
-- on conflict (user_id) do update
--    set couple_id = excluded.couple_id, nome = excluded.nome;

-- ------------------------------------------------------------
-- Conferência: cada pessoa com o espaço dela.
--
-- `base_region` em branco é o esperado para espaço novo. Pessoa que não
-- aparecer aqui vai logar e não ver nada.
-- ------------------------------------------------------------

select c.nome as espaco, c.base_region, m.nome as pessoa, u.email
  from public.members m
  join public.couples c on c.id = m.couple_id
  join auth.users    u on u.id = m.user_id
 order by c.nome, m.nome;
