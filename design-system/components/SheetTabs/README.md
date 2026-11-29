# SheetTabs

La navigation principale sur bureau, sous la forme d'onglets de feuille comme dans un classeur. Ils sont fixés en bas de la fenêtre.

## Règles

- Cinq feuilles dans cet ordre : Accueil, Budget, Opérations, Épargne, Historique.
- L'onglet actif a un fond `bg`, un texte `brand`, un trait `brand` de 2 px sous le libellé et `aria-current="page"`. Les autres onglets se fondent dans `surface-header`.
- Le bouton « Ajouter une opération » se place à droite des onglets (`mf-sheettabs__add`).
- Sur mobile, ils sont remplacés par BottomNav.
