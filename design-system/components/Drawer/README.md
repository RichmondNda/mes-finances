# Drawer

Le panneau latéral d'édition d'une opération. Il glisse depuis la droite sur ordinateur, et s'ouvre en plein écran depuis le bas sur mobile. La grille reste visible derrière, sous le voile `scrim`, pour que l'on garde le contexte.

## Anatomie

En-tête (titre, référence de ligne, fermeture), corps (sens, montant, libellé, date, catégorie), pied fixé en bas (Supprimer à gauche, Annuler et Enregistrer à droite, sur `surface-header`).

## Règles

- Largeur de 400 px sur ordinateur, 100 % sur mobile. Ombre `shadow-pop`.
- `role="dialog"`, `aria-modal="true"`. Le focus va au montant à l'ouverture, reste piégé dans le panneau et revient sur la ligne à la fermeture.
- Échap ferme sans enregistrer. Ctrl + Entrée enregistre.
- Une modification non enregistrée demande confirmation avant la fermeture.
