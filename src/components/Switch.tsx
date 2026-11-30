interface Props {
  checked: boolean
  onChange: (v: boolean) => void
  label: string
  disabled?: boolean
}

/** iOS 스타일 토글 스위치 */
export function Switch({ checked, onChange, label, disabled }: Props) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="relative inline-flex items-center justify-center min-w-[51px] min-h-[44px] shrink-0 disabled:opacity-50"
    >
      <span
        className={`block w-[51px] h-[31px] rounded-full transition-colors duration-200 ${checked ? 'bg-deep-rose' : 'bg-fill'}`}
      />
      <span
        className="absolute left-[2px] top-1/2 -mt-[13.5px] w-[27px] h-[27px] rounded-full transition-transform duration-200"
        style={{ background: 'var(--knob)', transform: checked ? 'translateX(20px)' : 'none', boxShadow: '0 1px 2px rgba(0,0,0,.18)' }}
      />
    </button>
  )
}
