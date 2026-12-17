-- Etapa 2 do SPEC.md: schema, RLS, funções, view de placar e bucket de fotos.
-- Fuso das regras de semana: America/Sao_Paulo. Semana = segunda a domingo.

-- ============================================================
-- Tipos
-- ============================================================
create type public.category as enum ('gym', 'study');
create type public.activity_status as enum ('pending', 'approved', 'contested');

-- ============================================================
-- Tabelas
-- ============================================================
create table public.couples (
  id uuid primary key default gen_random_uuid(),
  invite_code text unique not null
    default upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6)),
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40),
  couple_id uuid references public.couples on delete set null,
  created_at timestamptz not null default now()
);
create index profiles_couple_id_idx on public.profiles (couple_id);

-- Meta por temporada de 4 semanas. gym = sessões/semana; study = minutos/semana.
create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  category public.category not null,
  weekly_target numeric not null check (weekly_target > 0),
  season_start date not null check (extract(isodow from season_start) = 1),
  unique (user_id, category, season_start)
);

create table public.activities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  couple_id uuid not null references public.couples on delete cascade,
  category public.category not null,
  created_at timestamptz not null default now(),
  duration_min int check (duration_min >= 0),
  proof_path text not null,
  note text check (char_length(note) <= 280),
  status public.activity_status not null default 'pending',
  reviewed_at timestamptz,
  -- Sessão de estudo mínima de 25 min
  constraint study_min_duration check (category = 'gym' or duration_min >= 25)
);
create index activities_couple_created_idx on public.activities (couple_id, created_at desc);
create index activities_user_idx on public.activities (user_id);
-- No máximo 1 academia por dia, no fuso de Brasília
create unique index one_gym_per_day on public.activities
  (user_id, ((created_at at time zone 'America/Sao_Paulo')::date))
  where category = 'gym';

create table public.weeks (
  couple_id uuid not null references public.couples on delete cascade,
  week_start date not null check (extract(isodow from week_start) = 1),
  stake_text text check (char_length(stake_text) <= 280),   -- aposta de quem perde
  reward_text text check (char_length(reward_text) <= 280), -- recompensa conjunta
  primary key (couple_id, week_start)
);

create table public.joker_uses (
  user_id uuid not null references public.profiles on delete cascade,
  week_start date not null check (extract(isodow from week_start) = 1),
  category public.category not null,
  primary key (user_id, week_start)
);

create table public.reactions (
  activity_id uuid not null references public.activities on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  emoji text not null check (char_length(emoji) between 1 and 16),
  primary key (activity_id, user_id)
);
create index reactions_user_idx on public.reactions (user_id);

-- ============================================================
-- Funções auxiliares
-- ============================================================
create function public.current_week_start() returns date
language sql stable set search_path = '' as $$
  select date_trunc('week', now() at time zone 'America/Sao_Paulo')::date
$$;

create function public.my_couple_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select couple_id from public.profiles where id = auth.uid()
$$;

create function public.is_couple_member(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles
    where id = p_user and couple_id is not null and couple_id = public.my_couple_id()
  )
$$;

-- ============================================================
-- Perfil criado no cadastro
-- ============================================================
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(coalesce(nullif(split_part(new.email, '@', 1), ''), 'Usuario'), 40));
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================
-- Casal: criar e entrar por código (máximo 2 pessoas)
-- ============================================================
create function public.create_couple() returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_code text;
begin
  if auth.uid() is null then raise exception 'nao autenticado'; end if;
  if (select couple_id from public.profiles where id = auth.uid()) is not null then
    raise exception 'voce ja esta num casal';
  end if;
  insert into public.couples default values returning id, invite_code into v_id, v_code;
  update public.profiles set couple_id = v_id where id = auth.uid();
  return v_code;
end $$;

