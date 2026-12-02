import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Heart, Lock, MinusCircle, Plus, Users } from 'lucide-react'
import { Page } from '../components/Page'
import { SettingsButton } from '../components/SettingsButton'
import { AutoTextarea } from '../components/AutoTextarea'
import { Switch } from '../components/Switch'
import { SaveStatus, type SaveState } from '../components/SaveStatus'
import { HeartStamp } from '../components/HeartStamp'
import { BottomSheet } from '../components/BottomSheet'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth'
import { addDays, formatLong, isValidISO, tiltFor, todayISO } from '../lib/date'
import { hasContent, type HabitSetting } from '../lib/types'
import { claimToast } from '../lib/stamp'

interface Draft {
  gratitude: string[]
  /** 칸별 "친구에게 공개" 여부 (gratitude와 같은 길이) */
  gratitudeShared: boolean[]
  petitions: string
  habits: string[]
  reflection: string
  reflection_shared: boolean
}

const MIN_SLOTS = 3
const emptyDraft = (): Draft => ({ gratitude: ['', '', ''], gratitudeShared: [false, false, false], petitions: '', habits: [], reflection: '', reflection_shared: false })
const pad = <T,>(arr: T[], fill: T) => [...arr, ...Array<T>(Math.max(0, MIN_SLOTS - arr.length)).fill(fill)]

export default function Today() {
  const { date: param } = useParams()
  const today = todayISO()
  if (param && (!isValidISO(param) || param > today)) return <Navigate to="/today" replace />
  return <TodayInner key={param ?? today} date={param ?? today} today={today} />
}

