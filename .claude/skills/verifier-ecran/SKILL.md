---
name: verifier-ecran
description: Vérifier qu'un écran terminé de Mes Finances est conforme à sa maquette, au design system et au jeu d'essai, avant de le déclarer fini. À utiliser à la fin de chaque étape qui livre un écran.
---

# Vérifier un écran avant de le livrer

Un écran n'est pas terminé tant que cette vérification n'est pas faite. Si la skill `webapp-testing` d'Anthropic est installée, s'en servir pour piloter Playwright ; sinon, écrire directement le script Playwright.

## Procédure

1. **Préparer** : base de test avec le jeu d'essai (`pocketbase/seed`), backend et interface lancés en local, connexion avec le compte de test.
2. **Captures** de l'écran avec Playwright, enregistrées dans `web/tests/captures/<ecran>/` :
   - 1440 × 900 et 390 × 844 ;
   - thème clair et thème sombre (`colorScheme: 'dark'`) ;
   - soit 4 captures. Les regarder une à une.
3. **Comparer à la maquette** (`maquettes/<Ecran>.dc.html`, voir `maquettes/LISEZMOI.md`) : disposition, ordre des blocs, textes, présence de la barre de formule, des onglets, des badges. Noter chaque écart.
4. **Contrôler les chiffres** : avec le jeu d'essai de novembre 2026, l'écran doit afficher exactement les valeurs des maquettes (par exemple revenus `2 513,00 €`, dépenses `1 386,07 €`, épargne `850,00 €`, solde `276,93 €`). Un test Playwright vérifie au moins ces montants dans le DOM.
5. **Contrôler le design system** :
   - aucune couleur ni ombre en dehors des tokens (inspecter les styles calculés de 3 éléments au hasard) ;
   - montants : virgules alignées, `−` (U+2212) pour les négatifs, zéros grisés ;
   - états visibles : survol d'une ligne, sélection d'une cellule, focus clavier.
6. **Contrôler le clavier** : parcourir l'écran au clavier seul (Tab, flèches dans les grilles, Entrée, Échap) ; tout est atteignable et le focus est toujours visible.
7. **Contrôler l'accessibilité** : lancer `@axe-core/playwright` sur l'écran ; aucune violation « serious » ou « critical ».
8. **Contrôler le mobile** : à 390 px, rien ne déborde horizontalement (hors grilles dans `mf-scroll`), les cibles tactiles font au moins 44 px.

## Compte rendu

Terminer par un compte rendu court à l'utilisateur :
- les 4 captures (chemins) ;
- les écarts restants avec la maquette, s'il y en a, et pourquoi ;
- le résultat des tests (montants, clavier, axe).

Ne pas déclarer l'étape terminée s'il reste un écart non expliqué ou un montant faux.
