interface Props<T extends string> {
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
  label: string
}

export function SegmentedControl<T extends string>({ value, options, onChange, label }: Props<T>) {
  return (
    <div role="tablist" aria-label={label} className="flex rounded-[9px] bg-fill p-[2px]">
      {options.map((o) => {
        const on = o.value === value
        return (
          <button
            key={o.value}
            role="tab"
            aria-selected={on}
            onClick={() => onChange(o.value)}
            className={`flex-1 min-h-[32px] rounded-[7px] text-[14px] transition-colors duration-200 ${on ? 'bg-card font-semibold' : 'text-ink'}`}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}
