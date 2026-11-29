# TransactionRow

Une opération, présentée comme une ligne de la grille : date, libellé, catégorie, montant.

## Règles

- La date est courte (`28/11`) et en `ink-muted`. Le montant est aligné à droite et toujours signé.
- Les dépenses restent en `ink`. Les revenus passent en `positive` (`mf-in`). Le rouge est réservé aux dépassements et aux erreurs.
- La catégorie s'affiche avec sa pastille `chart-*`.
- Un appui ouvre l'édition. Sur mobile, un balayage vers la gauche propose « Supprimer », que l'on peut annuler depuis la notification.
