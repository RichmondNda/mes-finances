# Mes Finances — instructions pour Claude Code

Application web personnelle de suivi de budget qui remplace un fichier Excel « Budget mensuel ». Un seul utilisateur, synchronisée entre PC et téléphone, qui compare chaque mois le budget **prévu** aux opérations **réelles**.

Lis dans cet ordre avant d'écrire du code :

1. `docs/cahier-des-charges.md` : le quoi (fonctionnalités, données, sécurité).
2. `docs/etapes.md` : le plan de travail, avec les critères d'acceptation de chaque étape.
3. `design-system/README.md`, puis le guide de chaque composant dans `design-system/components/<Nom>/README.md`.
4. `maquettes/` : la référence visuelle de chaque écran (voir `maquettes/LISEZMOI.md`).

## Stack (décidée, ne pas changer sans demander)

| Couche | Choix |
| --- | --- |
| Interface | Nuxt (dernière version stable), **SPA générée en statique** (`ssr: false`, `nuxi generate`), TypeScript, Vue 3 `<script setup>` |
| PWA | `@vite-pwa/nuxt` : installable sur téléphone, lecture hors ligne |
| Backend | **PocketBase** (dernière version stable, version épinglée) : API REST, auth, temps réel, sauvegardes |
| Données | SQLite de PocketBase, volume `pb_data` |
| Accès aux données | SDK JavaScript `pocketbase` côté client |
| Import / export | SheetJS (`xlsx`) dans le navigateur |
| Graphiques | Composants Vue en **SVG maison** (2 types : courbe et barres prévu / réel), pas de bibliothèque |
| Styles | `design-system/tokens.css` + `design-system/components/bundle.css` (classes `mf-*`). **Pas de Tailwind** : un seul système de styles |
| Tests | Vitest pour la logique de calcul et d'import ; Playwright pour un test de bout en bout (connexion, saisie) |
| Déploiement | Un seul `Dockerfile` : build Nuxt, puis copie de `.output/public` dans `pb_public` d'une image PocketBase. Déployé par **Dokploy** sur le VPS, derrière Traefik (HTTPS). |

Il n'y a **aucun code serveur à écrire** hormis les migrations PocketBase, et éventuellement un hook si une règle ne peut pas s'exprimer autrement.

## Arborescence cible

```
mes-finances/
├── CLAUDE.md
├── Dockerfile
├── .dockerignore
├── .github/workflows/ci.yml
├── pocketbase/
│   ├── get.sh                   # télécharge le binaire PocketBase épinglé
│   ├── pb_migrations/           # schéma versionné (collections, index, règles d'accès)
│   ├── pb_hooks/                # hooks (valeurs par défaut de users)
│   └── seed/                    # jeu d'essai novembre 2026 (seed.mjs + données JSON)
├── web/                         # application Nuxt
│   ├── nuxt.config.ts
│   ├── assets/css/              # tokens.css + bundle.css copiés depuis design-system/
│   ├── components/              # composants Vue = composants du design system
│   ├── composables/             # usePocketBase, useMonth, useBudget, useFormat…
│   ├── utils/                   # money.ts, dates.ts, calculs purs testés
│   ├── pages/                   # index (Accueil), budget, operations, epargne, historique, import, login
│   └── tests/
├── design-system/               # fourni, référence (ne pas modifier sans demander)
├── maquettes/                   # fourni, référence visuelle
└── docs/
```

## Règles non négociables

### Argent
- Montants stockés en **centimes, entiers** (`number` PocketBase avec `onlyInt`). Jamais de flottant pour un montant stocké.
- Toujours positifs en base ; le sens (entrée ou sortie) vient du `type` du groupe de catégorie.
- Une seule fonction de formatage, `formatEur(cents, { signed, accounting })`, dans `utils/money.ts`, testée :
  - format français `1 182,26 €`, espace insécable (U+00A0) pour les milliers et avant « € » ;
  - négatif avec le vrai signe moins `−` (U+2212), ou entre parenthèses `(54,30 €)` en mode comptable ;
  - zéro affiché grisé (classe `mf-zero`) ; valeur absente = cellule vide.
