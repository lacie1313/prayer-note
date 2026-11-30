import { NavLink } from 'react-router-dom'
import { CalendarHeart, HandHeart, Sun, Users } from 'lucide-react'

const TABS = [
  { to: '/today', label: '오늘', Icon: Sun },
  { to: '/intercessions', label: '중보기도', Icon: HandHeart },
  { to: '/together', label: '함께', Icon: Users },
  { to: '/history', label: '기록', Icon: CalendarHeart },
]

/** 반투명 블러 하단 탭바 */
export function TabBar() {
  return (
    <nav aria-label="주요 화면" className="fixed bottom-0 inset-x-0 z-40 blur-bar hairline-t pb-safe">
      <ul className="flex mx-auto max-w-[640px]" style={{ paddingLeft: 'env(safe-area-inset-left, 0px)', paddingRight: 'env(safe-area-inset-right, 0px)' }}>
        {TABS.map(({ to, label, Icon }) => (
          <li key={to} className="flex-1">
            <NavLink
              to={to}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-[2px] min-h-[50px] pt-1 text-[10px] transition-colors duration-200 ${isActive ? 'text-deep-rose' : 'text-ink-2'}`
              }
            >
              <Icon size={25} strokeWidth={1.7} aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
