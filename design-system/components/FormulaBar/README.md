# FormulaBar

La barre de formule montre comment chaque chiffre est calculé. C'est la signature de Mes Finances : aucun total n'est une boîte noire.

## Anatomie

- Zone de nom (`mf-formula__name`) : le nom de la cellule (« Solde ») ou sa référence (« D3 »), en `ref`.
- Le signe `fx`.
- L'expression (`mf-formula__expr`), en style `formula` (police mono), dont les termes nommés sont en `brand`.

## Règles

- Elle apparaît en haut de la feuille et se met à jour quand une cellule est sélectionnée.
- On y écrit une explication lisible, pas une vraie formule Excel : « = Revenus − Dépenses − Épargne », avec les valeurs.
- Elle est en lecture seule dans la V1. La saisie passe par AmountInput.
