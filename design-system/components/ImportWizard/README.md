# ImportWizard

L'assistant de reprise du fichier Excel actuel, en trois étapes : Fichier, Correspondance, Vérification.

## Étape Correspondance

- Une ligne de la grille par ligne du fichier, avec son numéro d'origine en `ref` : on retrouve facilement sa ligne dans Excel.
- La colonne « Catégorie Mes Finances » est une liste déroulante. Les associations proposées automatiquement sont déjà remplies ; celles qui restent à choisir sont en `mf-cell--warn`.
- Un aperçu des deux premiers mois permet de vérifier les montants.
- Le bas de l'assistant résume la situation par des badges (« 41 lignes reconnues », « 2 à associer »). « Continuer » reste possible : les lignes non associées vont dans « Autres ».

## Étape Vérification

Les totaux mensuels de l'import sont comparés à ceux du fichier. Tout écart est signalé en `negative`, avec la ligne qui en est la cause.

## Règles

- Étapes numérotées en `ref` : faite (`brand-soft`), en cours (`brand` plein), à venir (contour `grid`).
- Rien n'est écrit dans les données avant la validation finale. « Retour » ne fait rien perdre.
