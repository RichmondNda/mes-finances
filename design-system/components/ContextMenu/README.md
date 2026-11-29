# ContextMenu

Le menu ouvert par un clic droit (ou un appui long sur mobile) sur une ligne ou une sélection de lignes, comme dans un tableur.

## Règles

- Chaque entrée a une icône de 16 px, un libellé à l'infinitif et son raccourci clavier en `ref` à droite.
- L'action destructive vient en dernier, après un séparateur, en `negative`.
- `role="menu"` et `role="menuitem"`. Les flèches haut et bas parcourent le menu, Entrée valide, Échap ferme. L'entrée active passe en `brand-soft`.
- Le menu ne propose que des actions disponibles aussi ailleurs : il fait gagner du temps, il ne cache rien.
