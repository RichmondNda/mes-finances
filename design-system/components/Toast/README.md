# Toast

Une notification brève, affichée en bas de l'écran après une action.

## Règles

- Confirmation : `role="status"`, disparaît au bout de 5 s, et propose « Annuler » quand l'action peut être défaite. Elle peut citer la cellule concernée (« Ajouté en C14 »).
- Erreur : `role="alert"`, reste affichée jusqu'à sa fermeture et indique où se trouve le problème (ligne, colonne).
- Une seule notification à la fois, avec l'ombre `shadow-pop` et l'arrondi `radius-md`.
