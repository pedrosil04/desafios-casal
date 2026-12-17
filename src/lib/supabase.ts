import { createClient } from '@supabase/supabase-js'
import type { Database } from './database.types'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

if (!url || !key) {
  throw new Error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY')
}

export const supabase = createClient<Database>(url, key, {
  auth: {
    // `implicit` on purpose: the magic link also works when opened in a different
    // browser (e.g. the Gmail in-app browser), where PKCE has no code verifier.
    flowType: 'implicit',
    detectSessionInUrl: true,
    persistSession: true,
    autoRefreshToken: true,
  },
})

/** Where the magic link sends the person back to. */
export const authRedirectTo = `${window.location.origin}/`
