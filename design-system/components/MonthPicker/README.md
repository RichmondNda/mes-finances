# MonthPicker

Change le mois affiché. Il prend la forme de trois cellules soudées : précédent, mois, suivant.

## Règles

- Le mois s'écrit en toutes lettres avec l'année, en style `cell-strong`.
- Sur l'Accueil, il est impossible d'aller au-delà du mois en cours. Sur l'écran Budget, on peut avancer pour préparer les mois suivants.
- `aria-live="polite"` sur le libellé.

## Choisir un mois directement

Le libellé est un bouton (`mf-month__label--button`, `aria-haspopup="dialog"`, `aria-expanded`). Il ouvre un panneau `mf-monthpop` sous le sélecteur :

- en haut, l'année avec ses flèches (`mf-monthpop__year`), pour l'année précédente et l'année suivante ;
- dessous, les 12 mois en grille de 3 colonnes (`mf-monthpop__month`, libellé « Janvier » contenu dans le nom accessible « Janvier 2026 ») ;
- le mois affiché porte `aria-current="true"` (fond `brand`), le mois en cours a un contour `brand` (`mf-monthpop__month--current`) ;
- les mois interdits (au-delà du mois en cours, hors écran Budget) sont désactivés.

Clavier : les flèches se déplacent dans la grille ; Entrée choisit le mois et ferme le panneau ; Page précédente et Page suivante changent d'année ; Échap ferme le panneau et rend le focus au libellé. Un clic en dehors du panneau le ferme aussi. Sur mobile, les cibles font au moins 44 px.
