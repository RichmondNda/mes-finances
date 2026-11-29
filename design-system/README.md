Mes Finances se présente comme une feuille de calcul lumineuse, conçue par quelqu'un qui maîtrise à la fois les tableurs et le design. Le fond est blanc pur, la grille fine, et le vert tableur signale ce qui est sélectionné ou actionnable. Chaque chiffre est aligné, signé et explicable. On doit s'y sentir comme dans son fichier Excel, en mieux rangé.

## Principes

1. **La grille est l'interface.** Budgets, opérations, historique et épargne s'affichent dans la même grille (SheetGrid). Les indicateurs sont des cellules nommées soudées (KpiCard), pas des cartes flottantes.
2. **Chaque chiffre s'explique.** Un clic sur un total affiche son calcul dans la barre de formule (FormulaBar). Aucun total ne doit rester une boîte noire.
3. **Lumineux et net.** Fond `bg` blanc pur, lignes `grid` d'un pixel, aucune ombre sur les feuilles, angles presque droits (`radius-sm`, `radius-md`). La couleur reste rare et a toujours une raison d'être.
4. **La couleur porte un sens, jamais seule.** `brand` pour la sélection et l'action, la mise en forme conditionnelle `positive` / `warning` / `negative` pour l'état d'un budget. Un signe, un pourcentage ou un mot accompagne toujours la couleur.
5. **Pensé pour le mobile, dense sur ordinateur.** Les lignes mesurent 36 px sur ordinateur et 44 px sur mobile. Sur petit écran, la grille défile horizontalement avec la première colonne figée.

## Ton et rédaction

- Vouvoiement, phrases courtes, verbes à l'infinitif sur les boutons : « Ajouter une opération », « Exporter en .xlsx ».
- Casse de phrase partout, y compris dans les en-têtes de colonnes. Jamais de capitales.
- Énoncer le fait : « Dépassé de 16,50 € », « Ajouté en C14 ». Pas d'émoji ni de point d'exclamation.
- Montants au format français, avec « € » après une espace insécable : `1 182,26 €`. Dates courtes `28/11` dans les grilles, mois en toutes lettres dans les titres.

## Couleurs

- Les feuilles et les cellules sont en `bg` / `surface` (blanc). La « chrome » du tableur (en-têtes de colonnes, numéros de ligne, onglets inactifs, barre de formule) est en `surface-header`. Le survol d'une ligne passe en `surface-sunken`.
- Les lignes de grille et les filets sont en `grid`. Les contours de champs et le double trait des totaux sont en `border-strong`.
- Texte en `ink`. En-têtes, numéros de ligne, dates et aides en `ink-muted`. Les deux restent lisibles sur `bg`, `surface-header`, `surface-sunken` et `brand-soft`, dans les deux thèmes.
- `brand` (vert tableur) sert au cadre de la cellule sélectionnée, au bouton principal, à l'onglet actif et à la série principale des graphiques. Le texte posé sur un aplat `brand` utilise `on-brand`. La plage sélectionnée et la colonne active utilisent `brand-soft`.
- Mise en forme conditionnelle : fond `positive-soft`, `warning-soft` ou `negative-soft`, avec le texte dans la couleur pleine correspondante.
- Les dépenses courantes restent en `ink`. Le rouge est réservé aux dépassements, aux soldes négatifs et aux erreurs ; les revenus passent en `positive`.
- `chart-1` à `chart-8` servent uniquement aux graphiques et aux pastilles de catégorie. Chaque catégorie garde sa couleur partout, et `chart-8` est réservé à « Autres ».
- Le thème clair est la référence. Le thème sombre en est dérivé (fond vert nuit, mêmes rôles) et suit le réglage du système.

## Typographie

- IBM Plex Sans (`--font-sans`) pour tout le texte, et IBM Plex Mono (`--font-mono`) pour ce qui relève de la mécanique du tableur : références de cellules, numéros de ligne, barre de formule. Les deux se chargent depuis Google Fonts.
- `display` pour le seul chiffre héros d'un écran (le solde), `title-1` pour le titre de feuille, `title-2` et `title-3` pour les blocs et les lignes de groupe.
- `cell` pour le contenu des cellules (14 px, dense mais lisible), `cell-strong` pour les totaux et les boutons, `amount` pour les cellules nommées, `label` pour les en-têtes de colonnes, `caption` pour les variations et les aides, `ref` et `formula` en police mono.
- Chiffres toujours tabulaires (`mf-num`). Rien en dessous de 12 px. Les champs de saisie passent à 16 px sur mobile.

## Chiffres

Les chiffres sont le contenu de l'application ; leur composition doit être irréprochable.

