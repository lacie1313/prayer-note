import { forwardRef, useImperativeHandle, useLayoutEffect, useRef, type TextareaHTMLAttributes } from 'react'

type Props = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange'> & {
  value: string
  onChange: (v: string) => void
  minRows?: number
}

/** 줄바꿈 가능, 내용에 따라 높이가 자동으로 늘어나는 textarea (글자 수 제한 없음) */
export const AutoTextarea = forwardRef<HTMLTextAreaElement, Props>(function AutoTextarea(
  { value, onChange, minRows = 1, className = '', ...rest },
  ref,
) {
  const el = useRef<HTMLTextAreaElement>(null)
  useImperativeHandle(ref, () => el.current as HTMLTextAreaElement)

  useLayoutEffect(() => {
    const t = el.current
    if (!t) return
    t.style.height = 'auto'
    t.style.height = `${t.scrollHeight}px`
  }, [value])

  return (
    <textarea
      ref={el}
      rows={minRows}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`field overflow-hidden ${className}`}
      {...rest}
    />
  )
})
