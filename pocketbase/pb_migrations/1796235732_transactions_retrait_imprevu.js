/// <reference path="../pb_data/types.d.ts" />
// Opérations : retrait d'épargne et marque « imprévu ».
// - `withdrawal` : l'opération retire de l'argent d'un support d'épargne (Livret A…). Le montant reste
//   positif en base ; le retrait vient en moins de l'épargne du mois et de la valeur du support.
//   Réservé aux catégories du groupe `saving` (vérifié par les règles de création et de modification).
// - `unplanned` : l'opération est un imprévu (dépense, versement ou retrait non prévu).
// Les deux valent `false` par défaut : les opérations existantes ne changent pas.
migrate((app) => {
  const tx = app.findCollectionByNameOrId("transactions")
  tx.fields.add(new BoolField({ name: "withdrawal" }))
  tx.fields.add(new BoolField({ name: "unplanned" }))

  const onCreate = ` && (@request.body.withdrawal:isset = false || @request.body.withdrawal = false || @request.body.category.group.kind = "saving")`
  const onUpdate = ` && (@request.body.withdrawal:isset = false || @request.body.withdrawal = false`
    + ` || (@request.body.category:isset = true && @request.body.category.group.kind = "saving")`
    + ` || (@request.body.category:isset = false && category.group.kind = "saving"))`
    // Un retrait existant ne peut pas changer pour une catégorie hors épargne, même sans renvoyer `withdrawal`.
    + ` && (@request.body.withdrawal:isset = true || withdrawal = false || @request.body.category:isset = false || @request.body.category.group.kind = "saving")`
  tx.createRule = tx.createRule + onCreate
  tx.updateRule = tx.updateRule + onUpdate
  app.save(tx)
}, (app) => {
  const tx = app.findCollectionByNameOrId("transactions")
  tx.createRule = tx.createRule.replace(/ && \(@request\.body\.withdrawal:isset = false.*$/, "")
  tx.updateRule = tx.updateRule.replace(/ && \(@request\.body\.withdrawal:isset = false.*$/, "")
  tx.fields.removeByName("withdrawal")
  tx.fields.removeByName("unplanned")
  app.save(tx)
})
