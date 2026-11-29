# Chart

Les graphiques de Mes Finances : sobres, sans décor, construits comme ceux d'un service de données financières. Deux formes couvrent la V1.

## Courbe du solde (évolution dans le temps)

- Une seule série en `brand`, trait de 2,25 px, aire teintée à 8 %.
- Le seuil de confort est une ligne pointillée `warning`, étiquetée directement. Les points sous le seuil prennent un contour `warning`.
- Quadrillage horizontal seulement, en `grid`. Graduations rondes (0, 100, 200…) en `caption` `ink-muted`.
- Seuls le premier point et le point le plus bas sont étiquetés.

## Prévu contre réel (comparaison par catégorie)

- Le **prévu** est un contour pointillé `border-strong` ; le **réel** est un aplat `brand` posé à l'intérieur. Si le réel dépasse le prévu, il passe en `negative` et déborde du contour.
- La valeur « réel / prévu » est écrite au bout de chaque barre.
- Barres horizontales, triées dans l'ordre du budget, avec les noms de catégories à gauche.

## Règles communes

- Le titre énonce le constat, chiffre compris (« Le solde est passé sous 100 € six mois sur onze »), et non le sujet.
- Une ligne de sous-titre précise la mesure et la période.
- Les séries sont étiquetées directement ; une légende n'apparaît que si le graphique a plus de deux codes visuels.
- Chaque graphique a un `aria-label` qui dit ce qu'il montre, et ses données restent accessibles dans la grille voisine.
- Pour la répartition entre catégories, utiliser des barres horizontales triées, jamais un camembert de plus de cinq parts.
