/// <reference path="../pb_data/types.d.ts" />
// Objectif de taux d'épargne de l'utilisateur, en pour cent (Accueil : « 33,8 % des revenus · objectif 30 % »).
// Valeur par défaut (30) posée par pb_hooks/users_defaults.pb.js à la création, et ici pour les comptes existants.
migrate((app) => {
  const users = app.findCollectionByNameOrId("users")
  users.fields.add(new NumberField({ name: "saving_rate_goal", onlyInt: true, min: 0, max: 100 }))
  app.save(users)

  for (const user of app.findAllRecords("users")) {
    user.set("saving_rate_goal", 30)
    app.save(user)
  }
}, (app) => {
  const users = app.findCollectionByNameOrId("users")
  users.fields.removeByName("saving_rate_goal")
  app.save(users)
})
