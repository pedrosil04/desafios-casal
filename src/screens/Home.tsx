import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import { gymCheckinsToday } from '../lib/activities'
import { errorMessage } from '../lib/errors'
import { Button, Notice, Screen } from '../ui/Screen'
import { SignOutButton } from './SignOutButton'

/** Placeholder for the "Hoje" screen; the rings and the score arrive in step 8. */
export function Home({ onSettings, onGymCheckin }: { onSettings: () => void; onGymCheckin: () => void }) {
  const { profile, partner } = useAuth()
  const [checkedIn, setCheckedIn] = useState<string[] | null>(null)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    const { userIds, error: loadError } = await gymCheckinsToday()
    if (loadError) setError(errorMessage(loadError))
    else setCheckedIn(userIds)
  }, [])

  useEffect(() => {
    // Reading the database is the external system this effect is for.
    // oxlint-disable-next-line react/set-state-in-effect
    void load()
  }, [load])

  const iTrained = !!profile && checkedIn?.includes(profile.id)
  const partnerTrained = !!partner && checkedIn?.includes(partner.id)

  return (
    <Screen title="Hoje" subtitle="Os anéis de progresso e o placar do casal chegam na etapa 8.">
      <Notice kind="ok">
        {profile?.display_name} e {partner?.display_name} estão no mesmo casal.
      </Notice>
      {partnerTrained && <Notice kind="ok">{partner?.display_name} já treinou hoje.</Notice>}
      {error && <Notice kind="error">{error}</Notice>}

      <div className="space-y-3">
        <Button onClick={onGymCheckin} disabled={checkedIn === null || iTrained}>
          {iTrained ? 'Você já treinou hoje' : 'Check-in academia'}
        </Button>
        <Button variant="ghost" onClick={onSettings}>
          Ajustes
        </Button>
        <SignOutButton />
      </div>
    </Screen>
  )
}
