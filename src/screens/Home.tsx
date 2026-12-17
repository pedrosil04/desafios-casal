import { useAuth } from '../auth/AuthContext'
import { Button, Notice, Screen } from '../ui/Screen'
import { SignOutButton } from './SignOutButton'

/** Placeholder for the "Hoje" screen; the real one arrives in later steps. */
export function Home({ onSettings }: { onSettings: () => void }) {
  const { profile, partner } = useAuth()

  return (
    <Screen title="Hoje" subtitle="O casal está formado. As telas de check-in vêm nas próximas etapas.">
      <Notice kind="ok">
        {profile?.display_name} e {partner?.display_name} estão no mesmo casal.
      </Notice>
      <div className="space-y-3">
        <Button onClick={onSettings}>Ajustes</Button>
        <SignOutButton />
      </div>
    </Screen>
  )
}
