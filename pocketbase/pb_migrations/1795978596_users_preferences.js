/// <reference path="../pb_data/types.d.ts" />
// Collection users : préférences de l'utilisateur et inscription fermée.
// Les valeurs par défaut des préférences sont posées par pb_hooks/users_defaults.pb.js
// (PocketBase ne gère pas de valeur par défaut dans le schéma).
migrate((app) => {
  const users = app.findCollectionByNameOrId("users")

  users.fields.add(new TextField({ name: "currency", max: 3, pattern: "^[A-Z]{3}$" }))
  users.fields.add(new NumberField({ name: "month_start_day", onlyInt: true, min: 1, max: 28 }))
  users.fields.add(new NumberField({ name: "comfort_threshold", onlyInt: true, min: 0 }))
  users.fields.add(new SelectField({ name: "theme", values: ["system", "light", "dark"], maxSelect: 1 }))

  // Un seul utilisateur : le compte est créé par l'administrateur, jamais par inscription publique.
  users.createRule = null
  // Pas de suppression de compte depuis l'application (elle effacerait toutes les données en cascade).
  users.deleteRule = null
  users.listRule = "id = @request.auth.id"
  users.viewRule = "id = @request.auth.id"
  users.updateRule = "id = @request.auth.id"

  app.save(users)
}, (app) => {
  const users = app.findCollectionByNameOrId("users")

  for (const name of ["currency", "month_start_day", "comfort_threshold", "theme"]) {
    users.fields.removeByName(name)
  }
  // Règles par défaut de PocketBase pour la collection users.
  users.createRule = ""
  users.deleteRule = "id = @request.auth.id"
  users.listRule = "id = @request.auth.id"
  users.viewRule = "id = @request.auth.id"
  users.updateRule = "id = @request.auth.id"

  app.save(users)
})
