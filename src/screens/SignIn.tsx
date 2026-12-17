import { useState } from 'react'
import { authRedirectTo, supabase } from '../lib/supabase'
import { errorMessage } from '../lib/errors'
import { takeLinkError } from '../lib/linkError'
import { Button, Field, Notice, Screen } from '../ui/Screen'

export function SignIn() {
  const [email, setEmail] = useState('')
  const [sending, setSending] = useState(false)
  const [sentTo, setSentTo] = useState<string | null>(null)
  // An expired or reused link lands back here with the reason in the fragment.
  const [error, setError] = useState(takeLinkError)

  async function send(event: React.FormEvent) {
    event.preventDefault()
    const address = email.trim().toLowerCase()
    if (!address) return

    setSending(true)
    setError('')
    const { error: authError } = await supabase.auth.signInWithOtp({
      email: address,
      options: { emailRedirectTo: authRedirectTo },
    })
    setSending(false)

    if (authError) setError(errorMessage(authError))
    else setSentTo(address)
  }

  if (sentTo) {
    return (
      <Screen title="Confira o e-mail" subtitle={`Mandamos um link de acesso para ${sentTo}.`}>
        <Notice kind="ok">
          Abra o link neste aparelho. Ele vale por 1 hora e entra sem senha.
        </Notice>
        <Button variant="ghost" onClick={() => setSentTo(null)}>
          Usar outro e-mail
        </Button>
      </Screen>
    )
  }

  return (
    <Screen title="Desafios do casal" subtitle="Entre com seu e-mail. Sem senha: chega um link.">
      <form onSubmit={send} className="space-y-4">
        <Field
          label="E-mail"
          type="email"
          name="email"
          autoComplete="email"
          inputMode="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="voce@exemplo.com"
        />
        {error && <Notice kind="error">{error}</Notice>}
        <Button type="submit" disabled={sending}>
          {sending ? 'Enviando…' : 'Enviar link de acesso'}
        </Button>
      </form>
    </Screen>
  )
}
