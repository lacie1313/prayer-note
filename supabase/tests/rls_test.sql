-- =====================================================================
-- RLS 검증 시나리오. A와 B는 파트너, C는 연결되지 않은 외부인.
-- 실패하면 즉시 예외로 중단(ON_ERROR_STOP)됩니다.
-- =====================================================================
\set ON_ERROR_STOP 1
\set QUIET 1
set client_min_messages = notice;
\pset tuples_only on
\pset format unaligned

-- ---- 테스트 헬퍼 -----------------------------------------------------
create schema test;
grant usage on schema test to anon, authenticated;

create function test.ok(cond boolean, msg text) returns void language plpgsql as $$
begin
  if cond is distinct from true then raise exception 'FAIL: %', msg; end if;
  raise notice 'PASS: %', msg;
end $$;

-- sql을 현재 역할로 실행해서 에러가 나야 통과
create function test.throws(q text, msg text) returns void language plpgsql as $$
begin
  begin
    execute q;
  exception when others then
    raise notice 'PASS: % (%)', msg, sqlerrm;
    return;
  end;
  raise exception 'FAIL: % (에러 없이 실행됨)', msg;
end $$;

-- sql을 실행하고 영향받은 행 수 반환
create function test.rows(q text) returns bigint language plpgsql as $$
declare n bigint;
begin
  execute q;
  get diagnostics n = row_count;
  return n;
end $$;

grant execute on all functions in schema test to anon, authenticated;

\set A '''11111111-1111-1111-1111-111111111111'''
\set B '''22222222-2222-2222-2222-222222222222'''
\set C '''33333333-3333-3333-3333-333333333333'''
\set as_a 'reset role; set role authenticated; select set_config(''request.jwt.claims'', ''{"sub":"11111111-1111-1111-1111-111111111111"}'', false) \\g /dev/null'
\set as_b 'reset role; set role authenticated; select set_config(''request.jwt.claims'', ''{"sub":"22222222-2222-2222-2222-222222222222"}'', false) \\g /dev/null'
\set as_c 'reset role; set role authenticated; select set_config(''request.jwt.claims'', ''{"sub":"33333333-3333-3333-3333-333333333333"}'', false) \\g /dev/null'
\set as_anon 'reset role; set role anon; select set_config(''request.jwt.claims'', '''', false) \\g /dev/null'

-- ---- 준비: 사용자 생성(트리거로 프로필/기본 습관 생성) + 파트너 연결 ----
insert into auth.users (id, email) values
  (:A, 'alice@prayer.local'), (:B, 'bob@prayer.local'), (:C, 'carol@prayer.local');
update public.profiles set partner_id = :B where id = :A;
update public.profiles set partner_id = :A where id = :B;

select test.ok((select count(*) from public.habit_settings where user_id = :A) = 5,
               '0. 새 사용자에게 기본 습관 5개 생성');
select test.ok((select username from public.profiles where id = :A) = 'alice',
               '0. 프로필 username = 이메일 앞부분');

-- ---- A가 데이터 작성 -------------------------------------------------
:as_a
insert into public.day_entries (id, user_id, date, gratitude, petitions, habits, reflection, reflection_shared) values
  ('aaaaaaaa-0000-0000-0000-000000000001', :A, current_date - 2, '["비밀 감사"]', '비밀 기도제목 긴 글', '["말씀 묵상"]', '공개한 느낀점', true),
  ('aaaaaaaa-0000-0000-0000-000000000002', :A, current_date - 1, '["감사2"]', '', '[]', '비공개 느낀점', false);
insert into public.intercessions (id, user_id, target, content, is_shared) values
  ('bbbbbbbb-0000-0000-0000-000000000001', :A, '엄마', '공개 중보기도', true),
  ('bbbbbbbb-0000-0000-0000-000000000002', :A, '동생', '비공개 중보기도', false);
select test.ok((select count(*) from public.day_entries) = 2, 'A는 자기 일기 2건을 읽음');

-- ---- 1. 친구가 내 day_entries 테이블을 직접 읽으려 할 때 --------------
:as_b
select test.ok((select count(*) from public.day_entries) = 0,
               '1. B가 day_entries 직접 조회 → A 행 0건 (공개한 날 포함)');
select test.ok((select count(*) from public.day_entries where id = 'aaaaaaaa-0000-0000-0000-000000000001') = 0,
               '1. B가 공개 느낀점이 있는 날의 행을 id로 직접 조회해도 0건');

-- ---- 2. 공개 느낀점 VIEW ---------------------------------------------
select test.ok((select count(*) from public.shared_reflections where user_id = :A) = 1,
               '2. B는 VIEW로 A의 공개 느낀점 1건만 봄');
select test.ok((select reflection from public.shared_reflections where user_id = :A) = '공개한 느낀점',
               '2. VIEW 내용은 공개한 느낀점');
select test.ok(not exists (select 1 from public.shared_reflections where reflection = '비공개 느낀점'),
               '2. 비공개 느낀점은 VIEW에도 없음');
select test.throws('select gratitude from public.shared_reflections',  '2. VIEW로 gratitude 조회 불가');
select test.throws('select petitions from public.shared_reflections',  '2. VIEW로 petitions 조회 불가');
select test.throws('select habits from public.shared_reflections',     '2. VIEW로 habits 조회 불가');
select test.throws('update public.shared_reflections set reflection = ''x''', '2. VIEW를 통한 수정 불가');

