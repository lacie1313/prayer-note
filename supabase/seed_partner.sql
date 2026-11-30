-- =====================================================================
-- 두 계정을 서로 파트너로 연결합니다.
-- 아래 'my_id', 'friend_id'를 실제 아이디(로그인할 때 쓰는 값)로 바꾸고
-- Supabase SQL Editor에서 실행하세요.
-- =====================================================================
do $$
declare
  a_name text := 'my_id';      -- ← 내 아이디
  b_name text := 'friend_id';  -- ← 친구 아이디
  a uuid;
  b uuid;
begin
  select id into a from public.profiles where username = lower(a_name);
  select id into b from public.profiles where username = lower(b_name);
  if a is null or b is null then
    raise exception '프로필을 찾을 수 없습니다: % / %  (Authentication에서 사용자를 먼저 만들었는지 확인하세요)', a_name, b_name;
  end if;
  update public.profiles set partner_id = b where id = a;
  update public.profiles set partner_id = a where id = b;
  raise notice '연결 완료: % <-> %', a_name, b_name;
end $$;

-- 확인
select username, (select username from public.profiles q where q.id = p.partner_id) as partner
from public.profiles p;
