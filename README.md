# 하루 기도 노트

나와 친구 둘이 매일 쓰는 모바일 우선 기도 기록 웹앱입니다.
감사할 점들, 오늘의 기도제목, 신앙 습관, 오늘의 느낀점을 기록하고
**중보기도 제목, 감사할 점, 느낀점 중 내가 공개를 켠 것만** 친구에게 보입니다. 나머지는 모두 나만 봅니다.

- Vite + React + TypeScript + Tailwind CSS
- Supabase (아이디/비밀번호 로그인, Postgres, Row Level Security)
- Vercel 배포, PWA(홈 화면에 추가)

---

## 1. Supabase 프로젝트 만들기

1. <https://supabase.com> 에서 **New project**를 만듭니다. (Region은 `Northeast Asia (Seoul)` 추천)
2. 프로젝트가 준비되면 왼쪽 메뉴 **SQL Editor** → **New query**를 엽니다.
3. 이 저장소의 `supabase/migrations/` 폴더에 있는 SQL 파일을 **번호 순서대로** 하나씩 실행합니다.
   각 파일 내용을 **전부** 붙여넣고 **Run**을 누릅니다.
   - `0001_init.sql`: 테이블 5개(profiles, day_entries, intercessions, reactions, habit_settings),
     RLS 정책, 친구용 공개 느낀점 VIEW(`shared_reflections`), 권한 설정
   - `0002_shared_gratitude.sql`: 감사할 점을 항목별로 골라 공개하는 기능(`gratitude_shared` 칸, `shared_gratitude` VIEW)
   - 나중에 새 번호 파일이 추가되면 그 파일만 추가로 실행하면 됩니다.

## 2. 신규 가입 막기

계정은 대시보드에서 직접 만들기 때문에 누구나 가입하는 기능은 꺼 둡니다.

- **Authentication → Sign In / Providers**(예전 화면에서는 Authentication → Settings)
  - **Allow new users to sign up** 를 **끕니다.**
  - **Email** 제공자는 켜진 상태로 둡니다(아이디가 내부적으로 이메일 형식이라 필요합니다).
  - "Confirm email"은 아래에서 Auto Confirm으로 만들 것이라 상관없습니다.

> 혹시 가입이 열려 있더라도, 새로 생긴 계정은 파트너로 연결되지 않으므로 아무의 기록도 볼 수 없습니다.

## 3. 사용자 2명 만들기

앱 화면에서는 "아이디"만 입력하지만, 내부적으로는 `아이디@prayer.local` 이메일로 저장됩니다.

1. **Authentication → Users → Add user → Create new user**
2. 입력
   - Email: `내아이디@prayer.local` (아이디는 **영문 소문자·숫자·밑줄(_)** 만)
   - Password: 6자 이상
   - **Auto Confirm User** 체크 ✅
3. 친구 계정도 같은 방법으로 하나 더 만듭니다. (예: `gayeon@prayer.local`, `jieun@prayer.local`)

계정을 만들면 트리거가 자동으로 프로필과 기본 신앙 습관 5개
(말씀 묵상 · 위클릭 · 강의듣기 · 아침기도 · 오늘은 예배날)를 만들어 줍니다.

## 4. 친구(파트너) 연결

1. `supabase/seed_partner.sql`을 열어 위쪽 두 줄을 실제 아이디로 바꿉니다.
   ```sql
   a_name text := 'gayeon';   -- ← 내 아이디
   b_name text := 'jieun';    -- ← 친구 아이디
   ```
2. SQL Editor에 붙여넣고 **Run**. 마지막 결과 표에 두 사람이 서로를 partner로 가리키면 완료입니다.

- 두 사람이 **서로** 상대를 가리킬 때만 연결로 인정됩니다. (한쪽만 설정되면 아무것도 공유되지 않음)
- 사용자는 앱에서 연결을 바꿀 수 없습니다. 연결은 이 SQL로만 합니다.
- 같은 사이트를 여러 쌍이 각자 쓸 수 있습니다(A↔B, C↔D). 다른 쌍의 글은 서로 보이지 않습니다.
  공유는 1:1이며, 세 명 이상이 한 그룹으로 보는 기능은 없습니다.

## 5. 환경변수

**Project Settings → API**(또는 **API Keys**)에서 두 값을 복사합니다.

| 변수 | 값 |
|---|---|
| `VITE_SUPABASE_URL` | Project URL (`https://xxxx.supabase.co`) |
| `VITE_SUPABASE_ANON_KEY` | `anon` `public` 키 (새 화면에서는 **Publishable key**) |

```bash
cp .env.example .env.local
```

`.env.local`에 값을 채웁니다.

> ⚠️ **service_role(또는 Secret) 키는 절대 넣지 마세요.** 프론트엔드에는 anon 키만 씁니다.
> anon 키는 공개되어도 괜찮도록 설계되어 있고, 모든 권한은 DB의 RLS가 강제합니다.

## 6. 로컬에서 실행

```bash
npm install
```

```bash
npm run dev
```

휴대폰에서 확인하려면 `npm run dev -- --host` 후 같은 와이파이에서 표시된 주소로 접속합니다.

## 7. Vercel 배포

1. 이 폴더를 GitHub 저장소에 올립니다.
2. <https://vercel.com/new> 에서 저장소를 Import → Framework Preset **Vite** (자동 감지)
3. **Environment Variables**에 `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` 추가
4. **Deploy**. `vercel.json`이 SPA 경로(`/today/2026-11-30` 등)를 `index.html`로 연결해 줍니다.

## 8. 홈 화면에 추가 (PWA)

