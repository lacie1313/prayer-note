import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Download, KeyRound, LogOut } from 'lucide-react'
import { Page } from '../components/Page'
import { BottomSheet } from '../components/BottomSheet'
import { supabase } from '../lib/supabase'
import { partnerName, useAuth } from '../hooks/useAuth'
import { toEmail, usernameFromEmail } from '../lib/auth'
import { exportMyData } from '../lib/export'

export default function Settings() {
  const { uid, session, profile, partner } = useAuth()
  const navigate = useNavigate()
  const [pwOpen, setPwOpen] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [exporting, setExporting] = useState(false)
  const username = profile?.username ?? usernameFromEmail(session?.user.email)

  async function doExport() {
    setExporting(true)
    try {
      await exportMyData(uid)
      setMsg('내 기록을 JSON 파일로 저장했어요')
    } catch {
      setMsg('내보내지 못했어요. 다시 시도해 주세요')
    }
    setExporting(false)
  }

  return (
    <Page
      title="설정"
      leading={
        <button className="btn-text flex items-center" onClick={() => (history.length > 1 ? navigate(-1) : navigate('/today'))}>
          <ChevronLeft size={24} aria-hidden="true" />뒤로
        </button>
      }
    >
      <h2 className="section-label">계정</h2>
      <div className="group-card">
        <div className="group-row">
          <span className="flex-1 text-[16px]">아이디</span>
          <span className="text-[16px] text-ink-2">{username}</span>
        </div>
        <div className="group-row">
          <span className="flex-1 text-[16px]">함께하는 친구</span>
          <span className="text-[16px] text-ink-2">{partner ? partnerName(partner) : '연결 안 됨'}</span>
        </div>
      </div>

      <h2 className="section-label">보안과 데이터</h2>
      <div className="group-card">
        <button className="group-row w-full text-left" onClick={() => setPwOpen(true)}>
          <KeyRound size={20} className="text-deep-rose" aria-hidden="true" />
          <span className="flex-1 text-[16px]">비밀번호 변경</span>
          <ChevronRight size={18} className="text-ink-2" aria-hidden="true" />
        </button>
        <button className="group-row w-full text-left disabled:opacity-50" onClick={doExport} disabled={exporting}>
          <Download size={20} className="text-deep-rose" aria-hidden="true" />
          <span className="flex-1 text-[16px]">{exporting ? '내보내는 중…' : '내 기록 내보내기 (JSON)'}</span>
        </button>
      </div>
      <p className="px-4 pt-2 text-[13px] text-ink-2 min-h-[20px]" role="status">{msg ?? ''}</p>

      <div className="group-card mt-4">
        <button className="group-row w-full justify-center text-danger text-[16px]" onClick={() => supabase.auth.signOut()}>
          <LogOut size={18} aria-hidden="true" />로그아웃
        </button>
      </div>

      <PasswordSheet
        open={pwOpen}
        username={username}
        onClose={() => setPwOpen(false)}
        onDone={() => {
          setPwOpen(false)
          setMsg('비밀번호를 바꿨어요')
        }}
      />
    </Page>
  )
}

function PasswordSheet({ open, username, onClose, onDone }: { open: boolean; username: string; onClose: () => void; onDone: () => void }) {
  const [cur, setCur] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const reset = () => {
    setCur('')
    setNext('')
    setAgain('')
    setError(null)
  }

  async function submit() {
    if (next.length < 6) return setError('새 비밀번호는 6자 이상이어야 해요')
    if (next !== again) return setError('새 비밀번호가 서로 달라요')
    setBusy(true)
    // 현재 비밀번호 확인
    const check = await supabase.auth.signInWithPassword({ email: toEmail(username), password: cur })
    if (check.error) {
      setBusy(false)
      return setError('현재 비밀번호가 맞지 않아요')
    }
    const { error } = await supabase.auth.updateUser({ password: next })
    setBusy(false)
    if (error) return setError('바꾸지 못했어요. 다른 비밀번호로 시도해 주세요')
    reset()
    onDone()
  }

  const fields: [string, string, (v: string) => void, string][] = [
    ['현재', cur, setCur, 'current-password'],
    ['새 비밀번호', next, setNext, 'new-password'],
    ['한 번 더', again, setAgain, 'new-password'],
  ]

  return (
    <BottomSheet
      open={open}
      title="비밀번호 변경"
      onClose={() => {
        reset()
        onClose()
      }}
      action={{ label: busy ? '변경 중' : '변경', onClick: submit, disabled: busy || !cur || !next || !again }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
      >
        <input type="text" autoComplete="username" value={username} readOnly hidden />
        <div className="group-card mt-2">
          {fields.map(([label, value, set, ac]) => (
            <label key={label} className="group-row">
              <span className="w-[92px] shrink-0 text-[16px]">{label}</span>
              <input className="field" type="password" value={value} onChange={(e) => set(e.target.value)} autoComplete={ac} aria-label={label === '현재' ? '현재 비밀번호' : label} />
            </label>
          ))}
        </div>
        <p className="px-4 pt-2 text-[13px] text-danger min-h-[20px]" role="alert">{error ?? ''}</p>
        <button type="submit" hidden />
      </form>
    </BottomSheet>
  )
}
