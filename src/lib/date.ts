const pad = (n: number) => String(n).padStart(2, '0')

/** 기기 현지 시각 기준 YYYY-MM-DD */
export function toISODate(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function todayISO() {
  return toISODate(new Date())
}

export function parseISO(s: string) {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function isValidISO(s: string | undefined): s is string {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  return toISODate(parseISO(s)) === s
}

export function addDays(s: string, n: number) {
  const d = parseISO(s)
  d.setDate(d.getDate() + n)
  return toISODate(d)
}

const WEEK = ['일', '월', '화', '수', '목', '금', '토']

export function formatLong(s: string) {
  const d = parseISO(s)
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${WEEK[d.getDay()]}요일`
}

export function formatShort(s: string) {
  const d = parseISO(s)
  return `${d.getMonth() + 1}월 ${d.getDate()}일`
}

export function formatDayHeader(s: string) {
  const t = todayISO()
  if (s === t) return `오늘 · ${formatShort(s)}`
  if (s === addDays(t, -1)) return `어제 · ${formatShort(s)}`
  return formatLong(s)
}

export const WEEKDAYS = WEEK

export function monthKey(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
}

export function monthRange(key: string) {
  const [y, m] = key.split('-').map(Number)
  const first = new Date(y, m - 1, 1)
  const last = new Date(y, m, 0)
  return { first: toISODate(first), last: toISODate(last), year: y, month: m, days: last.getDate(), lead: first.getDay() }
}

export function shiftMonth(key: string, n: number) {
  const [y, m] = key.split('-').map(Number)
  return monthKey(new Date(y, m - 1 + n, 1))
}

/** 날짜 문자열로 -8° ~ 8° 사이의 고정 기울기 */
export function tiltFor(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (((h >>> 0) % 1601) / 100) - 8
}
