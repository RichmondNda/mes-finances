import PocketBase, { type RecordSubscription } from 'pocketbase'
import type { CollectionName, Collections, TypedPocketBase, UserRecord } from '~/types/pocketbase'

let instance: TypedPocketBase | null = null

/**
 * Instance unique du client PocketBase. L'application est servie par PocketBase lui-même
 * (pb_public), et par le proxy de Nuxt en développement : l'API est donc à la même origine.
 * La session est conservée dans le stockage local du navigateur (LocalAuthStore du SDK).
 */
export function usePocketBase(): TypedPocketBase {
  if (!instance) {
    instance = new PocketBase('/') as TypedPocketBase
    // Plusieurs écrans peuvent lancer la même requête en parallèle : pas d'annulation automatique.
    instance.autoCancellation(false)
  }
  return instance
}

/** Utilisateur connecté (réactif) et actions de session. */
export function useAuth() {
  const pb = usePocketBase()
  const user = useState<UserRecord | null>('auth-user', () => (pb.authStore.isValid ? (pb.authStore.record as UserRecord) : null))

  if (import.meta.client && !(pb as { __authWatched?: boolean }).__authWatched) {
    ;(pb as { __authWatched?: boolean }).__authWatched = true
    pb.authStore.onChange(() => {
      user.value = pb.authStore.isValid ? (pb.authStore.record as UserRecord) : null
    })
  }

  async function login(email: string, password: string) {
    await pb.collection('users').authWithPassword(email, password)
  }

  function logout() {
    pb.realtime.unsubscribe()
    pb.authStore.clear()
    // Les réponses gardées pour la lecture hors ligne ne doivent pas survivre à la session.
    if (import.meta.client && 'caches' in window) caches.delete('mf-api').catch(() => {})
  }

  /** Déconnexion puis retour à la page de connexion. */
  async function signOut() {
    useFinance().reset()
    logout()
    await navigateTo('/login', { replace: true })
  }

  return { user, isLoggedIn: computed(() => user.value !== null), login, logout, signOut }
}

/**
 * Abonnement temps réel à une collection, désabonné automatiquement à la fin du composant.
 * Les règles d'accès s'appliquent : on ne reçoit que ses propres enregistrements.
 */
export function useRealtime<K extends CollectionName>(
  name: K,
  callback: (event: RecordSubscription<Collections[K]>) => void,
) {
  const pb = usePocketBase()
  let unsubscribe: (() => Promise<void>) | null = null
  let disposed = false

  pb.collection(name)
    .subscribe('*', callback)
    .then((fn) => {
      if (disposed) fn()
      else unsubscribe = fn
    })
    .catch((err) => console.error(`Abonnement temps réel impossible (${name})`, err))

  onScopeDispose(() => {
    disposed = true
    unsubscribe?.()
  })
}
