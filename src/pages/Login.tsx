import { useState, type FormEvent } from 'react'
import { HeartStamp } from '../components/HeartStamp'
import { normalizeUsername, signIn, validateUsername } from '../lib/auth'

/** 원인별로 알기 쉬운 안내 (괄호 안의 원문은 문제를 찾을 때 도움이 됨) */
function describeError(error: { message: string; status?: number; code?: string }) {
  const m = error.message || ''
  if (/invalid login credentials/i.test(m)) return '아이디 또는 비밀번호가 맞지 않아요'
  if (/email not confirmed/i.test(m)) return '계정 확인이 안 됐어요. Supabase에서 사용자를 Auto Confirm으로 만들었는지 확인해 주세요'
  if (/api key|apikey|jwt/i.test(m) || error.status === 401)
    return `앱 설정(Supabase 키)이 맞지 않아요. Vercel 환경변수를 확인해 주세요 (${m})`
  if (/fetch|network|load failed/i.test(m) || error.status === 0)
    return '서버에 연결하지 못했어요. 인터넷 연결이나 Vercel의 Supabase 주소를 확인해 주세요'
  return `로그인하지 못했어요 (${error.status ?? ''} ${m})`.replace('( ', '(')
}

export default function Login() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const v = validateUsername(username)
    if (v) return setError(v)
    if (!password) return setError('비밀번호를 입력해 주세요')
    setBusy(true)
    setError(null)
    const { error } = await signIn(username, password)
    setBusy(false)
    if (error) setError(describeError(error))
  }

  const idError = username && validateUsername(username)


  return (
    <div className="min-h-[100dvh] flex flex-col justify-center pt-safe pb-safe px-safe">
      <form onSubmit={submit} className="w-full max-w-[400px] mx-auto" noValidate>
        <div className="flex flex-col items-center mb-8">
          <HeartStamp size={64} tilt={-6} />
          <h1 className="mt-3 text-[28px] font-bold tracking-[-0.02em]">하루 기도 노트</h1>
          <p className="mt-1 text-[15px] text-ink-2">오늘의 감사와 기도를 적어요</p>
        </div>

        <div className="group-card">
          <label className="group-row">
            <span className="w-[72px] shrink-0 text-[16px]">아이디</span>
            <input
              className="field"
              value={username}
              onChange={(e) => setUsername(e.target.value.toLowerCase())}
              onBlur={() => setUsername(normalizeUsername(username))}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              autoComplete="username"
              inputMode="text"
              placeholder="영문 소문자·숫자·_"
              aria-invalid={Boolean(idError)}
              aria-describedby="login-error"
            />
          </label>
          <label className="group-row">
            <span className="w-[72px] shrink-0 text-[16px]">비밀번호</span>
            <input
              className="field"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              placeholder="비밀번호"
              aria-describedby="login-error"
            />
          </label>
        </div>

        <p id="login-error" role="alert" className="min-h-[40px] px-4 pt-2 text-[13px] text-danger">
          {error ?? idError ?? ''}
        </p>

        <button type="submit" className="btn-primary" disabled={busy}>
          {busy ? '로그인 중…' : '로그인'}
        </button>
      </form>
    </div>
  )
}