function TodayInner({ date, today }: { date: string; today: string }) {
  const { uid } = useAuth()
  const navigate = useNavigate()
  const [draft, setDraft] = useState<Draft>(emptyDraft)
  const [loaded, setLoaded] = useState(false)
  const [saveState, setSaveState] = useState<SaveState>('idle')
  const [habitList, setHabitList] = useState<HabitSetting[]>([])
  const [friendHearts, setFriendHearts] = useState(0)
  const [toast, setToast] = useState(false)
  const [editHabits, setEditHabits] = useState(false)
  const [focusIdx, setFocusIdx] = useState<number | null>(null)
  const slotRefs = useRef<(HTMLTextAreaElement | null)[]>([])

  // 자동 저장용 refs
  const draftRef = useRef(draft)
  const dirty = useRef(false)
  const existed = useRef(false)
  const hadContent = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout>>()
  const chain = useRef<Promise<void>>(Promise.resolve())
  const alive = useRef(true)

  // ---- 불러오기 ----
  useEffect(() => {
    alive.current = true
    let cancel = false
    ;(async () => {
      const [{ data: entry }, { data: habits }] = await Promise.all([
        supabase.from('day_entries').select('id, gratitude, gratitude_shared, petitions, habits, reflection, reflection_shared').eq('user_id', uid).eq('date', date).maybeSingle(),
        supabase.from('habit_settings').select('id, name, sort_order').eq('user_id', uid).order('sort_order').order('created_at'),
      ])
      if (cancel) return
      setHabitList(habits ?? [])
      if (entry) {
        const g: string[] = entry.gratitude ?? []
        const sharedIdx: number[] = entry.gratitude_shared ?? []
        const d: Draft = {
          gratitude: pad(g, ''),
          gratitudeShared: pad(g.map((_, i) => sharedIdx.includes(i)), false),
          petitions: entry.petitions ?? '',
          habits: entry.habits ?? [],
          reflection: entry.reflection ?? '',
          reflection_shared: entry.reflection_shared,
        }
        draftRef.current = d
        setDraft(d)
        existed.current = true
        hadContent.current = hasContent(d)
        const { count } = await supabase
          .from('reactions')
          .select('id', { count: 'exact', head: true })
          .eq('target_type', 'reflection')
          .eq('target_id', entry.id)
          .neq('user_id', uid)
        if (!cancel) setFriendHearts(count ?? 0)
      }
      setLoaded(true)
    })()
    return () => {
      cancel = true
    }
  }, [uid, date])

  // ---- 저장 ----
  const flush = useCallback(() => {
    clearTimeout(timer.current)
    if (!dirty.current) return chain.current
    dirty.current = false
    const d = draftRef.current
    // 빈 칸은 저장하지 않음. 공개 표시는 저장되는 배열 기준의 위치(0부터)로 변환
    const kept = d.gratitude.map((text, i) => ({ text, shared: d.gratitudeShared[i] })).filter((x) => x.text.trim() !== '')
    const payload = {
      user_id: uid,
      date,
      gratitude: kept.map((x) => x.text),
      gratitude_shared: kept.flatMap((x, i) => (x.shared ? [i] : [])),
      petitions: d.petitions,
      habits: d.habits,
      reflection: d.reflection,
      reflection_shared: d.reflection_shared,
    }
    chain.current = chain.current.then(async () => {
      if (!existed.current && !hasContent(payload)) {
        if (alive.current) setSaveState('idle')
        return
      }
      const { error } = await supabase.from('day_entries').upsert(payload, { onConflict: 'user_id,date' })
      if (error) {
        dirty.current = true
        if (alive.current) {
          setSaveState('error')
          timer.current = setTimeout(() => void flush(), 3000)
        }
        return
      }
      existed.current = true
      if (alive.current && !dirty.current) setSaveState('saved')
      const nowHas = hasContent(payload)
      if (nowHas && !hadContent.current && claimToast(uid, date) && alive.current) {
        setToast(true)
      }
      hadContent.current = nowHas
    })
    return chain.current
  }, [uid, date])

  const update = useCallback(
    (patch: Partial<Draft>) => {
      setDraft((prev) => {
        const next = { ...prev, ...patch }
        draftRef.current = next
        return next
      })
      dirty.current = true
      setSaveState('saving')
      clearTimeout(timer.current)
      timer.current = setTimeout(() => void flush(), 700) // 0.7초 디바운스
    },
    [flush],
  )

  // 다른 날짜로 가거나 화면을 떠날 때, 앱을 내릴 때 즉시 저장
  useEffect(() => {
    const onHide = () => document.visibilityState === 'hidden' && void flush()
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', flush)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('pagehide', flush)
      alive.current = false
      void flush()
    }
  }, [flush])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(false), 2800)
    return () => clearTimeout(t)
  }, [toast])

  useEffect(() => {
    if (focusIdx === null) return
    slotRefs.current[focusIdx]?.focus()
    setFocusIdx(null)
  }, [focusIdx, draft.gratitude.length])

  // ---- 습관 ----
  const chipNames = [
    ...habitList.map((h) => h.name),
    ...draft.habits.filter((n) => !habitList.some((h) => h.name === n)), // 삭제된 습관이라도 그날 체크했다면 표시
  ]
  const toggleHabit = (name: string) =>
    update({ habits: draft.habits.includes(name) ? draft.habits.filter((n) => n !== name) : [...draft.habits, name] })

  const isToday = date === today

  return (
    <Page title="오늘" actions={<SettingsButton />}>
      {toast && (
        <div
          className="fixed z-50 inset-x-0 flex justify-center pointer-events-none"
          style={{ top: 'calc(env(safe-area-inset-top, 0px) + 52px)' }}
        >
          <div
            role="status"
            className="anim-toast flex items-center gap-2 bg-card rounded-full pl-2 pr-4 py-1.5 text-[15px] whitespace-nowrap"
            style={{ border: '0.5px solid var(--hairline)' }}
          >
            <HeartStamp size={30} tilt={tiltFor(date)} press />
            오늘도 기록했어요 ♡
          </div>
        </div>
      )}

      <div className="flex items-center justify-between -mx-3">
        <button className="icon-btn" aria-label="이전 날" onClick={() => navigate(`/today/${addDays(date, -1)}`)}>
          <ChevronLeft size={24} aria-hidden="true" />
        </button>
        <div className="flex flex-col items-center">
          <span className="text-[16px] font-semibold">{formatLong(date)}</span>
          {!isToday && (
            <Link to="/today" className="text-[13px] text-deep-rose min-h-[24px]">오늘로 가기</Link>
          )}
        </div>
        <button
          className="icon-btn"
          aria-label="다음 날"
          disabled={isToday}
          onClick={() => navigate(addDays(date, 1) === today ? '/today' : `/today/${addDays(date, 1)}`)}
        >
          <ChevronRight size={24} aria-hidden="true" />
        </button>
      </div>
      <SaveStatus state={saveState} />

      <fieldset disabled={!loaded} className="contents">
        {/* 감사할 점들 */}
        <h2 className="section-label">감사할 점들</h2>
        <div className="group-card">
          {draft.gratitude.map((g, i) => {
            const shared = draft.gratitudeShared[i] ?? false
            return (
              <div className="group-row pr-1" key={i}>
                <AutoTextarea
                  ref={(el) => (slotRefs.current[i] = el)}
                  value={g}
                  onChange={(v) => update({ gratitude: draft.gratitude.map((x, j) => (j === i ? v : x)) })}
                  placeholder={i === 0 ? '오늘 감사한 일' : '감사한 일'}
                  aria-label={`감사할 점 ${i + 1}`}
                />
                <button
                  type="button"
                  aria-pressed={shared}
                  aria-label={shared ? `감사할 점 ${i + 1} 친구에게 공개 중, 누르면 나만 보기` : `감사할 점 ${i + 1} 나만 보기, 누르면 친구에게 공개`}
                  onClick={() => update({ gratitudeShared: draft.gratitude.map((_, j) => (j === i ? !shared : (draft.gratitudeShared[j] ?? false))) })}
                  className={`self-start mt-[1px] shrink-0 inline-flex items-center gap-1 min-h-[44px] px-2 rounded-xl text-[12px] transition-colors duration-200 ${shared ? 'text-deep-rose' : 'text-ink-2'}`}
                >
                  {shared ? <Users size={16} aria-hidden="true" /> : <Lock size={15} aria-hidden="true" />}
                  <span>{shared ? '공개' : '나만'}</span>
                </button>
              </div>
            )
          })}
          <div className="group-row">
            <button
              className="btn-text -ml-2 flex items-center gap-1"
              onClick={() => {
                update({ gratitude: [...draft.gratitude, ''], gratitudeShared: [...draft.gratitude.map((_, j) => draft.gratitudeShared[j] ?? false), false] })
                setFocusIdx(draft.gratitude.length)
              }}
            >
              <Plus size={18} aria-hidden="true" /> 추가
            </button>
          </div>
        </div>

        <p className="px-4 pt-2 text-[13px] text-ink-2">
          <Lock size={11} className="inline -mt-0.5" aria-hidden="true" /> 나만을 눌러 <span className="text-deep-rose">공개</span>로 바꾼 감사만 친구에게 보여요
        </p>

        {/* 오늘의 기도제목: 자유 형식 긴 글 */}
        <h2 className="section-label">오늘의 기도제목</h2>
        <div className="group-card">
          <div className="group-row">
            <AutoTextarea
              value={draft.petitions}
              onChange={(v) => update({ petitions: v })}
              minRows={4}
              placeholder="마음에 있는 기도를 자유롭게 적어 보세요"
              aria-label="오늘의 기도제목"
            />
          </div>
        </div>

        {/* 신앙 습관 */}
        <div className="flex items-end justify-between">
          <h2 className="section-label">신앙 습관</h2>
          <button className="btn-text text-[14px] -mr-2" onClick={() => setEditHabits(true)}>편집</button>
        </div>
        <div className="group-card flex flex-wrap gap-2 p-3">
          {chipNames.length === 0 && <p className="text-[14px] text-ink-2 px-1 py-2">편집에서 습관을 추가해 보세요</p>}
          {chipNames.map((name) => {
            const on = draft.habits.includes(name)
            return (
              <button
                key={name}
                aria-pressed={on}
                onClick={() => toggleHabit(name)}
                className={`min-h-[44px] px-4 rounded-full text-[15px] transition-colors duration-200 ${on ? 'bg-rose-quartz' : 'bg-card'}`}
                style={{ border: on ? '0.5px solid transparent' : '0.5px solid var(--hairline)' }}
              >
                {name}
              </button>
            )
          })}
        </div>

        {/* 오늘의 느낀점 */}
        <h2 className="section-label">오늘의 느낀점</h2>
        <div className="group-card">
          <div className="group-row">
            <AutoTextarea
              value={draft.reflection}
              onChange={(v) => update({ reflection: v })}
              minRows={3}
              placeholder="오늘 마음에 남은 것"
              aria-label="오늘의 느낀점"
            />
          </div>
          <div className="group-row">
            <span className="flex-1 text-[16px]">친구에게 공개</span>
            <Switch
              checked={draft.reflection_shared}
              onChange={(v) => update({ reflection_shared: v })}
              label="오늘의 느낀점 친구에게 공개"
            />
          </div>
          {friendHearts > 0 && draft.reflection_shared && (
            <div className="group-row text-[13px] text-ink-2">
              <Heart size={14} className="fill-deep-rose text-deep-rose" aria-hidden="true" />
              <span className="py-3">친구의 하트 {friendHearts}</span>
            </div>
          )}
        </div>
        {draft.reflection_shared && draft.reflection.trim() === '' && (
          <p className="px-4 pt-2 text-[13px] text-ink-2">느낀점을 쓰면 친구에게 보여요</p>
        )}
      </fieldset>

      <HabitEditor
        open={editHabits}
        onClose={() => setEditHabits(false)}
        habits={habitList}
        onChange={setHabitList}
      />
    </Page>
  )
}

