# SheetGrid

La grille de tableur : l'élément central de Mes Finances. Le budget, l'historique annuel, les opérations et l'épargne s'affichent tous dans cette grille.

## Anatomie

- `mf-sheet` : le panneau ; `mf-sheet__title` : son titre (style `title-3`) et ses badges.
- `mf-grid` : la table, avec des lignes `grid` de 1 px entre toutes les cellules et une hauteur de ligne `cell-height`.
- En-têtes de colonnes en `surface-header`, style `label`. La colonne ou la ligne active passe en `mf-active` (`brand-soft`, texte `brand`).
- `mf-rownum` : numéros de ligne en `ref` (police mono), sur `surface-header`.
- `mf-group` : ligne de regroupement (« Dépenses fixes ») sur `surface-header`, en gras.
- `mf-total` : ligne de total, en gras, sous un **double trait comptable** `border-strong`.
- `mf-tone` : couleur du groupe, choisie par l'utilisateur parmi `chart-1` à `chart-8`. La ligne porte `style="--tone: var(--chart-n)"`. Chaque ligne du groupe reçoit une bande de 3 px à gauche, dans la colonne des numéros. L'en-tête (`mf-group`) et le total (`mf-total`) prennent un fond teinté : `color-mix` de `--tone` et de `surface`, dans la proportion `tone-tint`. Le texte reste en `ink`, et la couleur ne porte jamais seule l'information, puisque le nom du groupe reste écrit.
- `mf-cell--selected` : la cellule sélectionnée, avec un cadre `brand` de 2 px et une poignée de recopie carrée en bas à droite.

## Mise en forme conditionnelle

`mf-cell--good` (`positive-soft`), `mf-cell--warn` (`warning-soft`), `mf-cell--bad` (`negative-soft`, en gras) colorent le fond de la cellule comme dans un tableur. La valeur reste toujours écrite avec son signe ou son pourcentage.

## Chiffres

- Montants alignés à droite, chiffres tabulaires et alignés (`tnum`, `lnum`) : les virgules d'une colonne tombent exactement les unes sous les autres, toujours avec deux décimales.
- Négatifs : signe « − » (le vrai signe moins, pas un trait d'union) devant le nombre, par défaut. Option comptable pour la vue Historique ou un export : `(54,30 €)` entre parenthèses, en `ink`, sans signe ni couleur.
- Zéros : `mf-zero`, en `ink-muted` et en graisse normale, pour que l'œil s'arrête sur les vraies valeurs.
- Valeur absente (mois pas encore commencé) : cellule vide, jamais « 0 » ni « - ».

## Grille figée

`mf-grid--sticky` fige la ligne d'en-têtes au défilement vertical, et la colonne `mf-sticky-col` (la catégorie) au défilement horizontal. Un trait `border-strong` sépare la colonne figée du reste, comme le volet figé d'Excel. C'est indispensable pour la vue Historique sur 12 mois et sur mobile.

## Règles

- Montants alignés à droite (`mf-amt`), chiffres tabulaires, « € » après le nombre avec une espace insécable.
- Pas de zébrure par défaut : le survol utilise `surface-sunken`.
- Sur mobile, la grille défile horizontalement dans `mf-scroll`, avec la première colonne figée.
- Une cellule cliquable s'ouvre dans la barre de formule (FormulaBar) pour montrer son calcul.
