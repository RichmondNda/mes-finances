# Dialog

Une fenêtre de confirmation, réservée aux actions graves ou groupées (supprimer plusieurs lignes, remplacer un import). Pour une seule ligne, on préfère une notification avec « Annuler ».

## Règles

- Le titre est une question qui reprend l'action et sa quantité (« Supprimer 3 opérations ? »). Le texte dit précisément ce qui va se passer, montants compris.
- Le bouton de confirmation répète le verbe (« Supprimer 3 opérations »), jamais « OK » ni « Oui ».
- `role="alertdialog"`. Le focus va sur « Annuler », et Échap annule.
- Largeur maximale de 420 px, pied sur `surface-header`, voile `scrim`.
