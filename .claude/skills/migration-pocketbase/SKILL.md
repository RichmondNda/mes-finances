---
name: migration-pocketbase
description: Ajouter ou modifier une collection, un champ, un index ou une règle d'accès PocketBase dans Mes Finances. À utiliser pour tout changement du modèle de données.
---

# Modifier le modèle de données PocketBase

Le schéma vit uniquement dans `pocketbase/pb_migrations/`. On ne modifie jamais une collection à la main dans l'interface d'administration sans écrire la migration correspondante.

## Procédure

1. **Vérifier le modèle** dans `docs/cahier-des-charges.md`, section « Modèle de données ». Si le changement n'y figure pas, le proposer à l'utilisateur avant de coder, puis mettre le document à jour.
2. **Vérifier la version de PocketBase** épinglée dans `pocketbase/get.sh`, et consulter la documentation des migrations JavaScript de **cette version** (l'API a changé entre versions : ne pas écrire de mémoire).
3. **Créer une nouvelle migration** (`./pocketbase migrate create "<description_courte>"`), jamais modifier une migration déjà appliquée. Elle contient un `up` et un `down` qui l'annule.
4. **Appliquer les règles du projet** :
   - Montants : champ `number`, `onlyInt: true`, `min: 0`. Toujours en centimes.
   - Chaque collection métier a un champ `user` (relation vers `users`, obligatoire, `cascadeDelete: true`).
   - Règles d'accès, toutes les cinq (`listRule`, `viewRule`, `createRule`, `updateRule`, `deleteRule`) :
     `@request.auth.id != "" && user = @request.auth.id`
     Pour `createRule`, ajouter `&& @request.body.user = @request.auth.id` (syntaxe selon la version).
   - `users` : `createRule = null` (inscription fermée).
   - Index uniques indiqués dans le cahier des charges (par exemple `user, category, month` sur `budgets`).
   - Les `select` utilisent les valeurs du cahier des charges (`income`, `fixed`, `variable`, `saving` ; `manual`, `import` ; `chart-1` à `chart-8`).
5. **Mettre à jour les types** TypeScript des enregistrements (`web/types/pocketbase.ts`) et le **jeu d'essai** (`pocketbase/seed`).
6. **Tester l'isolement** : le test d'intégration crée deux utilisateurs et vérifie que le second ne peut ni lister, ni lire, ni modifier, ni supprimer les enregistrements du premier sur la collection touchée. Ce test est obligatoire pour toute nouvelle collection.

## Contrôle final

- [ ] La migration s'applique sur une base vide (`rm -rf pb_data && ./pocketbase migrate up`) et s'annule (`migrate down`).
- [ ] Les cinq règles d'accès sont renseignées ; aucune n'est vide (`""` signifie « tout le monde »).
- [ ] Aucun montant n'est stocké en décimal.
- [ ] Le test d'isolement passe.
- [ ] `docs/cahier-des-charges.md` reflète le nouveau schéma.
