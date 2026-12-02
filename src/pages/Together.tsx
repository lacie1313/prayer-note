import { useCallback, useEffect, useState } from 'react'
import { HandHeart, Heart, Sparkles, Users } from 'lucide-react'
import { Page } from '../components/Page'
import { SettingsButton } from '../components/SettingsButton'
import { SegmentedControl } from '../components/SegmentedControl'
import { supabase } from '../lib/supabase'
import { partnerName, useAuth } from '../hooks/useAuth'
import { useRefetchOnFocus } from '../hooks/useRefetchOnFocus'
import { formatDayHeader, toISODate } from '../lib/date'
import type { ReactionTarget } from '../lib/types'

type ItemType = ReactionTarget | 'gratitude'
type Filter = 'all' | ItemType

interface Item {
  type: ItemType
  id: string
  date: string
  sortKey: string
  target?: string
  text: string
  /** 공개 감사 목록 */
  list?: string[]
}

const LABEL: Record<ItemType, string> = { intercession: '중보기도', gratitude: '감사', reflection: '느낀점' }
// 같은 날짜 안에서의 순서: 감사 → 느낀점 (중보기도는 작성 시각순)
const DAY_ORDER: Record<ItemType, string> = { intercession: '', gratitude: 'T23:59:59', reflection: 'T23:59:58' }

