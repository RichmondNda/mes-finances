# CategoryChip

Une puce pour choisir une catégorie dans la saisie rapide et dans les filtres. Elle a la forme d'une cellule : angles `radius-sm`, contour `grid`.

## Règles

- Chaque catégorie garde la même couleur `chart-*` dans la grille, les puces et les graphiques. `chart-8` est réservé à « Autres ».
- La puce choisie (`aria-pressed="true"`) passe en `brand-soft`, avec un double contour `brand`.
- Les catégories récentes apparaissent en premier. Le nom est toujours écrit en entier : la pastille de couleur sert seulement de repère.
