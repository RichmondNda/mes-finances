# Plan de travail

Chaque étape se termine par : tests au vert, courte démonstration, validation de l'utilisateur. Aucune étape ne commence avant la validation de la précédente.

## Étape 1 — Socle
- Initialiser le dépôt avec l'arborescence de `CLAUDE.md`, puis Nuxt (SPA, TypeScript) et PocketBase (binaire épinglé, ignoré par git, téléchargé par un script `pocketbase/get.sh`).
- Copier `design-system/tokens.css` et `design-system/components/bundle.css` dans `web/assets/css/`, chargés globalement ; police IBM Plex Sans et Mono.
- Écrire `utils/money.ts` (`formatEur`, `parseEur`) et ses tests.
- **Acceptation** : `npm test` passe ; une page de démonstration affiche une grille `mf-grid` correctement stylée en clair et en sombre.

## Étape 2 — Données et authentification
- Migrations PocketBase pour les 6 collections, les index et les règles d'accès (voir le cahier des charges).
- Script de jeu d'essai (`pocketbase/seed`) reprenant les chiffres des maquettes de novembre 2026.
- Page `/login` ; garde de route ; composable `usePocketBase` (instance unique, session persistée, abonnements temps réel).
- **Acceptation** : un second compte ne peut ni lire ni écrire les données du premier (test) ; la création de compte est refusée après le premier.

## Étape 3 — Calculs
- `utils/budget.ts` : toutes les fonctions du cahier des charges, avec leurs tests sur le jeu d'essai.
- **Acceptation** : novembre 2026 donne exactement revenus 2 513,00 €, dépenses 1 386,07 €, épargne 850,00 €, solde 276,93 €.

## Étape 4 — Coque et navigation
- Barre du haut (marque, sélecteur de mois, actions), barre de formule, SheetTabs (bureau) et BottomNav (mobile), raccourcis clavier globaux (`N`, `[`, `]`, `?`).
- **Acceptation** : la navigation est conforme aux maquettes à 1440 px et à 390 px.

## Étape 5 — Saisie rapide et opérations
- Composants AmountInput, CategoryChip, Drawer, Toast (avec annulation), ContextMenu, Dialog.
- Page `/operations` : grille, édition, suppression, suppression groupée.
- **Acceptation** : une opération se saisit en moins de 10 secondes sur mobile ; elle apparaît en temps réel sur un autre appareil ouvert.

## Étape 6 — Budget
- Grille groupée avec édition du prévu dans la cellule, barre de formule liée à la sélection, barres de données, « Copier sur le mois suivant ».
- Gestion des lignes : ajouter une ligne dans un groupe, renommer, changer la couleur, réordonner, archiver et désarchiver (voir le cahier des charges).
- **Acceptation** : conforme à `Budget.dc.html` ; navigation complète au clavier ; une ligne ajoutée apparaît dans son groupe et dans les totaux, une ligne archivée disparaît du budget mais pas de l'historique.

## Étape 7 — Accueil
- Cellules nommées, grille des variables, courbe du solde (composant SVG), dernières opérations, résumé du patrimoine.
- **Acceptation** : conforme à `Main.dc.html` et `Mobile-Accueil.dc.html`.

## Étape 8 — Épargne et Historique
- Épargne : grille des supports, mise à jour de valeur, courbe de la valeur et du versé.
- Historique : grille figée sur 12 mois, mise en forme conditionnelle, bascule du format des négatifs, graphique des dépenses, export `.xlsx`.
- **Acceptation** : conforme à `Epargne.dc.html` et `Historique.dc.html`.

## Étape 9 — Import Excel
- ImportWizard en 3 étapes (voir le cahier des charges) ; tests sur un fichier d'exemple reproduisant la structure du fichier de l'utilisateur.
- **Acceptation** : l'import du vrai fichier redonne les totaux mensuels du fichier, au centime près.
- **Reprise** le 30/11/2026, avec le fichier réel (feuille « Budget mensuel », nov. 2025 → juin 2027). Décisions :
  - mois en cours et à venir : prévu seulement, modifiable ensuite dans le Budget ;
  - un total saisi à la main sans ligne détaillée (75 € de dépenses occasionnelles en février 2026) se range sur une ligne depuis l'étape Vérification ;
  - le groupe d'une ligne se choisit à l'étape Correspondance (« Argent Famille » en dépenses variables).

## Étape 10 — PWA, déploiement et sauvegardes
- PWA : manifeste, icône (monogramme : cellule sélectionnée avec poignée, vert `#107c41`), cache de lecture.
- `Dockerfile` multi-étapes, `.github/workflows/ci.yml` (lint, tests, build de l'image).
- Déploiement Dokploy : volume `pb_data`, domaine, HTTPS.
- Sauvegarde S3 planifiée dans PocketBase ; test de restauration documenté dans `docs/exploitation.md`.
- **Acceptation** : l'application est installée sur le téléphone ; une restauration de sauvegarde a été faite avec succès.
