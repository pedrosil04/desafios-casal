import { useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import { Button, Notice, Screen } from '../ui/Screen'
import { SignOutButton } from './SignOutButton'

/** Shown while the couple has only one member: hand the code to the partner. */
export function Invite() {
  const { couple, refresh } = useAuth()
  const [copied, setCopied] = useState(false)
  const [checking, setChecking] = useState(false)

  async function copy() {
    if (!couple) return
    try {
      await navigator.clipboard.writeText(couple.invite_code)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  async function check() {
    setChecking(true)
    await refresh()
    setChecking(false)
  }

  return (
    <Screen title="Convide seu par" subtitle="Passe este código. Vale para uma pessoa só.">
      <p className="rounded-xl border border-zinc-300 py-6 text-center font-mono text-4xl tracking-[0.3em] dark:border-zinc-700">
        {couple?.invite_code}
      </p>
      {copied && <Notice kind="ok">Código copiado.</Notice>}
      <div className="space-y-3">
        <Button onClick={copy}>Copiar código</Button>
        <Button variant="ghost" onClick={check} disabled={checking}>
          {checking ? 'Verificando…' : 'Já entrou? Atualizar'}
        </Button>
        <SignOutButton />
      </div>
    </Screen>
  )
}