- Format français : espace insécable pour les milliers, virgule décimale, deux décimales dans les grilles, « € » après une espace insécable : `1 182,26 €`. Les indicateurs arrondis (« 374 € ») sont réservés aux étiquettes de graphiques.
- Chiffres tabulaires et alignés partout (`mf-num`) : dans une colonne, les virgules tombent exactement les unes sous les autres.
- Négatifs avec le vrai signe moins « − » (U+2212), jamais un trait d'union. Option comptable `(54,30 €)` pour la vue Historique et les exports.
- Zéros grisés (`mf-zero`). Une valeur absente laisse la cellule vide.
- Variations toujours signées et avec leur référence : « +8,4 % vs oct. ».
- Pourcentages sans décimale dans les grilles (« 92 % »), avec une décimale dans les indicateurs (« 33,8 % »).

## États et interactions

Chaque composant documente ses états, et l'application les couvre tous : survol, sélection, édition, focus clavier, chargement (squelettes `mf-skel`), erreur, désactivé, lecture seule, vide. CellStates en donne la référence pour la grille. Les transitions durent `duration-fast` (sélection, survol) ou `duration-base` (menus, panneaux), sans rebond. Toute action peut être annulée par une notification ou Ctrl Z ; la confirmation par fenêtre (Dialog) est réservée aux actions groupées.

## Clavier

L'application se pilote au clavier comme un tableur : flèches pour se déplacer, Entrée pour éditer, Tab pour valider à droite, Échap pour annuler, N pour une nouvelle opération, [ et ] pour changer de mois, ? pour l'aide. La liste complète est dans Shortcuts.

## Surfaces

La grille reste toujours visible. L'édition d'une opération s'ouvre dans un panneau latéral (Drawer), les confirmations dans une fenêtre (Dialog) et les actions rapides dans un menu contextuel (ContextMenu). Ces trois surfaces flottent au-dessus du voile `scrim` avec l'ombre `shadow-pop`, et renvoient le focus à la cellule d'origine à leur fermeture.

## Grille, espacement, rayons

- Dimensions de la grille : `cell-height` (36 px), `header-height` (28 px), `rownum-width` (40 px), `control-height` (36 px).
- Espacement sur une base de 4 px : `space-3` pour le rembourrage horizontal des cellules, `space-4` pour les panneaux sur mobile, `space-6` entre les feuilles, `space-8` pour les marges sur ordinateur.
- `radius-xs` pour le cadre de sélection et la poignée de recopie, `radius-sm` pour les boutons, champs, badges et onglets, `radius-md` pour les feuilles, menus et notifications. `radius-pill` est réservé aux pastilles de catégorie.
- Seul ce qui flotte porte une ombre (`shadow-pop`) : menus, notifications, fenêtres, bouton d'ajout.

## Signatures

Ces détails donnent à l'application sa personnalité. Ils doivent rester cohérents d'un écran à l'autre.

- **La cellule sélectionnée** : un cadre `brand` de 2 px, avec la poignée de recopie carrée de 7 px en bas à droite.
- **Le double trait comptable** au-dessus de chaque ligne de total.
- **La barre de formule** en haut de chaque feuille.
- **Les barres de données** dans les cellules, pour comparer le prévu et le réel.
- **Les onglets de feuille** pour naviguer sur ordinateur, comme dans un classeur.

## Focus et accessibilité

Le focus clavier reprend l'aspect de la sélection : un contour `focus-ring` plein de 2 px. Il atteint au moins 3:1 de contraste sur tous les fonds. Les cibles tactiles mesurent au moins 44 px sur mobile. Toutes les grilles sont de vrais tableaux HTML, avec des en-têtes `th`.

## Graphiques

- La série principale est en `brand`, les catégories en `chart-*`. Le quadrillage est horizontal seulement, en `grid`. Les graduations sont en `caption` `ink-muted`.
- Les séries sont étiquetées directement sur le graphique. Le titre énonce le constat (« Le solde baisse depuis trois mois »).
- Pour comparer le prévu et le réel : le prévu en trait, le réel en aplat.

## Iconographie

Icônes au trait, dans le style Lucide : grille de 24 px, trait de 1,75, extrémités arrondies, `currentColor`. Elles mesurent 16 px dans les boutons et les onglets, 20 px dans la navigation mobile. Une icône accompagne toujours un mot ; si elle est seule, elle porte un `aria-label`. Il n'y a pas de logo pour l'instant : le nom « Mes Finances » s'écrit en `title-3`.

## Composants

Les composants sont des classes CSS préfixées `mf-`, définies dans `components/bundle.css`, qui ne lisent que les variables de `tokens.json`. Ils se transposent tels quels en composants Vue dans l'application Nuxt. Chaque composant a son guide et son aperçu :

- **Feuille** : SheetGrid, CellStates, FormulaBar, Shortcuts.
- **Données** : KpiCard, BudgetGauge, TransactionRow, Chart.
- **Saisie** : AmountInput, CategoryChip, ImportWizard.
- **Surfaces** : Drawer, Dialog, ContextMenu.
- **Navigation** : SheetTabs, BottomNav, MonthPicker, Tabs.
- **Actions et retours** : Button, Badge, Toast, EmptyState.
