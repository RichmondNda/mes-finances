# Mes Finances — cahier des charges (version développeur)

## Objectifs de la V1

1. Saisir une opération en moins de 10 secondes, sur téléphone comme sur PC.
2. Voir d'un coup d'œil le solde du mois, l'écart au budget et le taux d'épargne.
3. Suivre l'épargne et les investissements (Livret A, PEA, compte-titres, autres) mois par mois.
4. Retrouver la vue annuelle sur 12 mois du fichier Excel actuel, exportable en `.xlsx`.
5. Reprendre l'historique Excel existant par import, sans ressaisie.

Hors périmètre : connexion bancaire, multi-utilisateurs, multi-devises, cours de bourse en direct, saisie hors ligne.

## Écrans

| Écran | Route | Question à laquelle il répond | Maquette |
| --- | --- | --- | --- |
| Connexion | `/login` | — | (aucune ; formulaire simple avec le design system) |
| Accueil | `/` | Où en suis-je ce mois-ci ? | `Main.dc.html`, `Mobile-Accueil.dc.html` |
| Budget | `/budget` | Combien je prévois, et où j'en suis ? | `Budget.dc.html` |
| Opérations | `/operations` | Qu'ai-je dépensé ? | (grille TransactionRow, comme Budget) |
| Épargne | `/epargne` | Combien j'ai mis de côté ? | `Epargne.dc.html` |
| Historique | `/historique` | Comment s'est passée l'année ? | `Historique.dc.html` |
| Saisie rapide | panneau (bureau) / page `/ajouter` (mobile) | J'ajoute une opération | `Mobile-Saisie.dc.html`, composant Drawer |
| Import | `/import` | Je reprends mon fichier Excel | composant ImportWizard |

Navigation : onglets de feuille en bas de l'écran sur bureau (SheetTabs) ; barre de cinq cases sur mobile (BottomNav), avec l'ajout au centre.

Choix du mois (MonthPicker) : les flèches avancent ou reculent d'un mois. Un clic sur le libellé ouvre un panneau avec l'année (et ses flèches) et la grille des 12 mois, pour aller à n'importe quel mois en deux clics. Les mois futurs ne sont proposés que sur l'écran Budget.

### Accueil
- Barre de formule : `= Revenus − Dépenses − Épargne` avec les valeurs.
- Cellules nommées (KpiCard) : solde disponible (héros), revenus, dépenses, épargne, reste à dépenser ; chacune avec sa variation par rapport au mois précédent.
- Grille « Dépenses variables · prévu et réel » avec barres de données (BudgetGauge) et alertes à 90 % et 100 %.
- Courbe du solde sur 12 mois, avec un seuil de confort (paramètre utilisateur, 100 € par défaut).
- Cinq dernières opérations ; résumé du patrimoine.

