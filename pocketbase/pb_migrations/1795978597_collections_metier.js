/// <reference path="../pb_data/types.d.ts" />
// Collections métier de Mes Finances (voir docs/cahier-des-charges.md, « Modèle de données »).
// Montants : entiers en centimes, toujours positifs. Chaque enregistrement appartient à un utilisateur.
migrate((app) => {
  const usersId = app.findCollectionByNameOrId("users").id

  const OWNER = "@request.auth.id != '' && user = @request.auth.id"
  // Un enregistrement ne peut pas être réattribué à un autre utilisateur.
  const KEEP_OWNER = "(@request.body.user:isset = false || @request.body.user = @request.auth.id)"

  /**
   * Règles d'accès : seul le propriétaire lit et écrit ses données.
   * `relations` liste les champs relation qui doivent pointer vers un enregistrement du même utilisateur.
   */
  const rules = (relations = []) => {
    const onCreate = relations.map((r) => ` && ${r}.user = @request.auth.id`).join("")
    const onUpdate = relations
      .map((r) => ` && (@request.body.${r}:isset = false || @request.body.${r}.user = @request.auth.id)`)
      .join("")
    return {
      listRule: OWNER,
      viewRule: OWNER,
      createRule: `${OWNER} && @request.body.user = @request.auth.id${onCreate}`,
      updateRule: `${OWNER} && ${KEEP_OWNER}${onUpdate}`,
      deleteRule: OWNER,
    }
  }

  const userField = () => ({
    name: "user", type: "relation", collectionId: usersId,
    required: true, cascadeDelete: true, maxSelect: 1,
  })
  const timestamps = () => [
    { name: "created", type: "autodate", onCreate: true, onUpdate: false },
    { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
  ]
  const CHART_COLORS = ["chart-1", "chart-2", "chart-3", "chart-4", "chart-5", "chart-6", "chart-7", "chart-8"]

  const groups = new Collection({
    type: "base",
    name: "category_groups",
    ...rules(),
    fields: [
      userField(),
      { name: "name", type: "text", required: true, max: 100 },
      { name: "kind", type: "select", required: true, maxSelect: 1, values: ["income", "fixed", "variable", "saving"] },
      { name: "order", type: "number", onlyInt: true },
      ...timestamps(),
    ],
    indexes: ["CREATE INDEX idx_category_groups_user ON category_groups (user)"],
  })
  app.save(groups)

  const categories = new Collection({
    type: "base",
    name: "categories",
    ...rules(["group"]),
    fields: [
      userField(),
      { name: "group", type: "relation", collectionId: groups.id, required: true, cascadeDelete: false, maxSelect: 1 },
      { name: "name", type: "text", required: true, max: 100 },
      { name: "color", type: "select", required: true, maxSelect: 1, values: CHART_COLORS },
      { name: "order", type: "number", onlyInt: true },
      { name: "archived", type: "bool" },
      // Objectif d'épargne, en centimes (facultatif).
      { name: "goal", type: "number", onlyInt: true, min: 0 },
      ...timestamps(),
    ],
    indexes: ["CREATE INDEX idx_categories_user ON categories (user)"],
  })
  app.save(categories)

  const categoryField = () => ({
    name: "category", type: "relation", collectionId: categories.id,
    required: true, cascadeDelete: false, maxSelect: 1,
  })

  const transactions = new Collection({
    type: "base",
    name: "transactions",
    ...rules(["category"]),
    fields: [
      userField(),
      categoryField(),
      { name: "date", type: "date", required: true },
      // Centimes, strictement positifs : le sens vient du groupe de la catégorie.
      { name: "amount", type: "number", required: true, onlyInt: true, min: 1 },
      { name: "label", type: "text", max: 200 },
      { name: "note", type: "text", max: 2000 },
      { name: "source", type: "select", required: true, maxSelect: 1, values: ["manual", "import"] },
      ...timestamps(),
    ],
    indexes: ["CREATE INDEX idx_transactions_user_date ON transactions (user, date)"],
  })
  app.save(transactions)

  const budgets = new Collection({
    type: "base",
    name: "budgets",
    ...rules(["category"]),
    fields: [
      userField(),
      categoryField(),
      { name: "month", type: "text", required: true, pattern: "^[0-9]{4}-(0[1-9]|1[0-2])$" },
      // Centimes, zéro permis (catégorie sans budget ce mois-ci).
      { name: "amount", type: "number", onlyInt: true, min: 0 },
      ...timestamps(),
    ],
    indexes: ["CREATE UNIQUE INDEX idx_budgets_user_category_month ON budgets (user, category, month)"],
  })
  app.save(budgets)

  const snapshots = new Collection({
    type: "base",
    name: "investment_snapshots",
    ...rules(["category"]),
    fields: [
      userField(),
      categoryField(),
      { name: "date", type: "date", required: true },
      { name: "value", type: "number", onlyInt: true, min: 0 },
      ...timestamps(),
    ],
    indexes: ["CREATE INDEX idx_investment_snapshots_user_date ON investment_snapshots (user, date)"],
  })
  app.save(snapshots)
}, (app) => {
  for (const name of ["investment_snapshots", "budgets", "transactions", "categories", "category_groups"]) {
    app.delete(app.findCollectionByNameOrId(name))
  }
})