- **iPhone (Safari)**: 공유 버튼 → **홈 화면에 추가**
- **Android (Chrome)**: 메뉴 ⋮ → **앱 설치** 또는 **홈 화면에 추가**

---

## 비밀번호를 잊었을 때

비밀번호 찾기 화면은 없습니다(가짜 이메일이라 메일을 받을 수 없음). 관리자가 SQL Editor에서 바꿔 줍니다.

```sql
update auth.users
set encrypted_password = extensions.crypt('새비밀번호', extensions.gen_salt('bf'))
where email = '아이디@prayer.local';
```

로그인한 상태라면 앱의 **설정 → 비밀번호 변경**에서 직접 바꿀 수 있습니다.

---

## 데이터와 프라이버시

| 테이블 | 내용 | 친구가 볼 수 있는 것 |
|---|---|---|
| `profiles` | 아이디, 표시 이름, `partner_id` | 서로 연결된 친구의 아이디·이름만 |
| `day_entries` | 날짜별 1건: `gratitude`(문자열 배열), `gratitude_shared`(공개할 감사의 위치 배열), `petitions`(긴 글), `habits`(체크한 습관 이름 배열), `reflection`, `reflection_shared` | **테이블 직접 조회 불가.** 공개로 고른 **감사 문장만** `shared_gratitude` VIEW로, `reflection_shared = true`인 날의 **느낀점만** `shared_reflections` VIEW로 |
| `intercessions` | 대상, 내용, `is_shared`(기본 false) | `is_shared = true`인 행만 읽기. 수정·삭제 불가 |
| `reactions` | 아멘(중보기도)·하트(느낀점) | 내 항목에 달린 친구 반응 수. 친구의 **공개 항목에만** 달 수 있음 |
| `habit_settings` | 내 습관 목록 | 볼 수 없음 |

- 모든 권한은 화면이 아니라 **RLS 정책 + 컬럼 권한 + VIEW**로 강제됩니다.
- 공개를 끄면 정책 조건에서 바로 빠지므로 친구 화면에서 즉시 사라집니다(친구 앱은 화면에 돌아올 때마다 새로 불러옴).
- `shared_reflections` VIEW에는 `id, user_id, date, reflection, updated_at` 다섯 컬럼만 있습니다.
- `shared_gratitude` VIEW에는 `id, user_id, date, items, updated_at`만 있고, `items`에는 공개로 고른 감사 문장만 들어갑니다.
- 두 VIEW 모두 기도제목·습관·비공개 감사 컬럼이 존재하지 않으므로 어떤 방법으로도 친구에게 노출되지 않습니다.
- Supabase 대시보드의 Security Advisor가 이 VIEW에 **"Security Definer View"** 경고를 띄울 수 있습니다(두 VIEW 모두).
  VIEW가 원본 테이블의 RLS(본인만 조회) 대신 **VIEW 안의 WHERE 조건**(공개된 느낀점 + 나 또는 서로 연결된 친구)으로
  행을 거르도록 의도적으로 만든 것이며, 로그인하지 않은 사용자(anon)는 VIEW 권한 자체가 없습니다.
- 설정 → **내 기록 내보내기**로 내 모든 기록을 JSON 파일로 받을 수 있습니다.

### RLS 테스트

Postgres 16이 설치된 환경에서 임시 DB를 띄워 마이그레이션과 70개 시나리오를 검증합니다.
(친구가 내 비공개 중보기도나 일기 컬럼을 읽으려 할 때, 남의 이름으로 반응을 달 때, 공개를 끈 직후 등)

```bash
npm run test:rls
```

---

## 폴더 구조

```
supabase/
  migrations/0001_init.sql   스키마 · RLS · VIEW · 권한
  migrations/0002_shared_gratitude.sql  감사 항목별 공개
  seed_partner.sql           두 계정 서로 연결
  tests/                     RLS 시나리오 테스트 (로컬 Postgres + auth 목업)
src/
  pages/      Login, Today(오늘), Intercessions(중보기도), Together(함께), History(기록), Settings
  components/ Page(큰 제목 헤더), TabBar, Switch, SegmentedControl, BottomSheet,
              AutoTextarea, HeartStamp(SVG 하트 도장), ConfirmDelete, SaveStatus
  lib/        supabase 클라이언트, 아이디→내부 이메일 변환, 날짜, 내보내기, 도장 표시 기록
  styles/     컬러 토큰(CSS 변수, 라이트/다크)
public/       favicon, PWA 아이콘
scripts/make-icons.mjs       아이콘 PNG 재생성 (Playwright 필요)
```

## 앱 동작 메모

- **오늘**: 입력 후 0.7초가 지나면 자동 저장됩니다. 그날 처음으로 무언가 기록되면 하트 도장과
  "오늘도 기록했어요 ♡"가 한 번 나타납니다. 미래 날짜로는 이동할 수 없고 지난 날짜는 보충해서 쓸 수 있습니다.
  감사할 점들은 빈 칸을 저장하지 않으며, 기도제목과 느낀점은 글자 수 제한 없이 자유롭게 씁니다.
  감사할 점은 칸마다 오른쪽의 **나만 / 공개** 버튼으로 친구에게 보여줄 항목을 고를 수 있습니다(기본은 나만).
- **기록**: 무언가 기록한 날에는 날짜마다 기울기가 정해진 하트 도장이 찍힙니다.
  새로 찍힌 날만 처음 한 번 "꾹" 애니메이션이 나오고, 기기에서 동작 줄이기를 켜 두었다면 애니메이션 없이 보입니다.
  기록이 없는 날은 빈 칸 그대로 둡니다.
