import { useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import { supabase } from '../lib/supabase'
import { errorMessage } from '../lib/errors'
import { Button, Field, Notice, Screen } from '../ui/Screen'

type Mode = 'choose' | 'join'

/** Shown to someone who is signed in but not in a couple yet. */
export function CoupleSetup() {
  const { refresh } = useAuth()
  const [mode, setMode] = useState<Mode>('choose')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function create() {
    setBusy(true)
    setError('')
    const { error: rpcError } = await supabase.rpc('create_couple')
    if (rpcError) setError(errorMessage(rpcError))
    else await refresh()
    setBusy(false)
  }

  async function join(event: React.FormEvent) {
    event.preventDefault()
    const clean = code.trim().toUpperCase()
    if (clean.length !== 6) {
      setError('O código tem 6 caracteres.')
      return
    }
    setBusy(true)
    setError('')
    const { error: rpcError } = await supabase.rpc('join_couple', { p_code: clean })
    if (rpcError) setError(errorMessage(rpcError))
    else await refresh()
    setBusy(false)
  }

  if (mode === 'join') {
    return (
      <Screen title="Entrar no casal" subtitle="Digite o código de convite que seu par te passou.">
        <form onSubmit={join} className="space-y-4">
          <Field
            label="Código de convite"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            maxLength={6}
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            placeholder="A1B2C3"
            hint="6 caracteres, sem distinção de maiúsculas."
            className="text-center font-mono text-xl tracking-[0.3em] uppercase"
          />
          {error && <Notice kind="error">{error}</Notice>}
          <Button type="submit" disabled={busy}>
            {busy ? 'Entrando…' : 'Entrar no casal'}
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setError('')
              setMode('choose')
            }}
          >
            Voltar
          </Button>
        </form>
      </Screen>
    )
  }

  return (
    <Screen title="Formar o casal" subtitle="Uma pessoa cria e passa o código; a outra entra com ele.">
      {error && <Notice kind="error">{error}</Notice>}
      <div className="space-y-3">
        <Button onClick={create} disabled={busy}>
          {busy ? 'Criando…' : 'Criar casal'}
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            setError('')
            setMode('join')
          }}
          disabled={busy}
        >
          Tenho um código de convite
        </Button>
      </div>
    </Screen>
  )
}
