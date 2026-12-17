import { useAuth } from './auth/AuthContext'
import { SignIn } from './screens/SignIn'
import { CoupleSetup } from './screens/CoupleSetup'
import { Invite } from './screens/Invite'
import { Home } from './screens/Home'
import { SignOutButton } from './screens/SignOutButton'
import { Notice, Screen } from './ui/Screen'

export default function App() {
  const { loading, session, profile, couple, partner } = useAuth()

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
  return <Home />
}
