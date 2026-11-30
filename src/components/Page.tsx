import { useEffect, useRef, useState, type ReactNode } from 'react'

interface Props {
  title: string
  /** 큰 제목 위 오른쪽 버튼들 */
  actions?: ReactNode
  /** 큰 제목 위 왼쪽 (뒤로 가기 등) */
  leading?: ReactNode
  children: ReactNode
}

/** 큰 제목(Large Title)이 스크롤되면 상단 바에 작은 제목으로 바뀌는 iOS 스타일 페이지 */
export function Page({ title, actions, leading, children }: Props) {
  const sentinel = useRef<HTMLHeadingElement>(null)
  const [compact, setCompact] = useState(false)

  useEffect(() => {
    const el = sentinel.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setCompact(!e.isIntersecting), {
      rootMargin: '-52px 0px 0px 0px',
      threshold: 0,
    })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  return (
    <div className="min-h-[100dvh]" style={{ paddingBottom: 'calc(96px + env(safe-area-inset-bottom, 0px))' }}>
      <header
        className={`sticky top-0 z-30 pt-safe transition-colors duration-200 ${compact ? 'blur-bar hairline-b' : 'bg-bg'}`}
      >
        <div className="px-safe flex items-center h-11 relative">
          <div className="flex-1 flex items-center -ml-3">{leading}</div>
          <div
            className={`absolute left-1/2 -translate-x-1/2 text-[17px] font-semibold transition-opacity duration-200 ${compact ? 'opacity-100' : 'opacity-0'}`}
            aria-hidden={!compact}
          >
            {title}
          </div>
          <div className="flex items-center -mr-3">{actions}</div>
        </div>
      </header>
      <main className="px-safe mx-auto max-w-[640px]">
        <h1 ref={sentinel} className="text-[34px] leading-[41px] font-bold tracking-[-0.02em] pt-1 pb-2">
          {title}
        </h1>
        {children}
      </main>
    </div>
  )
}
