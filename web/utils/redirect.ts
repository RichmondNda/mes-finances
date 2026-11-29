/** Chemin de retour après connexion : uniquement un chemin interne (pas de redirection ouverte). */
export function safeRedirect(target: unknown, fallback = '/'): string {
  if (typeof target !== 'string') return fallback
  if (!target.startsWith('/') || target.startsWith('//') || target.startsWith('/\\')) return fallback
  if (/^\/login\/?(\?|#|$)/.test(target)) return fallback
  return target
}
