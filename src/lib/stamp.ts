// 하트 도장 애니메이션을 "처음 찍힐 때 한 번만" 보여주기 위한 기기별 표시
const key = (uid: string, kind: string) => `pn:${kind}:${uid}`

function read(k: string): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(k) ?? '[]')
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}
function write(k: string, v: string[]) {
  try {
    localStorage.setItem(k, JSON.stringify(v.slice(-120)))
  } catch {
    /* 저장 불가 환경이면 무시 */
  }
}

/** 오늘 화면의 "오늘도 기록했어요" 토스트를 이 날짜에 처음 보여주는지 */
export function claimToast(uid: string, date: string) {
  const k = key(uid, 'toast')
  const list = read(k)
  if (list.includes(date)) return false
  write(k, [...list, date])
  // 달력에서도 이 날짜는 한 번 "꾹" 찍히게 예약
  const pk = key(uid, 'press')
  write(pk, [...read(pk).filter((d) => d !== date), date])
  return true
}

/** 달력에서 아직 애니메이션을 보여주지 않은 날짜들을 꺼내고 비움 */
export function takePendingPress(uid: string): Set<string> {
  const pk = key(uid, 'press')
  const list = read(pk)
  write(pk, [])
  return new Set(list)
}
