/**
 * Ouvre la saisie rapide (bouton, touche N, case centrale du mobile) :
 * le panneau Drawer sur bureau, la page /ajouter sur mobile.
 */
export function useQuickAdd() {
  const { openCreate } = useTransactionEditor()
  return {
    openQuickAdd: () => {
      if (import.meta.client && window.matchMedia('(min-width: 768px)').matches) openCreate()
      else navigateTo('/ajouter')
    },
  }
}