### Budget
- Grille complète groupée : Revenus, Dépenses fixes, Dépenses variables, Épargne et investissements, chaque groupe suivi de sa ligne de total.
- Colonnes : Prévu, Réel, Écart (positif = favorable), Consommé.
- Le prévu se modifie directement dans la cellule (état édition de CellStates).
- Le réel se modifie aussi dans la cellule (Entrée, F2, double-clic ou un chiffre tapé). La valeur tapée est le **nouveau total** du mois. Le réel restant la somme des opérations, la différence devient une opération « Ajustement », datée d'aujourd'hui si le jour tombe dans le mois affiché, sinon du dernier jour du mois (mois passé) ou du premier (mois futur). Une baisse n'est possible que sur l'épargne, où elle devient un retrait. Pour une dépense ou un revenu, une baisse est refusée avec un message (il faut modifier ou supprimer l'opération concernée). L'ajustement est annulable.
- Chaque groupe a une couleur, choisie parmi les 8 du design system (bouton « Couleur du groupe » sur son en-tête). Par défaut, c'est celle du type : vert pour les revenus, bleu pour les fixes, ambre pour les variables, violet pour l'épargne. Elle donne une bande à gauche de chaque ligne du groupe, et un fond teinté à l'en-tête et à la ligne de total.
- Clic sur une ligne : sa formule s'affiche dans la barre de formule (« = SOMME(Shopping, novembre) · 2 opérations = 136,50 € »).
- Action « Copier sur le mois suivant ».
- Panneau « À surveiller » : les catégories à 90 % ou plus.
- Gestion des lignes (catégories) dans chaque groupe :
  - « Ajouter une ligne » en fin de groupe : nom, couleur proposée (modifiable), puis prévu du mois ;
  - menu contextuel (ContextMenu) sur une ligne : ajouter une opération, renommer, changer la couleur, monter, descendre, archiver ;
  - une ligne archivée disparaît du budget (son prévu ne compte plus) mais reste dans l'historique, avec le badge « Archivée » ; elle peut être désarchivée. Exception : si elle a des opérations dans le mois affiché, elle reste visible avec le badge « Archivée », pour que les totaux réels tombent juste ;
  - une ligne archivée peut être **supprimée** depuis le bloc « Lignes archivées ». Ses opérations, ses prévus et ses relevés de valeur sont supprimés avec elle, après une confirmation qui donne leur nombre et prévient que les totaux des mois passés changeront. La suppression est annulable quelques secondes ;
  - les quatre groupes (Revenus, Dépenses fixes, Dépenses variables, Épargne et investissements) sont fixes.

### Saisie rapide
- Sens (dépense ou revenu), montant en premier (clavier numérique), catégorie (récentes d'abord), date (aujourd'hui par défaut), libellé facultatif.
- Aperçu en direct de l'effet sur le budget de la catégorie.
- Après l'enregistrement : notification « Ajouté… » avec « Annuler » pendant 5 s.
- Modification et suppression depuis la grille (Drawer, ContextMenu) ; suppression groupée confirmée (Dialog).

### Épargne
- Grille par support : versé, valeur, plus-value, performance, date de mise à jour, objectif (barre de données).
- Mise à jour manuelle de la valeur d'un support (crée un `investment_snapshot`).
- Courbe de la valeur et du versé cumulé sur 12 mois.

### Historique
- Grille 12 mois glissants : revenus, dépenses, épargne, taux d'épargne, solde, avec total et moyenne ; ligne d'en-têtes et colonne figées.
- Mise en forme conditionnelle : solde sous le seuil (ambre), solde de 300 € ou plus (vert), dépenses au-delà de la moyenne + 15 % (rouge).
- Choix du format des négatifs : `−54,30 €` ou `(54,30 €)`.
- Graphique des dépenses mensuelles avec la moyenne ; tableau « Ce que montre l'année ».
- Export `.xlsx` de la grille.

### Import (ImportWizard)
1. **Fichier** : choisir le `.xlsx`, puis la feuille.
2. **Correspondance** : chaque ligne du fichier (libellé de la colonne A) est associée à une catégorie ; proposition automatique par nom ; les lignes non reconnues sont signalées. Les colonnes de mois sont détectées depuis la ligne d'en-tête (`nov.-25`, `déc.-25`…).
3. **Vérification** : totaux mensuels importés comparés aux totaux du fichier ; tout écart est signalé avec sa ligne.
- Le fichier Excel contient des **montants mensuels par catégorie**, pas des opérations : l'import crée, pour chaque catégorie et chaque mois, un **budget** (prévu) et une **opération de synthèse** (réel) datée du dernier jour du mois, avec `source = "import"`.
- Rien n'est écrit avant la validation finale. L'import est rejouable : il remplace les données `source = "import"` des mois concernés.

## Modèle de données (collections PocketBase)

| Collection | Champs |
| --- | --- |
| `users` (auth) | `email`, `password`, `currency` (texte, `EUR`), `month_start_day` (nombre de 1 à 28, 1), `comfort_threshold` (nombre en centimes, 10000), `theme` (select : `system`, `light`, `dark`), `saving_rate_goal` (objectif de taux d'épargne en %, de 0 à 100, 30). Les valeurs par défaut sont posées à la création par `pocketbase/pb_hooks/users_defaults.pb.js`. |
| `category_groups` | `user` (relation users), `name`, `kind` (select : `income`, `fixed`, `variable`, `saving`), `order` (nombre), `color` (select : `chart-1` à `chart-8`, facultatif ; vide = couleur du type) |
| `categories` | `user`, `group` (relation), `name`, `color` (select : `chart-1` à `chart-8`), `order`, `archived` (bool), `goal` (nombre en centimes, facultatif ; pour l'épargne) |
| `transactions` | `user`, `category` (relation), `date` (date), `amount` (entier, centimes, > 0), `label` (texte, facultatif), `note` (texte, facultatif), `source` (select : `manual`, `import`), `withdrawal` (bool : retrait d'un support d'épargne, catégorie `saving` seulement), `unplanned` (bool : opération imprévue) ; `created` et `updated` automatiques |
| `budgets` | `user`, `category` (relation), `month` (texte `AAAA-MM`), `amount` (entier, centimes, ≥ 0) ; **index unique** (`user`, `category`, `month`) |
| `investment_snapshots` | `user`, `category` (relation, groupe `saving`), `date`, `value` (entier, centimes) |

Toutes les collections métier ont aussi `created` et `updated` automatiques.

Règles d'accès (migrations `pocketbase/pb_migrations/`, vérifiées par `web/tests/integration/isolation.test.ts`) :
- Collections métier : lecture, modification et suppression réservées au propriétaire (`@request.auth.id != "" && user = @request.auth.id`) ; à la création, `user` doit être l'utilisateur connecté ; un enregistrement ne peut pas être réattribué ; une relation (`group`, `category`) doit pointer vers un enregistrement du même utilisateur.
- `users` : chacun ne voit et ne modifie que son compte ; création (`createRule`) et suppression (`deleteRule`) fermées, réservées à l'administrateur.

Règles :
- Le sens d'un montant dépend de `category_groups.kind` : `income` en entrée ; `fixed`, `variable` et `saving` en sortie du solde disponible.
- Un versement d'épargne est une transaction d'une catégorie `saving` : il réduit le solde disponible et augmente le patrimoine.
- Un retrait d'épargne (Livret A en cas d'urgence…) est une transaction d'une catégorie `saving` avec `withdrawal = true`. Son montant reste positif en base ; il vient **en moins** du réel de la catégorie (qui peut devenir négatif), donc il compte contre le prévu, réduit l'épargne nette du mois, remonte le solde disponible et réduit la valeur du support. Les règles d'accès refusent un retrait sur une catégorie qui n'est pas de l'épargne.
- Toute opération peut être marquée « imprévu » (`unplanned`). Le total des imprévus du mois (dépenses et versements marqués, hors revenus et retraits) s'affiche sur l'Accueil et dans la synthèse du Budget ; les lignes marquées portent un badge « Imprévu » dans la grille des opérations.
- Le réel peut dépasser le prévu sans limite. Dans le Budget, la cellule Réel se modifie comme le prévu (voir l'ajustement plus haut). Le menu de la ligne (« Ajouter une opération ») ou un appui sur mobile ouvre la saisie complète d'une opération de cette catégorie.
- Une catégorie déjà utilisée s'archive d'abord. Une fois archivée, elle peut être supprimée avec tout ce qui la référence (voir Budget).
- Valeur d'un support d'épargne = dernier snapshot + versements − retraits postérieurs à ce snapshot ; à défaut de snapshot, total versé. L'objectif (`goal`) d'un support se saisit dans le panneau « Mettre à jour une valeur » de la page Épargne.

## Calculs (fonctions pures dans `utils/budget.ts`, testées)

- `realByCategory(transactions, month)` → centimes par catégorie (retraits en moins, via `signedAmount`).
- `monthSummary(month)` → revenus, dépenses (fixes + variables), épargne nette (versements − retraits), **solde = revenus − dépenses − épargne**, taux d'épargne = épargne / revenus.
- `consumption(plan, real)` → pourcentage et état : `normal` (< 90 %), `warn` (90 à 100 %), `over` (> 100 %). L'état ne s'applique qu'aux dépenses variables.
- `gap(kind, plan, real)` → écart favorable positif : `real − plan` pour un revenu, `plan − real` sinon.
- `rolling12(endMonth)` → les 12 mois glissants pour l'Historique.
- Un mois budgétaire commence le `month_start_day` de l'utilisateur (1 par défaut).

Jeu de données de test : reprendre les chiffres des maquettes (novembre 2026 : revenus 2 513,00 €, dépenses 1 386,07 €, épargne 850,00 €, solde 276,93 €) pour écrire les tests.

## Sécurité et exploitation

- HTTPS uniquement (Traefik et Let's Encrypt via Dokploy).
- Interface d'administration `/_/` : compte administrateur distinct, mot de passe fort.
- Limitation du nombre de requêtes activée dans les réglages de PocketBase.
- Sauvegarde automatique quotidienne de PocketBase vers un stockage S3 hors du VPS, 30 jours conservés ; restauration testée avant la mise en service.
- Mode discret : un bouton masque tous les montants (`••••`) pour un usage en public.
- Aucune donnée envoyée à un service tiers, aucun traceur.

## Décisions prises (anciennes questions ouvertes)

- Liste exacte des catégories : elle viendra de l'import du fichier Excel.
- « Apport familial » : don fait à des membres de la famille, parfois régulier. C'est une **dépense variable** (groupe `variable`).
- Mois budgétaire : il commence le **1er** du mois (`month_start_day` = 1).
- Sorare : **dépense variable** de divertissement, parfois ponctuelle ; hors patrimoine.
- Nom de domaine : `mes-finances.regisnda.com`.
