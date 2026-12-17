/**
 * Reads an error the magic link left in the URL fragment (expired or already
 * used link) and clears it, so it shows once. auth-js only clears the hash
 * when the link worked.
 */
export function takeLinkError(): string {
  if (typeof window === 'undefined') return ''
  const hash = window.location.hash.replace(/^#/, '')
  if (!hash) return ''

  const params = new URLSearchParams(hash)
  const code = params.get('error') ?? params.get('error_code')
  if (!code) return ''

  window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)

  if (code.includes('expired') || params.get('error_code')?.includes('expired')) {
    return 'O link expirou ou já foi usado. Peça um novo.'
  }
  return params.get('error_description') ?? 'Não deu para entrar com esse link. Peça um novo.'
}