create function public.join_couple(p_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  if auth.uid() is null then raise exception 'nao autenticado'; end if;
  if (select couple_id from public.profiles where id = auth.uid()) is not null then
    raise exception 'voce ja esta num casal';
  end if;
  select id into v_id from public.couples where invite_code = upper(trim(p_code)) for update;
  if v_id is null then raise exception 'codigo invalido'; end if;
  if (select count(*) from public.profiles where couple_id = v_id) >= 2 then
    raise exception 'casal completo';
  end if;
  update public.profiles set couple_id = v_id where id = auth.uid();
  return v_id;
end $$;

-- ============================================================
-- Metas: só mudam na virada da temporada (4 semanas)
-- ============================================================
create function public.goals_check_season() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.season_start < public.current_week_start() then
    raise exception 'temporada no passado';
  end if;
  if exists (
    select 1 from public.goals g
    where g.user_id = new.user_id
      and g.category = new.category
      and g.id <> new.id
      and g.season_start > new.season_start - 28
      and g.season_start < new.season_start + 28
  ) then
    raise exception 'metas so mudam na virada da temporada (a cada 4 semanas)';
  end if;
  return new;
end $$;

create trigger goals_check_season
  before insert or update on public.goals
  for each row execute function public.goals_check_season();

-- ============================================================
-- Atividades: servidor define dono, casal, horário e status
-- ============================================================
create function public.activities_before_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Usuário do app: ninguém escolhe o próprio horário, casal ou status
  if auth.uid() is not null then
    new.user_id := auth.uid();
    new.couple_id := public.my_couple_id();
    if new.couple_id is null then raise exception 'entre num casal primeiro'; end if;
    new.created_at := now();
    new.status := 'pending';
    new.reviewed_at := null;
  end if;
  if new.category = 'gym' then new.duration_min := null; end if;
  return new;
end $$;

create trigger activities_before_insert
  before insert on public.activities
  for each row execute function public.activities_before_insert();

-- Só o parceiro aprova ou contesta, e só nas primeiras 24 h
create function public.review_activity(p_id uuid, p_status public.activity_status) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_status = 'pending' then raise exception 'status invalido'; end if;
  update public.activities
     set status = p_status, reviewed_at = now()
   where id = p_id
     and couple_id = public.my_couple_id()
     and user_id <> auth.uid()
     and created_at > now() - interval '24 hours';
  if not found then raise exception 'sem permissao ou fora do prazo de 24 h'; end if;
end $$;

-- ============================================================
-- Coringa: 1 por temporada por pessoa, abate 1 treino ou 120 min
-- ============================================================
create function public.use_joker(p_category public.category) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_week date := public.current_week_start();
  v_season date;
begin
  if auth.uid() is null then raise exception 'nao autenticado'; end if;
  select max(season_start) into v_season
    from public.goals
   where user_id = auth.uid() and category = p_category and season_start <= v_week;
  if v_season is null or v_week > v_season + 21 then
    raise exception 'sem meta ativa nesta categoria';
  end if;
  if exists (
    select 1 from public.joker_uses
    where user_id = auth.uid() and week_start between v_season and v_season + 21
  ) then
    raise exception 'coringa da temporada ja usado';
  end if;
  insert into public.joker_uses (user_id, week_start, category)
  values (auth.uid(), v_week, p_category);
end $$;

-- ============================================================
-- Placar semanal (% da meta, teto 120% por categoria)
-- ============================================================
create view public.weekly_scores with (security_invoker = true) as
with season_weeks as (
  select g.user_id, g.category, g.weekly_target, g.season_start,
         (g.season_start + 7 * i)::date as week_start
  from public.goals g
  cross join generate_series(0, 3) as i
),
targets as (
  -- Se duas temporadas cobrem a mesma semana, vale a mais recente
  select distinct on (sw.user_id, sw.category, sw.week_start)
         sw.user_id, sw.category, sw.week_start,
         sw.weekly_target - case
           when j.user_id is null then 0
           when sw.category = 'gym' then 1
           else 120 end as target
  from season_weeks sw
  left join public.joker_uses j
    on j.user_id = sw.user_id and j.week_start = sw.week_start and j.category = sw.category
  order by sw.user_id, sw.category, sw.week_start, sw.season_start desc
),
done as (
  select user_id, category,
         date_trunc('week', created_at at time zone 'America/Sao_Paulo')::date as week_start,
         sum(case when category = 'gym' then 1 else coalesce(duration_min, 0) end)::numeric as realized
  from public.activities
  where status <> 'contested'
  group by 1, 2, 3
),
per_cat as (
  select t.user_id, t.week_start, t.category,
         least(coalesce(d.realized, 0) / nullif(t.target, 0), 1.2) as pct
  from targets t
  left join done d using (user_id, category, week_start)
)
select user_id, week_start, round(avg(pct) * 100, 2) as score
from per_cat
group by user_id, week_start;

-- ============================================================
-- Row Level Security
-- ============================================================
alter table public.couples enable row level security;
alter table public.profiles enable row level security;
alter table public.goals enable row level security;
alter table public.activities enable row level security;
alter table public.weeks enable row level security;
alter table public.joker_uses enable row level security;
alter table public.reactions enable row level security;

-- couples: só o próprio casal; criação e entrada só pelas funções
create policy "casal le o proprio casal" on public.couples
  for select to authenticated using (id = (select public.my_couple_id()));

-- profiles: a pessoa e o parceiro; cada um muda só o próprio nome
create policy "le a si e ao parceiro" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (couple_id is not null and couple_id = (select public.my_couple_id())));
create policy "muda o proprio perfil" on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- goals
create policy "casal le metas" on public.goals
  for select to authenticated using (public.is_couple_member(user_id));
