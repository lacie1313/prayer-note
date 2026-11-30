-- =====================================================================
-- 하루 기도 노트 — 초기 스키마 / RLS
-- Supabase SQL Editor에서 그대로 한 번 실행하면 됩니다.
-- 권한은 모두 RLS 정책, 컬럼 GRANT, VIEW로 강제합니다.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. 테이블
-- ---------------------------------------------------------------------

create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  username     text not null unique,
  display_name text,
  partner_id   uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  constraint profiles_partner_not_self check (partner_id is null or partner_id <> id)
);

-- jsonb가 "문자열만 담긴 배열"인지 검사 (CHECK 제약용)
create or replace function public.is_text_array(j jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select jsonb_typeof(j) = 'array'
     and not exists (
       select 1 from jsonb_array_elements(j) e where jsonb_typeof(e) <> 'string'
     );
$$;

create table public.day_entries (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  date              date not null,
  gratitude         jsonb not null default '[]'::jsonb, -- 감사할 점들: 문자열 배열
  petitions         text not null default '',           -- 기도제목: 자유 형식 긴 글 (글자 수 제한 없음)
  habits            jsonb not null default '[]'::jsonb, -- 그날 체크한 습관 이름 배열
  reflection        text not null default '',           -- 느낀점: 글자 수 제한 없음
  reflection_shared boolean not null default false,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint day_entries_user_date_key unique (user_id, date),
  constraint day_entries_gratitude_array check (public.is_text_array(gratitude)),
  constraint day_entries_habits_array    check (public.is_text_array(habits))
);

create table public.intercessions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  target     text not null default '',
  content    text not null default '',
  is_shared  boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index intercessions_user_created_idx on public.intercessions (user_id, created_at desc);

create table public.reactions (
  id          uuid primary key default gen_random_uuid(),
  target_type text not null check (target_type in ('intercession', 'reflection')),
  target_id   uuid not null,
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  constraint reactions_unique unique (target_type, target_id, user_id)
);
create index reactions_target_idx on public.reactions (target_type, target_id);

create table public.habit_settings (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name       text not null check (length(btrim(name)) > 0),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  constraint habit_settings_user_name_key unique (user_id, name)
);

-- ---------------------------------------------------------------------
-- 2. 헬퍼 함수 (SECURITY DEFINER: RLS 정책 안에서 재귀 없이 쓰기 위함)
-- ---------------------------------------------------------------------

-- 서로가 서로를 partner_id로 가리킬 때만 파트너로 인정. 아니면 null.
create or replace function public.my_partner_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.partner_id
  from public.profiles p
  join public.profiles q on q.id = p.partner_id and q.partner_id = p.id
  where p.id = auth.uid();
$$;

-- 반응을 달 수 있는 대상인가: "파트너의 공개 항목"일 때만 true
create or replace function public.can_react(t_type text, t_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case t_type
    when 'intercession' then exists (
      select 1 from public.intercessions i
      where i.id = t_id and i.is_shared and i.user_id = public.my_partner_id())
    when 'reflection' then exists (
      select 1 from public.day_entries d
      where d.id = t_id and d.reflection_shared and btrim(d.reflection) <> ''
        and d.user_id = public.my_partner_id())
    else false
  end;
$$;

-- 대상 항목이 내 것인가 (내 항목에 달린 친구 반응을 볼 수 있게)
create or replace function public.owns_target(t_type text, t_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case t_type
    when 'intercession' then exists (
      select 1 from public.intercessions i where i.id = t_id and i.user_id = auth.uid())
    when 'reflection' then exists (
      select 1 from public.day_entries d where d.id = t_id and d.user_id = auth.uid())
    else false
  end;
$$;

revoke all on function public.my_partner_id()          from public, anon;
revoke all on function public.can_react(text, uuid)    from public, anon;
revoke all on function public.owns_target(text, uuid)  from public, anon;
grant execute on function public.my_partner_id()         to authenticated;
grant execute on function public.can_react(text, uuid)   to authenticated;
grant execute on function public.owns_target(text, uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 3. 트리거
-- ---------------------------------------------------------------------

-- updated_at 자동 갱신
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger day_entries_touch before update on public.day_entries
  for each row execute function public.touch_updated_at();
create trigger intercessions_touch before update on public.intercessions
  for each row execute function public.touch_updated_at();

-- 미래 날짜 기록 금지 (한국 시간이 UTC보다 빠르므로 하루 여유)
create or replace function public.day_entries_no_future()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.date > current_date + 1 then
    raise exception '미래 날짜에는 기록할 수 없습니다' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger day_entries_no_future before insert or update on public.day_entries
  for each row execute function public.day_entries_no_future();

-- 대상 항목이 삭제되면 달려 있던 반응도 삭제 (친구의 반응이므로 DEFINER 필요)
create or replace function public.cleanup_reactions()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.reactions
  where target_id = old.id
    and target_type = case tg_table_name when 'intercessions' then 'intercession' else 'reflection' end;
  return old;
end;
$$;

create trigger intercessions_cleanup after delete on public.intercessions
  for each row execute function public.cleanup_reactions();
create trigger day_entries_cleanup after delete on public.day_entries
  for each row execute function public.cleanup_reactions();

-- 새 사용자(대시보드에서 생성) → 프로필 + 기본 습관 자동 생성
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  uname text := lower(split_part(coalesce(new.email, new.id::text), '@', 1));
begin
  insert into public.profiles (id, username, display_name)
  values (new.id, uname, uname)
  on conflict (id) do nothing;

  insert into public.habit_settings (user_id, name, sort_order)
  select new.id, h.name, h.ord
  from unnest(array['말씀 묵상', '위클릭', '강의듣기', '아침기도', '오늘은 예배날'])
       with ordinality as h(name, ord)
  on conflict do nothing;

  return new;
end;
$$;

revoke all on function public.handle_new_user()   from public, anon, authenticated;
revoke all on function public.cleanup_reactions() from public, anon, authenticated;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- 4. Row Level Security
-- ---------------------------------------------------------------------

alter table public.profiles       enable row level security;
alter table public.day_entries    enable row level security;
alter table public.intercessions  enable row level security;
alter table public.reactions      enable row level security;
alter table public.habit_settings enable row level security;

-- profiles: 본인과 (서로 연결된) 파트너만 조회. 본인은 display_name만 수정.
create policy profiles_select on public.profiles
  for select to authenticated
  using (id = auth.uid() or id = public.my_partner_id());

create policy profiles_update_self on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- day_entries: 본인만. 파트너 정책은 일부러 없음 → 공개 느낀점은 VIEW로만.
create policy day_entries_select_own on public.day_entries
  for select to authenticated using (user_id = auth.uid());
create policy day_entries_insert_own on public.day_entries
  for insert to authenticated with check (user_id = auth.uid());
create policy day_entries_update_own on public.day_entries
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy day_entries_delete_own on public.day_entries
  for delete to authenticated using (user_id = auth.uid());

-- intercessions: 본인 전체 권한, 파트너는 공개된 행 조회만
create policy intercessions_select on public.intercessions
  for select to authenticated
  using (user_id = auth.uid() or (is_shared and user_id = public.my_partner_id()));
create policy intercessions_insert_own on public.intercessions
  for insert to authenticated with check (user_id = auth.uid());
create policy intercessions_update_own on public.intercessions
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy intercessions_delete_own on public.intercessions
  for delete to authenticated using (user_id = auth.uid());

-- habit_settings: 본인만
create policy habit_settings_all_own on public.habit_settings
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- reactions: 내 반응 + 내 항목에 달린 파트너 반응 조회 / 파트너 공개 항목에만 추가 / 내 것만 삭제
create policy reactions_select on public.reactions
  for select to authenticated
  using (
    user_id = auth.uid()
    or (user_id = public.my_partner_id() and public.owns_target(target_type, target_id))
  );
create policy reactions_insert on public.reactions
  for insert to authenticated
  with check (user_id = auth.uid() and public.can_react(target_type, target_id));
create policy reactions_delete_own on public.reactions
  for delete to authenticated using (user_id = auth.uid());

-- ---------------------------------------------------------------------
-- 5. 파트너용 공개 느낀점 VIEW
--    소유자 권한으로 실행(security_invoker = false)되어 day_entries의 RLS를
--    우회하지만, 노출 컬럼을 느낀점으로 한정하고 행은 WHERE로 직접 제한한다.
--    감사기도/기도제목/습관 컬럼은 이 뷰에 존재하지 않는다.
-- ---------------------------------------------------------------------

create view public.shared_reflections
with (security_invoker = false, security_barrier = true)
as
  select d.id, d.user_id, d.date, d.reflection, d.updated_at
  from public.day_entries d
  where d.reflection_shared
    and btrim(d.reflection) <> ''
    and auth.uid() is not null
    and (d.user_id = auth.uid() or d.user_id = public.my_partner_id());

-- ---------------------------------------------------------------------
-- 6. GRANT (Supabase 기본 권한을 걷어내고 필요한 것만 부여)
-- ---------------------------------------------------------------------

revoke all on public.profiles, public.day_entries, public.intercessions,
              public.reactions, public.habit_settings, public.shared_reflections
  from anon, authenticated;

grant select                         on public.profiles       to authenticated;
grant update (display_name)          on public.profiles       to authenticated;
grant select, insert, update, delete on public.day_entries    to authenticated;
grant select, insert, update, delete on public.intercessions  to authenticated;
grant select, insert, update, delete on public.habit_settings to authenticated;
grant select, insert, delete         on public.reactions      to authenticated;
grant select                         on public.shared_reflections to authenticated;
