import { supabase } from './supabase'
import { todayISO } from './date'

export async function exportMyData(uid: string) {
  const [profile, days, inter, habits, reactions] = await Promise.all([
    supabase.from('profiles').select('username, display_name, created_at').eq('id', uid).single(),
    supabase.from('day_entries').select('date, gratitude, gratitude_shared, petitions, habits, reflection, reflection_shared, created_at, updated_at').eq('user_id', uid).order('date'),
    supabase.from('intercessions').select('target, content, is_shared, created_at, updated_at').eq('user_id', uid).order('created_at'),
    supabase.from('habit_settings').select('name, sort_order').eq('user_id', uid).order('sort_order'),
    supabase.from('reactions').select('target_type, target_id, created_at').eq('user_id', uid),
  ])
  const err = profile.error ?? days.error ?? inter.error ?? habits.error ?? reactions.error
  if (err) throw err

  const data = {
    app: '하루 기도 노트',
    exported_at: new Date().toISOString(),
    profile: profile.data,
    day_entries: days.data,
    intercessions: inter.data,
    habit_settings: habits.data,
    my_reactions: reactions.data,
  }
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `prayer-note-${todayISO()}.json`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
