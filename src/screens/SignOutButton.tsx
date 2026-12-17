import { supabase } from '../lib/supabase'
import { Button } from '../ui/Screen'

export function SignOutButton() {
  return (
    <Button variant="ghost" onClick={() => void supabase.auth.signOut()}>
      Sair
    </Button>
  )
}
