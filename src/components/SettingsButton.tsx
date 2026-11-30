import { Link } from 'react-router-dom'
import { Settings2 } from 'lucide-react'

export function SettingsButton() {
  return (
    <Link to="/settings" className="icon-btn" aria-label="설정">
      <Settings2 size={22} strokeWidth={1.8} aria-hidden="true" />
    </Link>
  )
}
