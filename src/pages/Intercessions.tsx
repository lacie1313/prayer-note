import { useCallback, useEffect, useState } from 'react'
import { HandHeart, Lock, Plus } from 'lucide-react'
import { Page } from '../components/Page'
import { SettingsButton } from '../components/SettingsButton'
import { BottomSheet } from '../components/BottomSheet'
import { AutoTextarea } from '../components/AutoTextarea'
import { Switch } from '../components/Switch'
import { ConfirmDelete } from '../components/ConfirmDelete'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth'
import type { Intercession } from '../lib/types'

interface Form {
  id?: string
  target: string
  content: string
  is_shared: boolean
}
const blank: Form = { target: '', content: '', is_shared: false }

export default function Intercessions() {
  const { uid } = useAuth()
  const [items, setItems] = useState<Intercession[] | null>(null)
  const [amens, setAmens] = useState<Record<string, number>>({})
  const [form, setForm] = useState<Form | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    const { data } = await supabase
      .from('intercessions')
      .select('*')
      .eq('user_id', uid)
      .order('created_at', { ascending: false })
    setItems(data ?? [])
    const ids = (data ?? []).map((d) => d.id)
    if (ids.length) {
      // RLS: 내 항목에 달린 친구의 반응만 보임
      const { data: rs } = await supabase
        .from('reactions')
        .select('target_id')
        .eq('target_type', 'intercession')
        .neq('user_id', uid)
        .in('target_id', ids)
      const counts: Record<string, number> = {}
      rs?.forEach((r) => (counts[r.target_id] = (counts[r.target_id] ?? 0) + 1))
      setAmens(counts)
    }
  }, [uid])

  useEffect(() => {
    void load()
  }, [load])

  async function save() {
    if (!form) return
    const row = { target: form.target.trim(), content: form.content, is_shared: form.is_shared }
    const res = form.id
      ? await supabase.from('intercessions').update(row).eq('id', form.id).select().single()
      : await supabase.from('intercessions').insert(row).select().single()
    if (res.error || !res.data) return setError('저장하지 못했어요. 다시 시도해 주세요')
    setItems((prev) => {
      const list = prev ?? []
      return form.id ? list.map((x) => (x.id === form.id ? res.data : x)) : [res.data, ...list]
    })
    setForm(null)
    setError(null)
  }

  async function toggleShare(item: Intercession, v: boolean) {
    setItems((prev) => prev?.map((x) => (x.id === item.id ? { ...x, is_shared: v } : x)) ?? null)
    const { error } = await supabase.from('intercessions').update({ is_shared: v }).eq('id', item.id)
    if (error) setItems((prev) => prev?.map((x) => (x.id === item.id ? { ...x, is_shared: !v } : x)) ?? null)
  }

  async function remove(item: Intercession) {
    const { error } = await supabase.from('intercessions').delete().eq('id', item.id)
    if (!error) setItems((prev) => prev?.filter((x) => x.id !== item.id) ?? null)
  }

  const canSave = form && (form.target.trim() !== '' || form.content.trim() !== '')

  return (
    <Page
      title="중보기도"
      actions={
        <>
          <button className="icon-btn" aria-label="중보기도 추가" onClick={() => setForm({ ...blank })}>
            <Plus size={24} aria-hidden="true" />
          </button>
          <SettingsButton />
        </>
      }
    >
      {items && items.length === 0 && (
        <div className="flex flex-col items-center text-center pt-16 gap-3 text-ink-2">
          <HandHeart size={40} strokeWidth={1.4} className="text-deep-rose" aria-hidden="true" />
          <p className="text-[15px] leading-relaxed">기도해 주고 싶은 사람을 적어 보세요.<br />공개를 켠 것만 친구에게 보여요.</p>
          <button className="btn-text font-semibold" onClick={() => setForm({ ...blank })}>첫 중보기도 적기</button>
        </div>
      )}

      {items && items.length > 0 && (
        <ul className="group-card mt-2">
          {items.map((it) => (
            <li key={it.id} className="group-row flex-col items-stretch gap-0 py-3">
              {it.target && <div className="text-[14px] font-semibold text-deep-rose">{it.target}</div>}
              <p className="text-[16px] leading-[1.55] whitespace-pre-wrap break-words mt-0.5">{it.content}</p>
              <div className="flex items-center gap-1 mt-1 -mb-1">
                <Switch checked={it.is_shared} onChange={(v) => toggleShare(it, v)} label={`${it.target || '이 기도'} 친구에게 공개`} />
                <span className="text-[13px] text-ink-2 flex items-center gap-1 ml-1">
                  {it.is_shared ? (
                    <>공개{amens[it.id] ? ` · 친구의 아멘 ${amens[it.id]}` : ''}</>
                  ) : (
                    <><Lock size={12} aria-hidden="true" />나만 보기</>
                  )}
                </span>
                <span className="flex-1" />
                <button
                  className="min-h-[44px] px-2 text-[14px] text-ink-2"
                  onClick={() => setForm({ id: it.id, target: it.target, content: it.content, is_shared: it.is_shared })}
                >
                  수정
                </button>
                <ConfirmDelete label={it.target || '중보기도'} onConfirm={() => remove(it)} />
              </div>
            </li>
          ))}
        </ul>
      )}

      <BottomSheet
        open={form !== null}
        onClose={() => setForm(null)}
        title={form?.id ? '중보기도 수정' : '새 중보기도'}
        action={{ label: '저장', onClick: save, disabled: !canSave }}
      >
        {form && (
          <>
            <div className="group-card mt-2">
              <div className="group-row">
                <AutoTextarea
                  value={form.target}
                  onChange={(v) => setForm({ ...form, target: v.replace(/\n/g, ' ') })}
                  placeholder="누구를 위해 (예: 엄마)"
                  aria-label="기도 대상"
                />
              </div>
              <div className="group-row">
                <AutoTextarea
                  value={form.content}
                  onChange={(v) => setForm({ ...form, content: v })}
                  minRows={4}
                  placeholder="기도 내용"
                  aria-label="기도 내용"
                />
              </div>
            </div>
            <div className="group-card mt-4">
              <div className="group-row">
                <span className="flex-1 text-[16px]">친구에게 공개</span>
                <Switch checked={form.is_shared} onChange={(v) => setForm({ ...form, is_shared: v })} label="친구에게 공개" />
              </div>
            </div>
            <p className="px-4 pt-2 text-[13px] text-ink-2" role="alert">{error ?? '공개는 언제든 다시 끌 수 있어요'}</p>
          </>
        )}
      </BottomSheet>
    </Page>
  )
}
