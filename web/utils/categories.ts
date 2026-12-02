/**
 * Gestion des lignes du budget (catégories) : couleur proposée, nom, ordre. Fonctions pures.
 */
import type { CategoryGroupRecord, CategoryRecord, ChartColor, GroupKind } from '~/types/pocketbase'

type CategoryLike = Pick<CategoryRecord, 'id' | 'group' | 'name' | 'color' | 'order' | 'archived'>

export const CHART_COLORS: { value: ChartColor, label: string }[] = [
  { value: 'chart-1', label: 'Vert' },
  { value: 'chart-2', label: 'Bleu' },
  { value: 'chart-3', label: 'Ambre' },
  { value: 'chart-4', label: 'Sarcelle' },
  { value: 'chart-5', label: 'Violet' },
  { value: 'chart-6', label: 'Rose' },
  { value: 'chart-7', label: 'Brun' },
  { value: 'chart-8', label: 'Gris' },
]

export const MAX_NAME = 100

/** Couleur proposée pour une nouvelle ligne : la première absente du groupe, sinon la moins utilisée. */
export function suggestColor(categories: CategoryLike[], groupId: string): ChartColor {
  const used = new Map<ChartColor, number>(CHART_COLORS.map((c) => [c.value, 0]))
  for (const c of categories) {
    if (c.group === groupId && !c.archived) used.set(c.color, (used.get(c.color) ?? 0) + 1)
  }
  let best = CHART_COLORS[0]!.value
  for (const { value } of CHART_COLORS) if (used.get(value)! < used.get(best)!) best = value
  return best
}

/** Message d'erreur, ou null si le nom convient. Le nom est unique dans son groupe (casse ignorée). */
export function validateCategoryName(name: string, categories: CategoryLike[], groupId: string, exceptId?: string): string | null {
  const clean = name.trim()
  if (!clean) return 'Donnez un nom à la ligne.'
  if (clean.length > MAX_NAME) return `Le nom ne doit pas dépasser ${MAX_NAME} caractères.`
  const key = clean.toLocaleLowerCase('fr')
  const twin = categories.find((c) => c.group === groupId && c.id !== exceptId && c.name.trim().toLocaleLowerCase('fr') === key)
  return twin ? `Une ligne « ${twin.name} » existe déjà dans ce groupe.` : null
}

/** Ordre d'une nouvelle ligne : après la dernière du groupe. */
export function nextOrder(categories: CategoryLike[], groupId: string): number {
  return Math.max(0, ...categories.filter((c) => c.group === groupId).map((c) => c.order)) + 1
}

/**
 * Monter (−1) ou descendre (+1) une ligne : échange avec la voisine non archivée.
 * Renvoie les ordres à enregistrer ; si des ordres sont égaux, le groupe est renuméroté.
 */
export function moveChanges(categories: CategoryLike[], id: string, delta: -1 | 1): { id: string, order: number }[] {
  const me = categories.find((c) => c.id === id)
  if (!me) return []
  const group = categories.filter((c) => c.group === me.group).sort((a, b) => a.order - b.order)
  const visible = group.filter((c) => !c.archived || c.id === id)
  const i = visible.findIndex((c) => c.id === id)
  const other = visible[i + delta]
  if (!other) return []

  const distinct = new Set(group.map((c) => c.order)).size === group.length
  if (distinct) return [{ id: me.id, order: other.order }, { id: other.id, order: me.order }]

  // Ordres en double : on renumérote tout le groupe (1, 2, 3…) après l'échange.
  const ids = group.map((c) => c.id)
  const a = ids.indexOf(me.id)
  const b = ids.indexOf(other.id)
  ;[ids[a], ids[b]] = [ids[b]!, ids[a]!]
  return ids.map((cid, k) => ({ id: cid, order: k + 1 })).filter((c) => group.find((g) => g.id === c.id)!.order !== c.order)
}

/** Couleur d'un groupe quand aucune n'a été choisie : une par type. */
export const GROUP_DEFAULT_COLOR: Record<GroupKind, ChartColor> = {
  income: 'chart-1',
  fixed: 'chart-2',
  variable: 'chart-3',
  saving: 'chart-5',
}

/** Couleur d'un groupe : celle choisie, sinon celle de son type. */
export function groupColor(g: Pick<CategoryGroupRecord, 'kind'> & { color?: ChartColor | '' }): ChartColor {
  return g.color || GROUP_DEFAULT_COLOR[g.kind]
}

export interface LineUsage { transactions: number, budgets: number, snapshots: number }

/** Ce qui sera supprimé avec une ligne : ses opérations, ses prévus et ses relevés de valeur. */
export function lineUsage(categoryId: string, data: { transactions: { category: string }[], budgets: { category: string }[], snapshots: { category: string }[] }): LineUsage {
  const count = (list: { category: string }[]) => list.filter((x) => x.category === categoryId).length
  return { transactions: count(data.transactions), budgets: count(data.budgets), snapshots: count(data.snapshots) }
}

const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`

/** Texte de la confirmation avant de supprimer une ligne archivée. */
export function deleteLineText(name: string, u: LineUsage): string {
  const parts = [
    u.transactions ? plural(u.transactions, 'opération', 'opérations') : '',
    u.budgets ? plural(u.budgets, 'prévu', 'prévus') : '',
    u.snapshots ? plural(u.snapshots, 'relevé de valeur', 'relevés de valeur') : '',
  ].filter(Boolean)
  if (!parts.length) return `« ${name} » sera supprimée. Elle n’a ni opération, ni prévu.`
  const list = parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(', ')} et ${parts.at(-1)}`
  return `« ${name} » sera supprimée avec ${list}. Les totaux des mois passés changeront.`
}
