import { createContext, useContext } from 'react'
import type { Session } from '@supabase/supabase-js'
import type { Couple, Profile } from '../lib/database.types'

export type AuthState = {
  /** True while the first session/profile read is in flight. */
  loading: boolean
  session: Session | null
  /** The signed-in person's profile (created by a trigger on signup). */
  profile: Profile | null
  /** The couple, once this person belongs to one. */
  couple: Couple | null
  /** The other member, once they joined. */
  partner: Profile | null
  /** Re-reads profile, couple and partner from the database. */
  refresh: () => Promise<void>
}

export const AuthContext = createContext<AuthState | null>(null)

export function useAuth(): AuthState {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>')
  return value
}
