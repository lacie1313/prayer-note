import { useId } from 'react'

interface Props {
  size?: number | string
  tilt?: number
  press?: boolean
  className?: string
}

// 살짝 비대칭인 둥근 하트 (viewBox 0 0 100 100)
const HEART = 'M50 88C22 68 7 51 10 31 13 15 31 8 45 21c3 3 5 4 6 2C61 9 83 9 90 27c6 18-9 38-40 61Z'

/** 손으로 꾹 찍은 듯한 하트 도장. 가장자리 번짐은 SVG 필터로 표현 */
export function HeartStamp({ size = 28, tilt = 0, press = false, className = '' }: Props) {
  const id = useId().replace(/:/g, '')
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      aria-hidden="true"
      className={`stamp ${press ? 'stamp-press' : ''} ${className}`}
      style={{ ['--tilt' as string]: `${tilt}deg` }}
    >
      <defs>
        <filter id={`ink-${id}`} x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="3.4" />
        </filter>
      </defs>
      <g filter={`url(#ink-${id})`}>
        <path d={HEART} fill="var(--stamp-a)" />
        <path d={HEART} fill="var(--stamp-b)" opacity="0.35" transform="translate(5 6) scale(0.9)" />
      </g>
    </svg>
  )
}
