import { useEffect } from 'react'

/** 앱으로 돌아오거나 탭이 다시 보일 때 다시 불러오기 (공개를 끄면 바로 사라지도록) */
export function useRefetchOnFocus(fn: () => void) {
  useEffect(() => {
    const onVis = () => document.visibilityState === 'visible' && fn()
    window.addEventListener('focus', fn)
    document.addEventListener('visibilitychange', onVis)
    return () => {
      window.removeEventListener('focus', fn)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [fn])
}