-- ---- 3. 중보기도 ------------------------------------------------------
select test.ok((select count(*) from public.intercessions where user_id = :A) = 1,
               '3. B는 A의 공개 중보기도만 봄 (1건)');
select test.ok(not exists (select 1 from public.intercessions where content = '비공개 중보기도'),
               '3. B는 A의 비공개 중보기도를 못 봄');
select test.ok(test.rows('update public.intercessions set content = ''해킹'' where user_id = ''11111111-1111-1111-1111-111111111111''') = 0,
               '3. B는 A의 중보기도 수정 불가 (0행)');
select test.ok(test.rows('delete from public.intercessions where user_id = ''11111111-1111-1111-1111-111111111111''') = 0,
               '3. B는 A의 중보기도 삭제 불가 (0행)');
select test.ok(test.rows('update public.day_entries set reflection = ''해킹''') = 0,
               '3. B는 A의 일기 수정 불가 (0행)');

-- ---- 5. 반응 ----------------------------------------------------------
select test.throws($$insert into public.reactions (target_type, target_id) values ('intercession', 'bbbbbbbb-0000-0000-0000-000000000002')$$,
                   '5. B가 A의 비공개 중보기도에 반응 → 거부');
select test.throws($$insert into public.reactions (target_type, target_id) values ('reflection', 'aaaaaaaa-0000-0000-0000-000000000002')$$,
                   '5. B가 A의 비공개 느낀점에 반응 → 거부');
insert into public.reactions (target_type, target_id) values ('intercession', 'bbbbbbbb-0000-0000-0000-000000000001');
insert into public.reactions (target_type, target_id) values ('reflection',   'aaaaaaaa-0000-0000-0000-000000000001');
select test.ok((select count(*) from public.reactions where user_id = :B) = 2,
               '5. B가 A의 공개 항목(중보기도 아멘, 느낀점 하트)에 반응 → 성공');
select test.throws($$insert into public.reactions (target_type, target_id) values ('intercession', 'bbbbbbbb-0000-0000-0000-000000000001')$$,
                   '5. 같은 항목 중복 반응 → 유니크 위반');
select test.throws($$insert into public.reactions (target_type, target_id, user_id) values ('intercession', 'bbbbbbbb-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111')$$,
                   '5. B가 A 명의로 반응 추가 → 거부');
select test.throws($$update public.reactions set target_id = gen_random_uuid()$$,
                   '5. 반응 수정 불가');

insert into public.intercessions (id, target, content, is_shared) values
  ('bbbbbbbb-0000-0000-0000-0000000000b1', '친구', 'B의 공개 기도', true);
select test.throws($$insert into public.reactions (target_type, target_id) values ('intercession', 'bbbbbbbb-0000-0000-0000-0000000000b1')$$,
                   '5. 자기 항목에 반응 → 거부');

:as_a
select test.ok((select count(*) from public.reactions where target_id = 'bbbbbbbb-0000-0000-0000-000000000001') = 1,
               '5. A는 내 중보기도에 달린 B의 아멘 수를 봄');
select test.ok(test.rows($$delete from public.reactions where user_id = '22222222-2222-2222-2222-222222222222'$$) = 0,
               '5. A는 B의 반응을 삭제할 수 없음 (0행)');
insert into public.reactions (target_type, target_id) values ('intercession', 'bbbbbbbb-0000-0000-0000-0000000000b1');

:as_b
select test.ok(test.rows($$delete from public.reactions where target_id = 'bbbbbbbb-0000-0000-0000-000000000001'$$) = 1,
               '5. B는 자기 반응을 취소(삭제)할 수 있음');