function HabitEditor({
  open,
  onClose,
  habits,
  onChange,
}: {
  open: boolean
  onClose: () => void
  habits: HabitSetting[]
  onChange: (h: HabitSetting[]) => void
}) {
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)

  async function add() {
    const n = name.trim()
    if (!n) return
    if (habits.some((h) => h.name === n)) return setError('이미 있는 습관이에요')
    const sort_order = Math.max(0, ...habits.map((h) => h.sort_order)) + 1
    const { data, error } = await supabase.from('habit_settings').insert({ name: n, sort_order }).select('id, name, sort_order').single()
    if (error || !data) return setError('추가하지 못했어요')
    onChange([...habits, data])
    setName('')
    setError(null)
  }

  async function remove(h: HabitSetting) {
    const { error } = await supabase.from('habit_settings').delete().eq('id', h.id)
    if (!error) onChange(habits.filter((x) => x.id !== h.id))
  }

  return (
    <BottomSheet open={open} onClose={onClose} title="신앙 습관" action={{ label: '완료', onClick: onClose }}>
      <div className="group-card mt-2">
        {habits.map((h) => (
          <div className="group-row" key={h.id}>
            <button className="icon-btn -ml-3 text-danger" aria-label={`${h.name} 삭제`} onClick={() => remove(h)}>
              <MinusCircle size={22} aria-hidden="true" />
            </button>
            <span className="flex-1 text-[16px] py-3">{h.name}</span>
          </div>
        ))}
        <form
          className="group-row"
          onSubmit={(e) => {
            e.preventDefault()
            void add()
          }}
        >
          <input
            className="field"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="새 습관 이름"
            aria-label="새 습관 이름"
          />
          <button type="submit" className="btn-text font-semibold" disabled={!name.trim()}>추가</button>
        </form>
      </div>
      <p className="px-4 pt-2 text-[13px] text-ink-2 min-h-[20px]" role="alert">
        {error ?? '습관을 지워도 지난 기록은 그대로 남아요'}
      </p>
    </BottomSheet>
  )
}
