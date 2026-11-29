# CellStates

La référence de tous les états d'une cellule de grille. Chaque écran qui affiche une grille doit couvrir ces huit états.

| État | Classe | Rendu |
| --- | --- | --- |
| Normal | aucune | `ink` sur `bg` |
| Survol | `mf-cell--hover` (automatique sur la ligne) | fond `surface-sunken` |
| Sélection | `mf-cell--selected` | cadre `brand` 2 px + poignée de recopie |
| Édition | `mf-cell--editing` | cadre `brand` 2 px + halo `brand-soft` 3 px + curseur clignotant |
| Erreur | `mf-cell--error` | cadre `negative` 2 px + triangle d'angle, comme un commentaire Excel |
| Calculée | `mf-cell--readonly` | texte `ink-muted` sur `surface-sunken` |
| Zéro | `mf-zero` | `ink-muted`, graisse normale |
| Chargement | `mf-skel` | barre animée `surface-header` → `grid` |

## Règles

- Une seule cellule sélectionnée ou en édition à la fois.
- Une erreur n'efface jamais la saisie : la valeur fautive reste visible pour être corrigée.
- Les animations (curseur, chargement) s'arrêtent si l'utilisateur a demandé de réduire les animations.
