-- =====================================================================
-- 하루 기도 노트 — 감사할 점 "일부만" 친구에게 공개
-- 0001_init.sql을 실행한 뒤, Supabase SQL Editor에서 한 번 실행하세요.
-- 기존 기록은 그대로 두고(모두 비공개) 칸 하나와 VIEW 하나만 추가합니다.
-- =====================================================================

-- jsonb가 "0 이상의 정수만 담긴 배열"인지 검사
create or replace function public.is_index_array(j jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select jsonb_typeof(j) = 'array'
     and not exists (
       select 1 from jsonb_array_elements(j) e
       where jsonb_typeof(e) <> 'number' or e::text !~ '^[0-9]+$'
     );
$$;

-- gratitude 배열 중 친구에게 공개할 항목의 위치(0부터) 목록. 기본은 비공개.
alter table public.day_entries
  add column if not exists gratitude_shared jsonb not null default '[]'::jsonb;

alter table public.day_entries
  drop constraint if exists day_entries_gratitude_shared_idx;
alter table public.day_entries
  add constraint day_entries_gratitude_shared_idx check (public.is_index_array(gratitude_shared));

-- ---------------------------------------------------------------------
-- 파트너용 공개 감사 VIEW
-- 공개로 고른 감사 문장만 items(문자열 배열)로 노출. 다른 감사·기도제목·습관·
-- 느낀점 컬럼은 이 뷰에 존재하지 않는다. (shared_reflections와 같은 방식)
-- ---------------------------------------------------------------------
create or replace view public.shared_gratitude
with (security_invoker = false, security_barrier = true)
as
  select d.id, d.user_id, d.date, g.items, d.updated_at
  from public.day_entries d
  cross join lateral (
    select jsonb_agg(d.gratitude -> s.i order by s.i) as items
    from (
      select distinct (x.v)::int as i
      from jsonb_array_elements_text(d.gratitude_shared) as x(v)
    ) s
    where s.i < jsonb_array_length(d.gratitude)
      and btrim(d.gratitude ->> s.i) <> ''
  ) g
  where g.items is not null
    and auth.uid() is not null
    and (d.user_id = auth.uid() or d.user_id = public.my_partner_id());

revoke all on public.shared_gratitude from anon, authenticated;
grant select on public.shared_gratitude to authenticated;