- Une seule fonction de saisie, `parseEur(text)`, qui accepte `54,30`, `54.30`, `1 234,5` et renvoie des centimes ; elle aussi est testée.
- Les totaux ne sont **jamais stockés** : ils se calculent à partir des opérations et des budgets (`utils/budget.ts`, fonctions pures testées).

### Design
- Utiliser **exactement** les classes et variables du design system (`mf-grid`, `mf-cell--selected`, `mf-databar`, `mf-kpis`, `mf-formula`, `mf-sheettabs`, etc.). Ne pas inventer de couleur, de taille ni d'ombre : tout vient de `tokens.css`.
- Chaque composant Vue correspond à un composant du design system et reprend son guide : états, accessibilité, clavier.
- Les maquettes donnent la mise en page, les textes et les comportements. En cas de doute, la maquette fait foi pour la mise en page, le design system pour les détails.
- Thème clair par défaut, sombre selon le système (`[data-theme="dark"]`, déjà défini dans `tokens.css`).
- Interface entièrement en français : vouvoiement, casse de phrase, pas d'émoji.

### Accessibilité
- Les grilles sont de vrais `<table>` avec des `<th>`. Les boutons sont de vrais `<button>`.
- Navigation dans la grille au clavier (flèches, Entrée, Tab, Échap), comme décrit dans `design-system/components/Shortcuts/README.md`.
- Contraste déjà validé dans les tokens : ne pas le dégrader.

### Sécurité
- Règles d'accès PocketBase sur **chaque** collection : `@request.auth.id != "" && user = @request.auth.id` (lecture et écriture).
- Inscription fermée après la création du compte (`createRule` de `users` = `null`).
- Aucun secret dans le dépôt. Les identifiants d'administration et le stockage S3 se configurent dans l'interface d'administration ou par variables d'environnement Dokploy.

## Skills du projet (`.claude/skills/`)

- `composant-design-system` : pour tout composant d'interface.
- `migration-pocketbase` : pour tout changement du modèle de données.
- `verifier-ecran` : avant de déclarer un écran terminé (s'appuie sur la skill `webapp-testing` d'Anthropic si elle est installée).

N'utilise pas de skill générique de design (par exemple `frontend-design`) sur ce projet : l'identité visuelle est déjà fixée par le design system, et une skill qui propose ses propres choix esthétiques entrerait en conflit avec lui.

## Méthode de travail

- Avance **étape par étape** selon `docs/etapes.md`. À la fin de chaque étape, lance les tests, montre ce qui a été fait, puis attends la validation avant de passer à la suivante.
- Commits petits et explicites, en français (`feat: saisie rapide d'une opération`).
- Écris les tests des calculs **avant** de brancher l'interface.
- Si une décision n'est pas couverte par ces documents, pose la question au lieu de deviner.

## Commandes attendues

```bash
# première installation
./pocketbase/get.sh                                           # binaire PocketBase épinglé
cd web && npm install
cd pocketbase && ./pocketbase superuser upsert <email> <mot de passe>   # administrateur local

# développement
cd pocketbase && ./pocketbase serve --http 127.0.0.1:8090   # backend local
cd web && PB_ADMIN_EMAIL=… PB_ADMIN_PASSWORD=… npm run seed   # jeu d'essai (test@mes-finances.local / motdepasse-de-test)
cd web && npm run dev                                         # interface, proxy vers :8090
cd web && npm test                                            # Vitest (calculs + isolement PocketBase)
cd web && npm run test:e2e                                    # build + Playwright
# production
docker build -t mes-finances .
docker run -p 8090:8090 -v pb_data:/pb/pb_data mes-finances
```
