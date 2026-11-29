/**
 * Ouvre la saisie rapide d'une opération (bouton, touche N, case centrale du mobile).
 * Provisoire jusqu'à l'étape 5 : ouvre la page /ajouter ; le panneau Drawer la remplacera sur bureau.
 */
export function useQuickAdd() {
  const route = useRoute()
  return {
    openQuickAdd: () => navigateTo({ path: '/ajouter', query: route.query.mois ? { mois: route.query.mois } : {} }),
  }
}
