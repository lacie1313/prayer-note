import { useEffect, useState } from 'react'

/** 2단계 삭제: "삭제" → "정말 삭제" (3초 뒤 원래대로) */
export function ConfirmDelete({ onConfirm, label }: { onConfirm: () => void; label: string }) {
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    if (!armed) return
    const t = setTimeout(() => setArmed(false), 3000)
    return () => clearTimeout(t)
  }, [armed])
  return (
    <button
      type="button"
      aria-label={armed ? `${label} 정말 삭제` : `${label} 삭제`}
      onClick={() => (armed ? onConfirm() : setArmed(true))}
      className={`min-h-[44px] px-2 text-[14px] transition-colors duration-200 ${armed ? 'text-white bg-danger rounded-[8px] px-3' : 'text-danger'}`}
    >
      {armed ? '정말 삭제' : '삭제'}
    </button>
  )
}
