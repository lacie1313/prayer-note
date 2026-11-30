import { supabase } from './supabase'

export const USERNAME_RE = /^[a-z0-9_]+$/
const DOMAIN = '@prayer.local'

export function normalizeUsername(raw: string) {
  // "@prayer.local"까지 입력해도 아이디만 남김
  return raw.trim().toLowerCase().replace(/@prayer\.local$/, '')
}

export function validateUsername(raw: string): string | null {
  const id = normalizeUsername(raw)
  if (!id) return '아이디를 입력해 주세요'
  if (!USERNAME_RE.test(id)) return '아이디는 영문 소문자, 숫자, 밑줄(_)만 쓸 수 있어요'
  return null
}

/** 화면에는 보이지 않는 내부용 이메일 */
export function toEmail(raw: string) {
  return normalizeUsername(raw) + DOMAIN
}

export function usernameFromEmail(email: string | undefined | null) {
  return (email ?? '').replace(DOMAIN, '')
}

export async function signIn(username: string, password: string) {
  return supabase.auth.signInWithPassword({ email: toEmail(username), password })
}
