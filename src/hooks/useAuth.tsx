import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import type { Profile } from '../lib/types'

interface AuthState {
  session: Session | null
  loading: boolean
  uid: string
  profile: Profile | null
  partner: Profile | null
  refreshProfile: () => Promise<void>
}

const Ctx = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [partner, setPartner] = useState<Profile | null>(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  const uid = session?.user.id ?? ''

  async function refreshProfile() {
    if (!uid) {
      setProfile(null)
      setPartner(null)
      return
    }
    // RLS: 본인과 (서로 연결된) 친구 프로필만 돌아옴
    const { data } = await supabase.from('profiles').select('id, username, display_name, partner_id')
    const me = data?.find((p) => p.id === uid) ?? null
    setProfile(me)
    setPartner(data?.find((p) => p.id !== uid && p.id === me?.partner_id) ?? null)
  }

  useEffect(() => {
    void refreshProfile()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid])

  return (
    <Ctx.Provider value={{ session, loading, uid, profile, partner, refreshProfile }}>{children}</Ctx.Provider>
  )
}

export function useAuth() {
  const v = useContext(Ctx)
  if (!v) throw new Error('AuthProvider 밖에서 useAuth 사용')
  return v
}

export function partnerName(p: Profile | null) {
  return p?.display_name || p?.username || '친구'
}
