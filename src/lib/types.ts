export interface Profile {
  id: string
  username: string
  display_name: string | null
  partner_id: string | null
}

export interface DayEntry {
  id: string
  user_id: string
  date: string
  gratitude: string[]
  /** gratitude 중 친구에게 공개한 항목의 위치(0부터) */
  gratitude_shared?: number[]
  petitions: string
  habits: string[]
  reflection: string
  reflection_shared: boolean
  updated_at?: string
}

export interface Intercession {
  id: string
  user_id: string
  target: string
  content: string
  is_shared: boolean
  created_at: string
  updated_at: string
}

export interface SharedReflection {
  id: string
  user_id: string
  date: string
  reflection: string
  updated_at: string
}

export type ReactionTarget = 'intercession' | 'reflection'

export interface SharedGratitude {
  id: string
  user_id: string
  date: string
  items: string[]
  updated_at: string
}

export interface Reaction {
  id: string
  target_type: ReactionTarget
  target_id: string
  user_id: string
}

export interface HabitSetting {
  id: string
  name: string
  sort_order: number
}

export function hasContent(e: Pick<DayEntry, 'gratitude' | 'petitions' | 'habits' | 'reflection'> | null | undefined) {
  if (!e) return false
  return (
    (e.gratitude ?? []).some((g) => g.trim() !== '') ||
    (e.petitions ?? '').trim() !== '' ||
    (e.habits ?? []).length > 0 ||
    (e.reflection ?? '').trim() !== ''
  )
}
