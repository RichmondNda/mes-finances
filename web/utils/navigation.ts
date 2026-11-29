import type { IconName } from '~/components/AppIcon.vue'

export interface SheetLink {
  path: string
  label: string
  icon: IconName
}

/** Onglets de feuille sur bureau (SheetTabs), dans l'ordre du design system. */
export const SHEETS: SheetLink[] = [
  { path: '/', label: 'Accueil', icon: 'home' },
  { path: '/budget', label: 'Budget', icon: 'budget' },
  { path: '/operations', label: 'Opérations', icon: 'operations' },
  { path: '/epargne', label: 'Épargne', icon: 'saving' },
  { path: '/historique', label: 'Historique', icon: 'history' },
]

/** Navigation mobile (BottomNav) : l'ajout au centre ; les opérations s'ouvrent depuis l'Accueil. */
export const MOBILE_NAV: { before: SheetLink[], after: SheetLink[] } = {
  before: [SHEETS[0]!, SHEETS[1]!],
  after: [SHEETS[3]!, SHEETS[4]!],
}