insert into public.reactions (target_type, target_id) values ('intercession', 'bbbbbbbb-0000-0000-0000-000000000001');

-- ---- 4. 공개를 끄면 즉시 사라짐 --------------------------------------
:as_a
update public.intercessions set is_shared = false where id = 'bbbbbbbb-0000-0000-0000-000000000001';
update public.day_entries set reflection_shared = false where id = 'aaaaaaaa-0000-0000-0000-000000000001';
:as_b
select test.ok((select count(*) from public.intercessions where user_id = :A) = 0,
               '4. A가 중보기도 공개를 끄면 B 화면에서 즉시 사라짐');
select test.ok((select count(*) from public.shared_reflections where user_id = :A) = 0,
               '4. A가 느낀점 공개를 끄면 B 화면에서 즉시 사라짐');
select test.ok((select count(*) from public.reactions where target_id = 'bbbbbbbb-0000-0000-0000-000000000002') = 0,
               '4. 비공개 항목에 대한 반응 없음');
select test.throws($$insert into public.reactions (target_type, target_id) values ('reflection', 'aaaaaaaa-0000-0000-0000-000000000001')$$,
                   '4. 공개를 끈 뒤에는 새 반응도 거부');
:as_a
update public.intercessions set is_shared = true where id = 'bbbbbbbb-0000-0000-0000-000000000001';
update public.day_entries set reflection_shared = true where id = 'aaaaaaaa-0000-0000-0000-000000000001';
:as_b
select test.ok((select count(*) from public.intercessions where user_id = :A) = 1,
               '4. 다시 공개하면 다시 보임');

-- ---- 6. 파트너 연결 변경 시도 ----------------------------------------
select test.throws($$update public.profiles set partner_id = '33333333-3333-3333-3333-333333333333' where id = auth.uid()$$,
                   '6. B가 자기 partner_id 변경 → 권한 오류');
select test.throws($$insert into public.profiles (id, username) values (gen_random_uuid(), 'x')$$,
                   '6. 프로필 직접 생성 불가');
select test.ok(test.rows($$update public.profiles set display_name = '밥' where id = auth.uid()$$) = 1,
               '6. 자기 display_name 수정은 가능');
select test.ok(test.rows($$update public.profiles set display_name = '해킹' where id = '11111111-1111-1111-1111-111111111111'$$) = 0,
               '6. 친구 display_name 수정 불가 (0행)');
select test.ok((select count(*) from public.profiles) = 2, '6. B는 자기와 A의 프로필만 봄');

-- ---- 7. 외부인 C / anon ----------------------------------------------
:as_c
select test.ok((select count(*) from public.intercessions) = 0,      '7. C는 A의 공개 중보기도도 못 봄');
select test.ok((select count(*) from public.shared_reflections) = 0, '7. C는 A의 공개 느낀점도 못 봄');
select test.ok((select count(*) from public.reactions) = 0,          '7. C는 반응도 못 봄');
select test.ok((select count(*) from public.profiles) = 1,           '7. C는 자기 프로필만 봄');
select test.throws($$insert into public.reactions (target_type, target_id) values ('intercession', 'bbbbbbbb-0000-0000-0000-000000000001')$$,
                   '7. C는 A의 공개 항목에 반응 불가');
reset role;
-- C가 A를 일방적으로 파트너로 지정해도(관리자 실수) 서로 연결이 아니면 무효
update public.profiles set partner_id = :A where id = :C;
:as_c
select test.ok((select count(*) from public.intercessions) = 0, '7. 일방적 partner_id만으로는 공개 항목 못 봄');

:as_anon
select test.throws('select * from public.day_entries',        '7. anon: day_entries 거부');
select test.throws('select * from public.intercessions',      '7. anon: intercessions 거부');
select test.throws('select * from public.shared_reflections', '7. anon: shared_reflections 거부');
select test.throws('select * from public.profiles',           '7. anon: profiles 거부');
select test.throws('select * from public.reactions',          '7. anon: reactions 거부');
select test.throws('select * from public.habit_settings',     '7. anon: habit_settings 거부');

-- ---- 9. 감사할 점 일부 공개 (shared_gratitude VIEW) ------------------
:as_a
update public.day_entries
  set gratitude = '["공개 감사 하나", "비밀 감사", "공개 감사 둘"]', gratitude_shared = '[0, 2, 7]'
  where id = 'aaaaaaaa-0000-0000-0000-000000000002';
:as_b
select test.ok((select items from public.shared_gratitude where id = 'aaaaaaaa-0000-0000-0000-000000000002') = '["공개 감사 하나", "공개 감사 둘"]'::jsonb,
               '9. B는 A가 공개로 고른 감사만 봄 (범위 밖 위치는 무시)');
