import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Page } from '../components/Page'
import { SettingsButton } from '../components/SettingsButton'
import { SegmentedControl } from '../components/SegmentedControl'
import { HeartStamp } from '../components/HeartStamp'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth'
import { WEEKDAYS, formatLong, monthKey, monthRange, shiftMonth, tiltFor, todayISO } from '../lib/date'
import { hasContent, type DayEntry } from '../lib/types'
import { takePendingPress } from '../lib/stamp'

type Row = Pick<DayEntry, 'date' | 'gratitude' | 'petitions' | 'habits' | 'reflection'>

export default function History() {
  const { uid } = useAuth()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const today = todayISO()
  const thisMonth = monthKey(new Date())
  const m = params.get('m')
  const month = m && /^\d{4}-\d{2}$/.test(m) && m <= thisMonth ? m : thisMonth
  const r = monthRange(month)
  const [rows, setRows] = useState<Row[] | null>(null)
  const [press] = useState(() => takePendingPress(uid)) // 처음 찍히는 날짜만 "꾹"
  const [view, setView] = useState<'gratitude' | 'reflection'>('gratitude')

  useEffect(() => {
    let cancel = false
    setRows(null)
    supabase
      .from('day_entries')
      .select('date, gratitude, petitions, habits, reflection')
      .eq('user_id', uid)
      .gte('date', r.first)
      .lte('date', r.last)
      .order('date', { ascending: false })
      .then(({ data }) => !cancel && setRows(data ?? []))
    return () => {
      cancel = true
    }
  }, [uid, r.first, r.last])

  const stamped = new Set((rows ?? []).filter(hasContent).map((x) => x.date))
  const go = (n: number) => setParams({ m: shiftMonth(month, n) }, { replace: true })

  const cells: (string | null)[] = [
    ...Array(r.lead).fill(null),
    ...Array.from({ length: r.days }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`),
  ]

  const listed =
    view === 'gratitude'
      ? (rows ?? []).filter((x) => x.gratitude.some((g) => g.trim()))
      : (rows ?? []).filter((x) => x.reflection.trim())

  return (
    <Page title="기록" actions={<SettingsButton />}>
      <div className="group-card px-2 pt-1 pb-3">
        <div className="flex items-center justify-between">
          <button className="icon-btn" aria-label="이전 달" onClick={() => go(-1)}>
            <ChevronLeft size={22} aria-hidden="true" />
          </button>
          <h2 className="text-[17px] font-semibold" aria-live="polite">{r.year}년 {r.month}월</h2>
          <button className="icon-btn" aria-label="다음 달" disabled={month >= thisMonth} onClick={() => go(1)}>
            <ChevronRight size={22} aria-hidden="true" />
          </button>
        </div>
        <div className="grid grid-cols-7 text-center" role="grid" aria-label={`${r.year}년 ${r.month}월 달력`}>
          {WEEKDAYS.map((w) => (
            <div key={w} className="text-[11px] text-ink-2 py-1" role="columnheader">{w}</div>
          ))}
          {cells.map((d, i) => {
            if (!d) return <div key={`b${i}`} />
            const day = Number(d.slice(8))
            const has = stamped.has(d)
            const future = d > today
            return (
              <button
                key={d}
                role="gridcell"
                disabled={future}
                onClick={() => navigate(d === today ? '/today' : `/today/${d}`)}
                aria-label={`${formatLong(d)}${has ? ', 기록 있음' : ''}`}
                className="relative aspect-square grid place-items-center rounded-xl disabled:opacity-35 transition-opacity duration-200 active:opacity-60"
              >
                {has && (
                  <span className="absolute inset-[3px] grid place-items-center">
                    <HeartStamp size="100%" tilt={tiltFor(d)} press={press.has(d)} />
                  </span>
                )}
                <span
                  style={has ? { color: 'var(--stamp-text)' } : undefined}
                  className={`relative text-[14px] tabular-nums ${has ? 'font-semibold' : d === today ? 'text-deep-rose font-bold' : ''}`}
                >
                  {day}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      <div className="pt-6">
        <SegmentedControl
          label="지난 기록"
          value={view}
          onChange={setView}
          options={[
            { value: 'gratitude', label: '지난 감사' },
            { value: 'reflection', label: '지난 느낀점' },
          ]}
        />
      </div>

      {rows && listed.length === 0 && (
        <p className="text-center text-[14px] text-ink-2 pt-8">
          {view === 'gratitude' ? `${r.month}월에 적은 감사가 여기에 모여요` : `${r.month}월에 적은 느낀점이 여기에 모여요`}
        </p>
      )}

      {listed.map((x) => (
        <section key={x.date}>
          <h3 className="section-label">
            <Link to={x.date === today ? '/today' : `/today/${x.date}`} className="inline-flex min-h-[24px] items-center">
              {formatLong(x.date)}
            </Link>
          </h3>
          <ul className="group-card">
            {view === 'gratitude' ? (
              x.gratitude.filter((g) => g.trim()).map((g, i) => (
                <li key={i} className="group-row py-3 text-[16px] leading-[1.55] whitespace-pre-wrap break-words">{g}</li>
              ))
            ) : (
              <li className="group-row py-3 text-[16px] leading-[1.55] whitespace-pre-wrap break-words">{x.reflection}</li>
            )}
          </ul>
        </section>
      ))}
    </Page>
  )
}
