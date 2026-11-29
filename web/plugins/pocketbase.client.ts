// Au démarrage : rafraîchit la session enregistrée pour vérifier qu'elle est toujours valable.
// Hors ligne, la session est conservée (lecture hors ligne de la PWA) ; elle n'est effacée
// que si le serveur la refuse.
import { ClientResponseError } from 'pocketbase'

export default defineNuxtPlugin(async () => {
  const pb = usePocketBase()
  if (!pb.authStore.isValid) return
  try {
    await pb.collection('users').authRefresh()
  } catch (err) {
    if (err instanceof ClientResponseError && (err.status === 401 || err.status === 403 || err.status === 404)) {
      pb.authStore.clear()
    }
  }
})
