---
name: composant-design-system
description: Créer ou modifier un composant Vue de Mes Finances à partir du design system (classes mf-*, tokens). À utiliser pour tout composant d'interface, toute grille, tout champ, bouton, graphique ou panneau.
---

# Créer un composant à partir du design system

Le design system de `design-system/` est la seule source des styles. Un composant Vue n'invente rien : il assemble les classes `mf-*` et les variables de `tokens.css`.

## Procédure

1. **Lire le guide du composant** : `design-system/components/<Nom>/README.md` (anatomie, états, règles), puis son `preview.html` (le balisage exact). S'il s'agit d'une grille, lire aussi `SheetGrid` et `CellStates`.
2. **Repérer l'usage dans les maquettes** : chercher la classe dans `maquettes/*.dc.html` pour voir le contexte réel, les textes et les données d'exemple.
3. **Écrire le composant** dans `web/components/` :
   - `<script setup lang="ts">`, props typées, événements nommés en français si ce sont des actions métier (`@enregistrer`), en anglais pour les événements standards (`@update:modelValue`).
   - Reprendre **exactement** le balisage et les classes du `preview.html`. Les variations passent par des classes modificatrices existantes (`mf-btn--primary`, `mf-cell--warn`…), jamais par du style inline ou de nouvelles couleurs.
   - Un style local (`<style scoped>`) n'est permis que pour la mise en page (flex, grid, gap) et doit utiliser les variables `var(--space-*)`, `var(--radius-*)`, etc. Aucun code couleur en dur.
   - Les montants passent **toujours** par `formatEur()` de `utils/money.ts` ; jamais de `toFixed` ni de `toLocaleString` dans un composant.
4. **Couvrir tous les états** listés dans le guide du composant. Pour chacun, vérifier qu'il existe dans le code :
   - survol, focus clavier (`:focus-visible`, contour `focus-ring`), appui ;
   - chargement (`mf-skel` ou `mf-btn--loading` avec `aria-busy`) ;
   - erreur (message relié par `aria-describedby`, `aria-invalid`) ;
   - désactivé, lecture seule ;
   - vide (EmptyState quand il n'y a aucune donnée).
5. **Accessibilité** : vrais éléments (`<button>`, `<table>`, `<th>`, `<label for>`), `aria-label` sur les boutons sans texte, rôles ARIA indiqués dans le guide (`progressbar`, `tablist`, `menu`, `dialog`), navigation au clavier décrite dans `Shortcuts`.
6. **Test** : un test Vitest + `@vue/test-utils` par composant, qui vérifie au minimum le rendu des états principaux et un montant formaté.

## Contrôle final

- [ ] Aucune couleur, taille de police, ombre ou rayon en dur (`grep -nE "#[0-9a-fA-F]{3,6}|rgb\(|px" ` sur le fichier : seules les variables et les valeurs de mise en page sont permises).
- [ ] Tous les états du guide sont présents.
- [ ] Le composant s'affiche correctement en thème sombre (`data-theme="dark"`).
- [ ] Textes en français, casse de phrase, vouvoiement, pas d'émoji.
- [ ] Le test passe.

Si le design system ne prévoit pas ce dont l'écran a besoin, **ne pas improviser** : signaler le manque et proposer un ajout au design system avant de coder.
