import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './hooks/useAuth'
import { isConfigured } from './lib/supabase'
import { TabBar } from './components/TabBar'
import { HeartStamp } from './components/HeartStamp'
import Login from './pages/Login'
import Today from './pages/Today'
import Intercessions from './pages/Intercessions'
import Together from './pages/Together'
import History from './pages/History'
import Settings from './pages/Settings'

function Shell() {
  return (
    <>
      <Outlet />
      <TabBar />
    </>
  )
}

function Gate() {
  const { session, loading } = useAuth()
  if (loading) {
    return (
      <div className="min-h-[100dvh] grid place-items-center" aria-label="불러오는 중">
        <HeartStamp size={48} tilt={-6} />
      </div>
    )
  }
  if (!session) return <Login />
  return (
    <Routes>
      <Route element={<Shell />}>
        <Route path="/today" element={<Today />} />
        <Route path="/today/:date" element={<Today />} />
        <Route path="/intercessions" element={<Intercessions />} />
        <Route path="/together" element={<Together />} />
        <Route path="/history" element={<History />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/today" replace />} />
      </Route>
    </Routes>
  )
}

export default function App() {
  if (!isConfigured) {
    return (
      <div className="min-h-[100dvh] grid place-items-center px-safe text-center">
        <div>
          <HeartStamp size={48} tilt={-6} className="mx-auto" />
          <p className="mt-4 text-[15px] leading-relaxed text-ink-2">
            Supabase 환경변수가 설정되지 않았어요.<br />
            <code>.env.example</code>을 참고해 <code>VITE_SUPABASE_URL</code>과<br />
            <code>VITE_SUPABASE_ANON_KEY</code>를 설정해 주세요.
          </p>
        </div>
      </div>
    )
  }
  return (
    <BrowserRouter>
      <AuthProvider>
        <Gate />
      </AuthProvider>
    </BrowserRouter>
  )
}
