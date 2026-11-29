# AmountInput

Le champ montant de la saisie rapide, présenté comme une cellule en cours d'édition : cadre `brand` de 2 px, focus automatique, clavier numérique sur téléphone. Les autres champs utilisent `mf-input`.

## Ce que fournit l'écran

Le sens de l'opération : « − » en `negative` pour une dépense, « + » en `positive` (`mf-amount__sign--in`) pour un revenu. La valeur est saisie positive ; la virgule et le point sont acceptés tous les deux, et l'affichage se normalise en virgule.

## États de `mf-input`

| État | Rendu |
| --- | --- |
| Repos | contour `border-strong` |
| Focus | contour et anneau `brand` |
| Erreur | `mf-input--error`, `aria-invalid="true"`, message `mf-field__help--error` relié par `aria-describedby` |
| Désactivé | fond `surface-header`, texte `ink-muted` |

## Règles

- Police de 16 px dans les champs sur mobile, pour éviter le zoom automatique d'iOS.
- Un message d'erreur dit ce qui ne va pas et comment le corriger (« novembre compte 30 jours »).