create policy "cria a propria meta" on public.goals
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "muda meta de temporada futura" on public.goals
  for update to authenticated
  using (user_id = (select auth.uid()) and season_start > (select public.current_week_start()))
  with check (user_id = (select auth.uid()));
create policy "apaga meta de temporada futura" on public.goals
  for delete to authenticated
  using (user_id = (select auth.uid()) and season_start > (select public.current_week_start()));

-- activities: status só muda por review_activity
create policy "casal le atividades" on public.activities
  for select to authenticated using (couple_id = (select public.my_couple_id()));
create policy "cria a propria atividade" on public.activities
  for insert to authenticated with check (user_id = (select auth.uid()));

-- weeks
create policy "casal le semanas" on public.weeks
  for select to authenticated using (couple_id = (select public.my_couple_id()));
create policy "casal cria semana" on public.weeks
  for insert to authenticated with check (couple_id = (select public.my_couple_id()));
create policy "casal muda semana" on public.weeks
  for update to authenticated
  using (couple_id = (select public.my_couple_id()))
  with check (couple_id = (select public.my_couple_id()));

-- joker_uses: uso só por use_joker
create policy "casal le coringas" on public.joker_uses
  for select to authenticated using (public.is_couple_member(user_id));

-- reactions
create policy "casal le reacoes" on public.reactions
  for select to authenticated
  using (exists (select 1 from public.activities a where a.id = activity_id));
create policy "cria a propria reacao" on public.reactions
  for insert to authenticated
  with check (user_id = (select auth.uid())
              and exists (select 1 from public.activities a where a.id = activity_id));
create policy "muda a propria reacao" on public.reactions
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "apaga a propria reacao" on public.reactions
  for delete to authenticated using (user_id = (select auth.uid()));

-- ============================================================
-- Permissões de coluna e funções
-- ============================================================
revoke all on all tables in schema public from anon;
revoke update on public.profiles from authenticated;
grant update (display_name) on public.profiles to authenticated;
revoke update, delete on public.activities from authenticated;
revoke update, delete on public.joker_uses, public.couples from authenticated;
revoke insert on public.joker_uses, public.couples from authenticated;

revoke execute on function
  public.my_couple_id(), public.is_couple_member(uuid), public.current_week_start(),
  public.create_couple(), public.join_couple(text),
  public.review_activity(uuid, public.activity_status), public.use_joker(public.category)
  from public, anon;
grant execute on function
  public.my_couple_id(), public.is_couple_member(uuid), public.current_week_start(),
  public.create_couple(), public.join_couple(text),
  public.review_activity(uuid, public.activity_status), public.use_joker(public.category)
  to authenticated;
revoke execute on function
  public.handle_new_user(), public.goals_check_season(), public.activities_before_insert()
  from public, anon, authenticated;

-- ============================================================
-- Fotos: bucket privado, pasta {couple_id}/{user_id}/arquivo
-- ============================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('proofs', 'proofs', false, 1048576, array['image/webp', 'image/jpeg']);

create policy "casal le fotos" on storage.objects
  for select to authenticated
  using (bucket_id = 'proofs'
         and (storage.foldername(name))[1] = (select public.my_couple_id())::text);
create policy "envia foto na propria pasta" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'proofs'
              and (storage.foldername(name))[1] = (select public.my_couple_id())::text
              and (storage.foldername(name))[2] = (select auth.uid())::text);
