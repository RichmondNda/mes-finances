/// <reference path="../pb_data/types.d.ts" />
// Active l'API de traitement par lots (désactivée par défaut) : la suppression groupée
// et sa restauration (Annuler) s'exécutent en une seule requête, tout ou rien.
migrate((app) => {
  const settings = app.settings()
  settings.batch.enabled = true
  settings.batch.maxRequests = 200
  settings.batch.timeout = 10
  app.save(settings)
}, (app) => {
  const settings = app.settings()
  settings.batch.enabled = false
  app.save(settings)
})
