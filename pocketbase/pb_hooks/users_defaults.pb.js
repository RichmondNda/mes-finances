/// <reference path="../pb_data/types.d.ts" />
// Valeurs par défaut des préférences d'un nouvel utilisateur (cahier des charges, collection users).
// PocketBase ne permet pas de les déclarer dans le schéma : ce hook les pose à la création,
// quel que soit le moyen (interface d'administration, script de jeu d'essai, API).
onRecordCreate((e) => {
  const r = e.record
  if (!r.getString("currency")) r.set("currency", "EUR")
  if (!r.getInt("month_start_day")) r.set("month_start_day", 1)
  // Un nombre absent vaut 0 : à la création, 0 reçoit le défaut (100 €).
  // Un seuil à 0 € reste possible ensuite, par une modification (ce hook ne s'applique qu'à la création).
  if (!r.getInt("comfort_threshold")) r.set("comfort_threshold", 10000)
  if (!r.getString("theme")) r.set("theme", "system")
  // Objectif de taux d'épargne : 30 %. Même règle que le seuil : 0 à la création reçoit le défaut.
  if (!r.getInt("saving_rate_goal")) r.set("saving_rate_goal", 30)
  e.next()
}, "users")
