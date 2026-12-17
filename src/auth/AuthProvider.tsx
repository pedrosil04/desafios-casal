import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import type { Couple, Profile } from '../lib/database.types'
import { AuthContext, type AuthState } from './AuthContext'

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true)
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [couple, setCouple] = useState<Couple | null>(null)
  const [partner, setPartner] = useState<Profile | null>(null)
  const userIdRef = useRef<string | null>(null)

  const load = useCallback(async (userId: string | null) => {
    if (!userId) {
      setProfile(null)
      setCouple(null)
      setPartner(null)
      return
    }
    // RLS limits this to the person and their partner.
    const { data: profiles, error } = await supabase.from('profiles').select('*')
    if (error) {
      setProfile(null)
      setCouple(null)
      setPartner(null)
      return
    }
    const mine = profiles.find((p) => p.id === userId) ?? null
    setProfile(mine)
    setPartner(profiles.find((p) => p.id !== userId) ?? null)

    if (mine?.couple_id) {
      // RLS limits this to the person's own couple.
      const { data } = await supabase.from('couples').select('*').maybeSingle()
      setCouple(data ?? null)
    } else {
      setCouple(null)
    }
  }, [])

  const refresh = useCallback(async () => {
    await load(userIdRef.current)
  }, [load])

  useEffect(() => {
    let active = true

    void (async () => {
      const { data } = await supabase.auth.getSession()
      if (!active) return
      userIdRef.current = data.session?.user.id ?? null
      setSession(data.session)
      await load(userIdRef.current)
      if (active) setLoading(false)
    })()

    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => {
      const nextId = next?.user.id ?? null
      const changed = nextId !== userIdRef.current
      userIdRef.current = nextId
      setSession(next)
      if (changed) void load(nextId)
    })

    return () => {
      active = false
      sub.subscription.unsubscribe()
    }
  }, [load])

  const value = useMemo<AuthState>(
    () => ({ loading, session, profile, couple, partner, refresh }),
    [loading, session, profile, couple, partner, refresh],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
