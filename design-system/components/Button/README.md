# Button

Déclenche une action ; un seul bouton principal par feuille.

## Variantes

- `mf-btn--primary` (aplat `brand`, texte `on-brand`) : l'action principale, par exemple « Ajouter une opération » ou « Enregistrer ».
- `mf-btn--secondary` (fond `bg`, contour `border-strong`) : « Exporter en .xlsx », « Annuler ».
- `mf-btn--ghost` (texte `brand`) : action légère dans une feuille.
- `mf-btn--danger` (texte et contour `negative`) : suppression, toujours suivie d'une confirmation ou d'une annulation possible.
- `mf-fab` : bouton d'ajout flottant sur mobile quand la barre de navigation est masquée.

## États

| État | Rendu |
| --- | --- |
| Survol | `primary` éclairci de 8 % ; `secondary` sur `surface-header` ; `ghost` sur `brand-soft` |
| Appui | décalage de 1 px vers le bas |
| Focus clavier | contour `focus-ring` 2 px, décalé de 1 px |
| Chargement | `mf-btn--loading` + `mf-spinner`, libellé au participe (« Enregistrement… »), `aria-busy="true"` |
| Désactivé | opacité 45 %, curseur interdit ; préférer expliquer pourquoi plutôt que désactiver |

## Règles

Hauteur `control-height` sur ordinateur, 44 px sur mobile ; angles `radius-sm` ; libellé à l'infinitif ; un bouton sans texte porte un `aria-label`.
