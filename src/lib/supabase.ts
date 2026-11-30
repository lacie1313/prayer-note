import { createClient } from '@supabase/supabase-js'

// 복사할 때 따라오기 쉬운 "/rest/v1/" 같은 경로와 공백·끝 슬래시는 떼어 냄
// 예: "https://abc.supabase.co/rest/v1/" → "https://abc.supabase.co"
const rawUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim()
const url = rawUrl?.replace(/\/+$/, '').replace(/\/(rest|auth)\/v1$/, '')
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim()

export const isConfigured = Boolean(url && anonKey)

// 프론트엔드에는 anon(public) 키만 사용합니다. 권한은 DB의 RLS가 강제합니다.
export const supabase = createClient(url ?? 'http://localhost', anonKey ?? 'missing', {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: 'prayer-note-auth' },
})
