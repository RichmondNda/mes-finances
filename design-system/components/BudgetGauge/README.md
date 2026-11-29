# BudgetGauge

Une barre de données dans une cellule, comme la mise en forme conditionnelle d'Excel : elle compare le réel au prévu, ligne par ligne.

## États

| État | Seuil | Barre |
| --- | --- | --- |
| Normal | moins de 90 % | `brand`, teinte à 26 %, bord droit plein |
| Vigilance (`mf-databar--warn`) | de 90 % à 100 % | `warning` |
| Dépassement (`mf-databar--over`) | plus de 100 % | `negative`, barre pleine, pourcentage en `negative` |

## Règles

- Le pourcentage est toujours écrit dans la barre, à droite.
- `role="progressbar"` avec `aria-valuenow`.
- Le remplissage s'anime en `duration-base`, sauf si l'utilisateur a demandé de réduire les animations.