select test.ok(not exists (select 1 from public.shared_gratitude g, jsonb_array_elements_text(g.items) t where t = '비밀 감사'),
               '9. 공개하지 않은 감사는 VIEW에 없음');
select test.ok(not exists (select 1 from public.shared_gratitude where id = 'aaaaaaaa-0000-0000-0000-000000000001'),
               '9. 감사를 하나도 공개하지 않은 날은 VIEW에 없음');
select test.throws('select gratitude from public.shared_gratitude',  '9. VIEW로 전체 gratitude 조회 불가');
select test.throws('select reflection from public.shared_gratitude', '9. VIEW로 느낀점 조회 불가');
select test.throws('select petitions from public.shared_gratitude',  '9. VIEW로 기도제목 조회 불가');
select test.ok((select count(*) from public.day_entries) = 0, '9. B는 여전히 day_entries 직접 조회 0건');
:as_a
update public.day_entries set gratitude_shared = '[]' where id = 'aaaaaaaa-0000-0000-0000-000000000002';
:as_b
select test.ok(not exists (select 1 from public.shared_gratitude where user_id = :A), '9. 공개를 모두 끄면 즉시 사라짐');
:as_c
reset role;
update public.day_entries set gratitude_shared = '[0]' where id = 'aaaaaaaa-0000-0000-0000-000000000002';
:as_c
select test.ok((select count(*) from public.shared_gratitude) = 0, '9. 외부인 C는 공개 감사도 못 봄');
:as_anon
select test.throws('select * from public.shared_gratitude', '9. anon: shared_gratitude 거부');
:as_a
select test.throws($$update public.day_entries set gratitude_shared = '["0"]' where id = 'aaaaaaaa-0000-0000-0000-000000000002'$$,
                   '9. gratitude_shared는 정수 배열만 허용');
select test.throws($$update public.day_entries set gratitude_shared = '[-1]' where id = 'aaaaaaaa-0000-0000-0000-000000000002'$$,
                   '9. 음수 위치 거부');

-- ---- 8. 쓰기 제약 -----------------------------------------------------
:as_a
select test.throws($$insert into public.day_entries (date) values (current_date + 5)$$, '8. 미래 날짜 기록 거부');
select test.throws($$insert into public.day_entries (user_id, date) values ('22222222-2222-2222-2222-222222222222', current_date)$$,
                   '8. 남의 user_id로 일기 생성 거부');
select test.throws($$insert into public.intercessions (user_id, target, content) values ('22222222-2222-2222-2222-222222222222', 'x', 'y')$$,
                   '8. 남의 user_id로 중보기도 생성 거부');
select test.throws($$update public.day_entries set user_id = '22222222-2222-2222-2222-222222222222'$$,
                   '8. 내 일기를 남에게 넘기기 거부');
select test.throws($$insert into public.day_entries (date, gratitude) values (current_date, '[{"text":"x","done":true}]')$$,
                   '8. gratitude는 문자열 배열만 허용');
select test.throws($$insert into public.habit_settings (user_id, name) values ('22222222-2222-2222-2222-222222222222', '해킹')$$,
                   '8. 남의 습관 추가 거부');
-- upsert(onConflict user_id,date) 동작 확인
insert into public.day_entries (date, gratitude) values (current_date, '["오늘 감사"]')
  on conflict (user_id, date) do update set gratitude = excluded.gratitude;
insert into public.day_entries (date, gratitude) values (current_date, '["수정된 감사"]')
  on conflict (user_id, date) do update set gratitude = excluded.gratitude;
select test.ok((select gratitude->>0 from public.day_entries where date = current_date) = '수정된 감사',
               '8. 하루 1건 upsert 동작');
update public.day_entries set petitions = repeat('기도제목 ', 20000), reflection = repeat('느낀점 ', 20000) where date = current_date;
select test.ok((select length(petitions) >= 100000 and length(reflection) >= 80000 from public.day_entries where date = current_date),
               '8. 기도제목·느낀점은 글자 수 제한 없이 저장');
-- 항목 삭제 시 반응 정리
delete from public.intercessions where id = 'bbbbbbbb-0000-0000-0000-000000000001';
reset role;
select test.ok(not exists (select 1 from public.reactions where target_id = 'bbbbbbbb-0000-0000-0000-000000000001'),
               '8. 중보기도 삭제 시 달린 반응도 삭제');

\echo
\echo '모든 RLS 시나리오 통과 ✔'
