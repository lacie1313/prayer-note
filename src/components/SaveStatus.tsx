import { Check, Loader2, CloudOff } from 'lucide-react'

export type SaveState = 'idle' | 'saving' | 'saved' | 'error'

export function SaveStatus({ state }: { state: SaveState }) {
  return (
    <div role="status" aria-live="polite" className="h-5 flex items-center justify-center gap-1 text-[12px] text-ink-2">
      {state === 'saving' && (<><Loader2 size={13} className="animate-spin" aria-hidden="true" />저장 중</>)}
      {state === 'saved' && (<><Check size={13} aria-hidden="true" />저장됨</>)}
      {state === 'error' && (<span className="flex items-center gap-1 text-danger"><CloudOff size={13} aria-hidden="true" />저장하지 못했어요 · 다시 시도할게요</span>)}
    </div>
  )
}
