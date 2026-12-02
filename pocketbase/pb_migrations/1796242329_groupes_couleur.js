/// <reference path="../pb_data/types.d.ts" />
// Groupes de lignes : couleur choisie par l'utilisateur (chart-1 à chart-8).
// Elle repère le groupe dans la grille du budget (bande à gauche, en-tête et total teintés).
// Facultative : sans choix, l'interface prend la couleur du type (revenus, fixes, variables, épargne).
migrate((app) => {
  const groups = app.findCollectionByNameOrId("category_groups")
  groups.fields.add(new SelectField({
    name: "color",
    maxSelect: 1,
    values: ["chart-1", "chart-2", "chart-3", "chart-4", "chart-5", "chart-6", "chart-7", "chart-8"],
  }))
  app.save(groups)
}, (app) => {
  const groups = app.findCollectionByNameOrId("category_groups")
  groups.fields.removeByName("color")
  app.save(groups)
})
