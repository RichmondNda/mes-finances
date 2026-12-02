/**
 * Règles des opérations : sens, ordre des catégories proposées, aperçu de l'effet sur le budget,
 * numéros de ligne de la grille. Fonctions pures, montants en centimes.
 */
import type { CategoryGroupRecord, CategoryRecord, ChartColor, GroupKind, TransactionRecord } from '~/types/pocketbase'
import { consumption } from './budget'
import { dateDay, monthOfDate } from './dates'
import { formatEur } from './money'

/**
 * Sens d'une opération : « out » (dépense, y compris un versement d'épargne), « in » (revenu)
 * ou « withdraw » (retrait d'un support d'épargne, qui revient sur le solde disponible).
 */
export type Sens = 'out' | 'in' | 'withdraw'

/** Sens donné par le type du groupe (un retrait se lit sur l'opération : voir `sensOfTransaction`). */
export function sensOf(kind: GroupKind): 'out' | 'in' {
  return kind === 'income' ? 'in' : 'out'
}

/** Sens d'une opération enregistrée. */
export function sensOfTransaction(kind: GroupKind | undefined, t: Partial<Pick<TransactionRecord, 'withdrawal'>>): Sens {
  if (t.withdrawal) return 'withdraw'
  return kind ? sensOf(kind) : 'out'
}

/** Une catégorie de ce type peut-elle recevoir une opération de ce sens ? Un retrait ne vise que l'épargne. */
export function kindAccepts(kind: GroupKind, sens: Sens): boolean {
  return sens === 'withdraw' ? kind === 'saving' : sensOf(kind) === sens
}

type TxLike = Pick<TransactionRecord, 'category' | 'date' | 'created'>

/** Ordre de la grille des opérations : la plus récente en haut (date, puis saisie). */
export function compareTransactions(a: TxLike, b: TxLike): number {
  const d = dateDay(b.date).localeCompare(dateDay(a.date))
  return d !== 0 ? d : (b.created ?? '').localeCompare(a.created ?? '')
}

export interface CategoryChoice {
  id: string
  name: string
  color: ChartColor
  kind: GroupKind
}

/**
 * Catégories proposées à la saisie pour un sens : récentes d'abord (dernière opération),
 * puis les autres dans l'ordre du budget. Les lignes archivées ne sont pas proposées.
 */
export function categoriesForSens(
  groups: Pick<CategoryGroupRecord, 'id' | 'kind' | 'order'>[],
  categories: Pick<CategoryRecord, 'id' | 'group' | 'name' | 'color' | 'order' | 'archived'>[],
  transactions: TxLike[],
  sens: Sens,
): CategoryChoice[] {
  const groupById = new Map(groups.map((g) => [g.id, g]))
  const lastUse = new Map<string, string>()
  for (const t of transactions) {
    const key = `${dateDay(t.date)} ${t.created ?? ''}`
    if ((lastUse.get(t.category) ?? '') < key) lastUse.set(t.category, key)
  }
  return categories
    .filter((c) => !c.archived && groupById.has(c.group) && kindAccepts(groupById.get(c.group)!.kind, sens))
    .sort((a, b) => {
      const ua = lastUse.get(a.id) ?? ''
      const ub = lastUse.get(b.id) ?? ''
      if (ua !== ub) return ub.localeCompare(ua)
      const ga = groupById.get(a.group)!.order ?? 0
      const gb = groupById.get(b.group)!.order ?? 0
      return ga !== gb ? ga - gb : (a.order ?? 0) - (b.order ?? 0)
    })
    .map((c) => ({ id: c.id, name: c.name, color: c.color, kind: groupById.get(c.group)!.kind }))
}

/**
 * Effet de l'opération sur sa catégorie ce mois-ci (« Après cette opération ») :
 * « 168,40 € → 222,70 € sur 250,00 € (89 %) », « 2 263,00 € → 2 317,30 € », « hors budget ».
 */
export function previewText(input: { kind: GroupKind, plan: number, real: number, amount: number | null }): string {
  const { kind, plan, real } = input
  const amount = input.amount ?? 0
  const after = real + amount
  const move = amount !== 0 ? `${formatEur(real)} → ${formatEur(after)}` : formatEur(real)
  if (kind === 'income') return real > 0 ? move : 'nouveau revenu'
  if (plan > 0) return `${move} sur ${formatEur(plan)} (${consumption(plan, after, kind).pct} %)`
  return real > 0 ? `${move} · hors budget` : 'hors budget'
}

/** Numéro de ligne qu'aura une nouvelle opération datée `day` dans la grille du mois (la plus récente en haut). */
export function rowNumberForNew(monthTransactions: Pick<TransactionRecord, 'date'>[], day: string): number {
  return monthTransactions.filter((t) => dateDay(t.date) > day).length + 1
}

/** Date courte de la grille : « 28/11 ». */
export function shortDate(date: string): string {
  const d = dateDay(date)
  return `${d.slice(8, 10)}/${d.slice(5, 7)}`
}

/** Plus grand montant accepté : 1 million d'euros (garde-fou contre une faute de frappe). */
export const MAX_AMOUNT = 100_000_000

export interface TransactionDraft {
  amount: number | null
  category: string | null
  day: string
  label: string
}

export type DraftErrors = Partial<Record<'amount' | 'category' | 'day', string>>

/** Vérifie une saisie ; les messages disent quoi corriger. */
export function validateDraft(d: TransactionDraft, amountText: string): DraftErrors {
  const errors: DraftErrors = {}
  if (!amountText.trim()) errors.amount = 'Saisissez un montant.'
  else if (d.amount === null) errors.amount = 'Ce montant n’est pas valide : utilisez des chiffres et au plus deux décimales, par exemple 54,30.'
  else if (d.amount <= 0) errors.amount = 'Le montant doit être supérieur à 0 €. Le sens se choisit avec Dépense, Revenu ou Retrait.'
  else if (d.amount > MAX_AMOUNT) errors.amount = 'Le montant dépasse 1 000 000 €. Vérifiez la saisie.'
  if (!d.category) errors.category = 'Choisissez une catégorie.'
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.day) || Number.isNaN(Date.parse(`${d.day}T12:00:00Z`))) errors.day = 'Choisissez une date valide.'
  return errors
}

/** Opérations d'un mois budgétaire, dans l'ordre de la grille (la plus récente en haut). */
export function transactionsOfMonth<T extends Pick<TransactionRecord, 'category' | 'date' | 'created'>>(
  transactions: T[], month: string, startDay = 1,
): T[] {
  return transactions.filter((t) => monthOfDate(t.date, startDay) === month).sort(compareTransactions)
}

/** Même jour un mois plus tard, ramené au dernier jour du mois si besoin (31/01 → 28/02). */
export function sameDayNextMonth(day: string): string {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number]
  const nextY = m === 12 ? y + 1 : y
  const nextM = m === 12 ? 1 : m + 1
  const last = new Date(Date.UTC(nextY, nextM, 0)).getUTCDate()
  return `${nextY}-${String(nextM).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`
}

/** « la ligne 4 », « les lignes 12 à 14 », « les lignes 2, 5 et 9 ». */
export function describeRows(rows: number[]): string {
  const r = [...rows].sort((a, b) => a - b)
  if (r.length === 0) return ''
  if (r.length === 1) return `la ligne ${r[0]}`
  if (r.length > 2 && r.every((n, i) => i === 0 || n === r[i - 1]! + 1)) return `les lignes ${r[0]} à ${r.at(-1)}`
  return `les lignes ${r.slice(0, -1).join(', ')} et ${r.at(-1)}`
}