export default function Together() {
  const { uid, partner } = useAuth()
  const [items, setItems] = useState<Item[] | null>(null)
  const [mine, setMine] = useState<Record<string, string>>({}) // `${type}:${id}` → reaction id
  const [filter, setFilter] = useState<Filter>('all')

  const load = useCallback(async () => {
    if (!partner) return setItems([])
    // RLS: 친구의 "공개된" 중보기도만, VIEW: 친구가 공개로 고른 감사·느낀점만
    const [inter, refl, grat, reacts] = await Promise.all([
      supabase.from('intercessions').select('id, target, content, created_at').eq('user_id', partner.id).order('created_at', { ascending: false }),
      supabase.from('shared_reflections').select('id, date, reflection, updated_at').eq('user_id', partner.id).order('date', { ascending: false }),
      supabase.from('shared_gratitude').select('id, date, items').eq('user_id', partner.id).order('date', { ascending: false }),
      supabase.from('reactions').select('id, target_type, target_id').eq('user_id', uid),
    ])
    const list: Item[] = [
      ...(inter.data ?? []).map((r) => ({
        type: 'intercession' as const,
        id: r.id,
        date: toISODate(new Date(r.created_at)),
        sortKey: r.created_at,
        target: r.target,
        text: r.content,
      })),
      ...(refl.data ?? []).map((r) => ({
        type: 'reflection' as const,
        id: r.id,
        date: r.date,
        sortKey: `${r.date}${DAY_ORDER.reflection}`,
        text: r.reflection,
      })),
      ...(grat.data ?? []).map((r) => ({
        type: 'gratitude' as const,
        id: r.id,
        date: r.date,
        sortKey: `${r.date}${DAY_ORDER.gratitude}`,
        text: '',
        list: (r.items ?? []) as string[],
      })),
    ].sort((a, b) => (a.date === b.date ? b.sortKey.localeCompare(a.sortKey) : b.date.localeCompare(a.date)))
    setItems(list)
    const m: Record<string, string> = {}
    reacts.data?.forEach((r) => (m[`${r.target_type}:${r.target_id}`] = r.id))
    setMine(m)
  }, [uid, partner])

  useEffect(() => {
    void load()
  }, [load])
  useRefetchOnFocus(load)

  async function toggle(it: Item) {
    if (it.type === 'gratitude') return
    const key = `${it.type}:${it.id}`
    const existing = mine[key]
    if (existing) {
      setMine(({ [key]: _, ...rest }) => rest)
      const { error } = await supabase.from('reactions').delete().eq('id', existing)
      if (error) setMine((m) => ({ ...m, [key]: existing }))
    } else {
      setMine((m) => ({ ...m, [key]: 'pending' }))
      const { data, error } = await supabase.from('reactions').insert({ target_type: it.type as ReactionTarget, target_id: it.id }).select('id').single()
      if (error || !data) {
        setMine(({ [key]: _, ...rest }) => rest)
        void load() // 그 사이 공개가 꺼졌을 수 있음
      } else setMine((m) => ({ ...m, [key]: data.id }))
    }
  }

  const name = partnerName(partner)
  const visible = (items ?? []).filter((i) => filter === 'all' || i.type === filter)
  const groups: { date: string; items: Item[] }[] = []
  visible.forEach((it) => {
    const last = groups[groups.length - 1]
    if (last && last.date === it.date) last.items.push(it)
    else groups.push({ date: it.date, items: [it] })
  })

  return (
    <Page title="함께" actions={<SettingsButton />}>
      {!partner ? (
        <Empty icon={<Users size={40} strokeWidth={1.4} />} text={'아직 친구와 연결되지 않았어요.\nREADME의 "파트너 연결" 순서를 따라 연결해 주세요.'} />
      ) : (
        <>
          <div className="pt-1 pb-1">
            <SegmentedControl
              label="보기"
              value={filter}
              onChange={setFilter}
              options={[
                { value: 'all', label: '전체' },
                { value: 'intercession', label: '중보기도' },
                { value: 'gratitude', label: '감사' },
                { value: 'reflection', label: '느낀점' },
              ]}
            />
          </div>
          {items && visible.length === 0 && (
            <Empty icon={<Heart size={40} strokeWidth={1.4} />} text={`${name}님이 공개한 기도와 감사, 느낀점이\n여기에 보여요.`} />
          )}
          {groups.map((g) => (
            <section key={g.date}>
              <h2 className="section-label">{formatDayHeader(g.date)}</h2>
              <ul className="group-card">
                {g.items.map((it) => {
                  if (it.type === 'gratitude') {
                    return (
                      <li key={`gratitude:${it.id}`} className="group-row flex-col items-stretch gap-0 py-3">
                        <div className="text-[13px] text-ink-2 flex items-center gap-1">
                          <Sparkles size={13} className="text-deep-rose" aria-hidden="true" />
                          {name}님의 감사
                        </div>
                        <ul className="mt-1 flex flex-col gap-1.5">
                          {it.list?.map((t, i) => (
                            <li key={i} className="flex gap-2 text-[16px] leading-[1.55]">
                              <span className="text-deep-rose shrink-0" aria-hidden="true">♡</span>
                              <span className="whitespace-pre-wrap break-words min-w-0">{t}</span>
                            </li>
                          ))}
                        </ul>
                      </li>
                    )
                  }
                  const on = Boolean(mine[`${it.type}:${it.id}`])
                  const word = it.type === 'intercession' ? '아멘' : '하트'
                  const Icon = it.type === 'intercession' ? HandHeart : Heart
                  return (
                    <li key={`${it.type}:${it.id}`} className="group-row flex-col items-stretch gap-0 py-3">
                      <div className="text-[13px] text-ink-2">
                        {`${name}님의 ${LABEL[it.type]}`}
                      </div>
                      {it.target && <div className="text-[14px] font-semibold text-deep-rose mt-0.5">{it.target}</div>}
                      <p className="text-[16px] leading-[1.55] whitespace-pre-wrap break-words mt-0.5">{it.text}</p>
                      <div className="mt-2">
                        <button
                          aria-pressed={on}
                          aria-label={on ? `${word} 취소` : word}
                          onClick={() => toggle(it)}
                          className={`inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-full text-[14px] transition-colors duration-200 ${on ? 'bg-rose-quartz text-ink' : 'text-ink-2'}`}
                          style={{ border: on ? '0.5px solid transparent' : '0.5px solid var(--hairline)' }}
                        >
                          <Icon size={16} aria-hidden="true" className={on ? 'text-deep-rose' : ''} fill={on && it.type === 'reflection' ? 'currentColor' : 'none'} />
                          {word}{on ? ' 1' : ''}
                        </button>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </>
      )}
    </Page>
  )
}

function Empty({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <div className="flex flex-col items-center text-center pt-16 gap-3 text-ink-2">
      <span className="text-deep-rose" aria-hidden="true">{icon}</span>
      <p className="text-[15px] leading-relaxed whitespace-pre-line">{text}</p>
    </div>
  )
}
