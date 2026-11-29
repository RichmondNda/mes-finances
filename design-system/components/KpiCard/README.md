# KpiCard

Des cellules nommées, soudées par la grille, qui affichent les indicateurs du mois. Le solde disponible occupe toute la largeur en tant que chiffre héros.

## Anatomie

L'étiquette (`label`), la référence de la cellule (`ref`, en haut à droite), la valeur (`amount`, ou `display` avec `mf-kpi__value--hero`), puis la variation (`caption`).

## Règles

- Les cellules sont collées les unes aux autres, séparées par 1 px de `grid` : ce n'est pas une rangée de cartes flottantes.
- La variation indique si l'évolution est bonne pour l'utilisateur, pas si le chiffre monte. Une dépense en hausse prend `--down` (`negative`), un revenu en hausse prend `--up` (`positive`).
- Un clic sur une cellule affiche son calcul dans la barre de formule.
