-- Testes da etapa 2. Rodar como um único script (execute_sql do Supabase ou SQL Editor).
-- O script termina com um erro proposital: isso desfaz tudo e nenhum dado de teste fica no banco.
-- Resultado esperado: "TODOS_OS_TESTES_PASSARAM". Qualquer outra mensagem começa com "FALHOU:".
-- Rodar de quarta a domingo: usa segunda e terça da semana atual como dias passados.

create function public._t_assert(p_ok boolean, p_msg text) returns void
language plpgsql as $$
begin
  if p_ok is not true then raise exception 'FALHOU: %', p_msg; end if;
end $$;

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-4000-8000-00000000000a', 'teste.a@example.com', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-00000000000b', 'teste.b@example.com', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-00000000000c', 'teste.c@example.com', 'authenticated', 'authenticated');

select public._t_assert(
  (select count(*) from public.profiles
    where id in ('00000000-0000-4000-8000-00000000000a',
                 '00000000-0000-4000-8000-00000000000b',
                 '00000000-0000-4000-8000-00000000000c')) = 3,
  '1. perfil criado automaticamente no cadastro');

-- ---------- Casal ----------
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', false);
select set_config('t.code', public.create_couple(), false);

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}', false);
select public.join_couple(lower(current_setting('t.code')));

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000c","role":"authenticated"}', false);
do $$ begin
  perform public.join_couple(current_setting('t.code'));
  raise exception 'FALHOU: 2. terceira pessoa entrou num casal completo';
exception when others then
  if sqlerrm like 'FALHOU%' then raise; end if;
end $$;
select public.create_couple();
select public._t_assert((select count(*) from public.profiles) = 1, '3. pessoa de fora ve so o proprio perfil');

-- ---------- Metas (A) ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', false);
insert into public.goals (user_id, category, weekly_target, season_start) values
  ('00000000-0000-4000-8000-00000000000a', 'gym', 4, public.current_week_start()),
  ('00000000-0000-4000-8000-00000000000a', 'study', 480, public.current_week_start());
do $$ begin
  insert into public.goals (user_id, category, weekly_target, season_start)
  values ('00000000-0000-4000-8000-00000000000a', 'gym', 3, public.current_week_start() + 7);
  raise exception 'FALHOU: 4. meta mudou no meio da temporada';
exception when others then
  if sqlerrm like 'FALHOU%' then raise; end if;
end $$;
do $$ begin
  update public.goals set weekly_target = 1 where category = 'gym';
  if exists (select 1 from public.goals where category = 'gym' and weekly_target = 1) then
    raise exception 'FALHOU: 5. meta da temporada atual foi alterada';
  end if;
end $$;

-- A tenta trocar o próprio casal direto na tabela
do $$ begin
  update public.profiles set couple_id = gen_random_uuid() where id = auth.uid();
  raise exception 'FALHOU: 6. trocou de casal sem codigo';
exception when others then
  if sqlerrm like 'FALHOU%' then raise; end if;
end $$;

-- ---------- Atividades ----------
-- A registra academia hoje tentando forjar horário, status e casal
insert into public.activities (user_id, couple_id, category, created_at, proof_path, status)
values ('00000000-0000-4000-8000-00000000000b', gen_random_uuid(), 'gym',
        '2026-01-01 10:00-03', 'x/y/hoje.webp', 'approved');
select set_config('t.today_gym',
  (select id::text from public.activities where category = 'gym' order by created_at desc limit 1), false);
select public._t_assert(
  (select user_id = '00000000-0000-4000-8000-00000000000a'
      and status = 'pending'
      and created_at > now() - interval '1 minute'
      and couple_id = public.my_couple_id()
     from public.activities where id = current_setting('t.today_gym')::uuid),
  '7. servidor impoe dono, casal, horario e status');

do $$ begin
  insert into public.activities (user_id, couple_id, category, proof_path)
  values (auth.uid(), public.my_couple_id(), 'gym', 'x/y/outra.webp');
  raise exception 'FALHOU: 8. segunda academia no mesmo dia';
exception when others then
  if sqlerrm like 'FALHOU%' then raise; end if;
end $$;

do $$ begin
  insert into public.activities (user_id, couple_id, category, duration_min, proof_path)
  values (auth.uid(), public.my_couple_id(), 'study', 10, 'x/y/curta.webp');
  raise exception 'FALHOU: 9. estudo com menos de 25 min aceito';
exception when others then
  if sqlerrm like 'FALHOU%' then raise; end if;
end $$;

-- Dias anteriores da semana (como administrador, para poder datar no passado)
reset role;
select set_config('request.jwt.claims', '', false);
insert into public.activities (user_id, couple_id, category, created_at, duration_min, proof_path)
select '00000000-0000-4000-8000-00000000000a', p.couple_id, v.category::public.category,
       ((public.current_week_start() + v.day_offset) + v.at_time) at time zone 'America/Sao_Paulo',
       v.duration_min, 'x/y/passado.webp'
from public.profiles p,
     (values ('gym', 0, time '12:00', null::int),
             ('gym', 1, time '12:00', null::int),
             ('study', 0, time '20:00', 300),
             ('study', 1, time '20:00', 240)) as v(category, day_offset, at_time, duration_min)
where p.id = '00000000-0000-4000-8000-00000000000a';
select set_config('t.monday_gym',
  (select id::text from public.activities
    where user_id = '00000000-0000-4000-8000-00000000000a' and category = 'gym'
    order by created_at asc limit 1), false);

