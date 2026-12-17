import { useState } from 'react'
import { useAuth } from './auth/AuthContext'
import { SignIn } from './screens/SignIn'
import { CoupleSetup } from './screens/CoupleSetup'
import { Invite } from './screens/Invite'
import { Home } from './screens/Home'
import { Settings } from './screens/Settings'
import { GymCheckin } from './screens/GymCheckin'
import { SignOutButton } from './screens/SignOutButton'
import { Notice, Screen } from './ui/Screen'

/** Only a few screens so far; the bottom bar of the spec arrives with step 8. */
type Tab = 'home' | 'settings' | 'gym'

export default function App() {
  const { loading, session, profile, couple, partner } = useAuth()
  const [tab, setTab] = useState<Tab>('home')

  if (loading) return <Screen title="Desafios do casal" subtitle="Carregando…" />
  if (!session) return <SignIn />

  // The profile comes from a trigger on signup; if it is missing, something broke.
  if (!profile) {
    return (
      <Screen title="Perfil não encontrado" subtitle="Sua conta existe, mas o perfil não.">
        <Notice kind="error">Saia e entre de novo. Se continuar, avise o Pedro.</Notice>
        <SignOutButton />
      </Screen>
    )
  }

  if (!profile.couple_id || !couple) return <CoupleSetup />
  if (!partner) return <Invite />

  if (tab === 'settings') return <Settings onBack={() => setTab('home')} />
  if (tab === 'gym') {
    return <GymCheckin onDone={() => setTab('home')} onCancel={() => setTab('home')} />
  }
  return <Home onSettings={() => setTab('settings')} onGymCheckin={() => setTab('gym')} />
}
