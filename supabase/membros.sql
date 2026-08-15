-- ============================================================
--  Cadastrar casais e seus membros.
--
--  Rodar DEPOIS de criar os usuários em:
--  Authentication → Users → Add user (com "Auto Confirm User" ligado)
--
--  Cada casal é um espaço isolado: um não vê as visitas do outro.
--  Troque nomes e e-mails pelos reais.
-- ============================================================

-- ------------------------------------------------------------
-- Casal 1
-- ------------------------------------------------------------

insert into public.couples (nome) values ('Andripe')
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
-- Casal 2 — descomente e ajuste quando for convidar outro casal
-- ------------------------------------------------------------

-- insert into public.couples (nome) values ('Fulano e Ciclana')
-- on conflict (nome) do nothing;
--
-- insert into public.members (user_id, couple_id, nome)
-- select u.id, c.id, 'Fulano'
--   from auth.users u, public.couples c
--  where u.email = 'fulano@exemplo.com'
--    and c.nome  = 'Fulano e Ciclana'
-- on conflict (user_id) do update
--    set couple_id = excluded.couple_id, nome = excluded.nome;
--
-- insert into public.members (user_id, couple_id, nome)
-- select u.id, c.id, 'Ciclana'
--   from auth.users u, public.couples c
--  where u.email = 'ciclana@exemplo.com'
--    and c.nome  = 'Fulano e Ciclana'
-- on conflict (user_id) do update
--    set couple_id = excluded.couple_id, nome = excluded.nome;

-- ------------------------------------------------------------
-- Conferência: deve listar cada pessoa com o casal dela
-- ------------------------------------------------------------

select c.nome as casal, m.nome as pessoa, u.email
  from public.members m
  join public.couples c on c.id = m.couple_id
  join auth.users    u on u.id = m.user_id
 order by c.nome, m.nome;
