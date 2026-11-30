import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

interface Props {
  open: boolean
  title: string
  onClose: () => void
  /** 오른쪽 위 확인 버튼 */
  action?: { label: string; onClick: () => void; disabled?: boolean }
  children: ReactNode
}

/** iOS 스타일 하단 시트 */
export function BottomSheet({ open, title, onClose, action, children }: Props) {
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const prev = document.activeElement as HTMLElement | null
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    requestAnimationFrame(() => panel.current?.querySelector<HTMLElement>('textarea, input')?.focus())
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
      prev?.focus?.()
    }
  }, [open, onClose])

  if (!open) return null
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div className="absolute inset-0 anim-fade" style={{ background: 'var(--scrim)' }} onClick={onClose} aria-hidden="true" />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative w-full max-w-[560px] max-h-[92dvh] flex flex-col bg-bg rounded-t-[16px] anim-sheet"
      >
        <div className="mx-auto mt-2 h-[5px] w-9 rounded-full bg-hairline" aria-hidden="true" />
        <div className="flex items-center justify-between px-2 h-12 shrink-0">
          <button className="btn-text" onClick={onClose}>취소</button>
          <h2 className="text-[17px] font-semibold">{title}</h2>
          {action ? (
            <button className="btn-text font-semibold" onClick={action.onClick} disabled={action.disabled}>
              {action.label}
            </button>
          ) : (
            <span className="w-14" />
          )}
        </div>
        <div className="overflow-y-auto px-safe pb-6" style={{ paddingBottom: 'calc(24px + env(safe-area-inset-bottom, 0px))' }}>
          {children}
        </div>
      </div>
    </div>,
    document.body,
  )
}
