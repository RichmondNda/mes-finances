/**
 * Ouvre la saisie rapide (bouton, touche N, case centrale du mobile) :
 * le panneau Drawer sur bureau, la page /ajouter sur mobile.
 * `openQuickAddFor` ouvre la saisie catégorie déjà choisie (cellule Réel du budget).
 */
export function useQuickAdd() {
  const { openCreate } = useTransactionEditor()
  const isDesktop = () => import.meta.client && window.matchMedia('(min-width: 768px)').matches
  return {
    openQuickAdd: () => {
      if (isDesktop()) openCreate()
      else navigateTo('/ajouter')
    },
    openQuickAddFor: (category: string) => {
      if (isDesktop()) openCreate(category)
      else navigateTo({ path: '/ajouter', query: { categorie: category } })
    },
  }
}