-- ---------- Placar ----------
-- Meta 4 treinos e 480 min; fez 3 treinos e 540 min: 75% e 112,5% -> 93,75%
select public._t_assert(
  (select score from public.weekly_scores
    where user_id = '00000000-0000-4000-8000-00000000000a'
      and week_start = public.current_week_start()) = 93.75,
  '10. placar do exemplo do SPEC deve ser 93,75');

-- ---------- Validação ----------
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', false);
do $$ begin
  perform public.review_activity(current_setting('t.today_gym')::uuid, 'approved');
  raise exception 'FALHOU: 11. aprovou a propria atividade';
exception when others then
  if sqlerrm like 'FALHOU%' then raise; end if;
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}', false);
select public._t_assert((select count(*) from public.activities) = 5, '12. parceiro ve as 5 atividades do casal');
select public.review_activity(current_setting('t.today_gym')::uuid, 'approved');
select public._t_assert(
  (select status = 'approved' from public.activities where id = current_setting('t.today_gym')::uuid),
  '13. parceiro aprova dentro de 24 h');
do $$ begin
  perform public.review_activity(current_setting('t.monday_gym')::uuid, 'contested');
  raise exception 'FALHOU: 14. contestou depois de 24 h';
exception when others then
  if sqlerrm like 'FALHOU%' then raise; end if;
end $$;

-- Reação do parceiro e aposta da semana
insert into public.reactions (activity_id, user_id, emoji)
values (current_setting('t.today_gym')::uuid, '00000000-0000-4000-8000-00000000000b', 'fogo');
insert into public.weeks (couple_id, week_start, stake_text)
values (public.my_couple_id(), public.current_week_start(), 'quem perder lava a louca');

-- ---------- Pessoa de fora (C) ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000c","role":"authenticated"}', false);
select public._t_assert((select count(*) from public.activities) = 0, '15. de fora nao ve atividades');
select public._t_assert((select count(*) from public.goals) = 0, '16. de fora nao ve metas');
select public._t_assert((select count(*) from public.weekly_scores) = 0, '17. de fora nao ve placar');
select public._t_assert((select count(*) from public.weeks) = 0, '18. de fora nao ve apostas');
select public._t_assert((select count(*) from public.reactions) = 0, '19. de fora nao ve reacoes');
do $$ begin
  perform public.review_activity(current_setting('t.today_gym')::uuid, 'contested');
  raise exception 'FALHOU: 20. pessoa de fora contestou atividade';
exception when others then
  if sqlerrm like 'FALHOU%' then raise; end if;
end $$;
do $$ begin
  insert into public.reactions (activity_id, user_id, emoji)
  values (current_setting('t.today_gym')::uuid, auth.uid(), 'x');
  raise exception 'FALHOU: 21. pessoa de fora reagiu';
exception when others then
  if sqlerrm like 'FALHOU%' then raise; end if;
end $$;

-- ---------- Contestação muda o placar ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}', false);
select public.review_activity(current_setting('t.today_gym')::uuid, 'contested');
-- 2 de 4 treinos (50%) e 112,5% -> 81,25%
select public._t_assert(
  (select score from public.weekly_scores
    where user_id = '00000000-0000-4000-8000-00000000000a'
      and week_start = public.current_week_start()) = 81.25,
  '22. atividade contestada sai do placar');

-- ---------- Coringa ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', false);
select public.use_joker('gym');
-- 2 de 3 treinos (66,67%) e 112,5% -> 89,58%
select public._t_assert(
  (select score from public.weekly_scores
    where user_id = '00000000-0000-4000-8000-00000000000a'
      and week_start = public.current_week_start()) = 89.58,
  '23. coringa abate 1 treino da meta');
do $$ begin
  perform public.use_joker('study');
  raise exception 'FALHOU: 24. segundo coringa na mesma temporada';
exception when others then
  if sqlerrm like 'FALHOU%' then raise; end if;
end $$;

-- ---------- Fotos ----------
select set_config('t.couple_a', public.my_couple_id()::text, false);
insert into storage.objects (bucket_id, name)
values ('proofs', current_setting('t.couple_a') || '/00000000-0000-4000-8000-00000000000a/teste.webp');
do $$ begin
  insert into storage.objects (bucket_id, name)
  values ('proofs', current_setting('t.couple_a') || '/00000000-0000-4000-8000-00000000000b/forjada.webp');
  raise exception 'FALHOU: 25. enviou foto na pasta do parceiro';
exception when others then
  if sqlerrm like 'FALHOU%' then raise; end if;
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}', false);
select public._t_assert(
  (select count(*) from storage.objects where bucket_id = 'proofs') = 1, '26. parceiro ve a foto do casal');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000c","role":"authenticated"}', false);
select public._t_assert(
  (select count(*) from storage.objects where bucket_id = 'proofs') = 0, '27. de fora nao ve fotos');

-- ---------- Visitante sem login ----------
set role anon;
select set_config('request.jwt.claims', '', false);
do $$ begin
  perform count(*) from public.activities;
  raise exception 'FALHOU: 28. visitante sem login leu atividades';
exception when others then
  if sqlerrm like 'FALHOU%' then raise; end if;
end $$;

reset role;
select public._t_assert(
  (select public = false from storage.buckets where id = 'proofs'), '29. bucket de fotos e privado');

do $$ begin raise exception 'TODOS_OS_TESTES_PASSARAM'; end $$;
