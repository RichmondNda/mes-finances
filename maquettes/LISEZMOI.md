# Maquettes

Ces fichiers sont la source des maquettes réalisées dans l'outil de design. Ils servent de **référence de mise en page, de textes et de comportements**, pas de code à reprendre tel quel.

- Ils utilisent un format propre à l'outil de design (`<x-dc>`, `<sc-for>`, `<sc-if>`, `{{ … }}`) et ne s'ouvrent pas seuls dans un navigateur.
- Le balisage HTML et les classes `mf-*` sont, eux, exactement ceux du design system : on peut les recopier dans les composants Vue.
- La partie `<script type="text/x-dc">` de chaque fichier montre les données d'exemple et les calculs attendus (format des montants, états des barres, formules).
- `styles/app.css` contient la coque de l'application (barre du haut, contenu, téléphone) : à transformer en layout Nuxt.

| Fichier | Écran | Largeur |
| --- | --- | --- |
| `Main.dc.html` | Accueil, bureau | 1440 px, fluide |
| `Budget.dc.html` | Budget, bureau (sélection de ligne et barre de formule interactives) | 1440 px, fluide |
| `Historique.dc.html` | Historique 12 mois, bureau (bascule du format des négatifs) | 1440 px, fluide |
| `Epargne.dc.html` | Épargne, bureau | 1440 px, fluide |
| `Mobile-Accueil.dc.html` | Accueil, mobile | 390 × 844 |
| `Mobile-Saisie.dc.html` | Saisie rapide, mobile (interactive) | 390 × 844 |

Les chiffres sont des exemples cohérents entre eux : ils servent de jeu d'essai pour les tests (voir `docs/cahier-des-charges.md`).
