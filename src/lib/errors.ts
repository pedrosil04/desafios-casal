/** Turns a Supabase/Postgres error into something readable in Portuguese. */
const MESSAGES: Record<string, string> = {
  'nao autenticado': 'Sua sessão expirou. Entre de novo.',
  'voce ja esta num casal': 'Você já está num casal.',
  'codigo invalido': 'Código inválido. Confira as 6 letras do convite.',
  'casal completo': 'Esse casal já tem duas pessoas.',
  'entre num casal primeiro': 'Entre num casal antes de registrar atividades.',
  one_gym_per_day: 'Você já fez o check-in da academia hoje.',
  'maximum allowed size': 'A foto ficou grande demais. Tire outra.',
  'mime type': 'Formato de foto não aceito. Tire outra.',
}

/**
 * PostgREST hands back a plain object (`{ code, details, hint, message }`), not
 * an Error, so `String(error)` would print "[object Object]".
 */
function rawMessage(error: unknown): string {
  if (typeof error === 'string') return error
  if (error instanceof Error) return error.message
  if (typeof error === 'object' && error !== null) {
    const fields = error as Record<string, unknown>
    for (const key of ['message', 'error_description', 'details', 'hint', 'error']) {
      const value = fields[key]
      if (typeof value === 'string' && value.trim()) return value
    }
  }
  return ''
}

export function errorMessage(error: unknown): string {
  if (!error) return ''
  const raw = rawMessage(error)
  const key = raw.toLowerCase().trim()

  for (const [needle, friendly] of Object.entries(MESSAGES)) {
    if (key.includes(needle)) return friendly
  }
  if (key.includes('rate limit') || key.includes('too many requests')) {
    return 'Muitos e-mails em pouco tempo. Espere alguns minutos e tente de novo.'
  }
  if (key.includes('failed to fetch') || key.includes('network')) {
    return 'Sem conexão com o servidor. Tente de novo.'
  }
  return raw || 'Algo deu errado. Tente de novo.'
}
