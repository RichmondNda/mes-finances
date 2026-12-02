/**
 * Feuille Budget : lignes numérotées comme dans un tableur (groupes, postes, totaux, solde),
 * panneau « À surveiller » et recopie du prévu sur le mois suivant. Fonctions pures, centimes.
 */
import type { BudgetRecord, CategoryGroupRecord, CategoryRecord, ChartColor, GroupKind, TransactionRecord } from '~/types/pocketbase'
import { consumption, gap, planByCategory, realByCategory, type Consumption } from './budget'
import { dateDay, monthBounds, monthName, monthOfDate, type MonthKey } from './dates'
import { groupColor } from './categories'
import { formatEur } from './money'

type GroupLike = Pick<CategoryGroupRecord, 'id' | 'name' | 'kind' | 'order'> & Partial<Pick<CategoryGroupRecord, 'color'>>
type CategoryLike = Pick<CategoryRecord, 'id' | 'group' | 'name' | 'color' | 'order' | 'archived'>
type TransactionLike = Pick<TransactionRecord, 'category' | 'date' | 'amount'>
type BudgetLike = Pick<BudgetRecord, 'id' | 'category' | 'month' | 'amount'>

export interface SheetData {
  groups: GroupLike[]
  categories: CategoryLike[]
  transactions: TransactionLike[]
  budgets: BudgetLike[]
}

export interface SheetGroup { type: 'group', n: number, groupId: string, name: string, kind: GroupKind, tone: ChartColor }

export interface SheetLine {
  type: 'line'
  n: number
  groupId: string
  categoryId: string
  name: string
  color: ChartColor
  kind: GroupKind
  /** Couleur du groupe. */
  tone: ChartColor
  archived: boolean
  plan: number
  real: number
  gap: number
  /** Nombre d'opérations du mois. */
  count: number
  consumption: Consumption
}

export interface SheetTotal {
  type: 'total'
  n: number
  groupId: string
  name: string
  kind: GroupKind
  /** Couleur du groupe. */
  tone: ChartColor
  plan: number
  real: number
  gap: number
  pct: number | null
  /** Plage des lignes additionnées (vide si le groupe n'a aucune ligne : first > last). */
  first: number
  last: number
}

export interface SheetBalance {
  type: 'balance'
  n: number
  name: string
  plan: number
  real: number
  /** Réel − prévu : positif quand il reste plus que prévu. */
  gap: number
  /** Totaux de groupe utilisés : revenus moins tout le reste. */
  parts: { n: number, kind: GroupKind }[]
}

export type SheetRow = SheetGroup | SheetLine | SheetTotal | SheetBalance

export interface BudgetSheet {
  rows: SheetRow[]
  balance: SheetBalance
  /** Toutes les lignes archivées, pour les désarchiver. */
  archived: CategoryLike[]
}

const byOrder = <T extends { order: number }>(a: T, b: T) => a.order - b.order

export function budgetSheet(data: SheetData, month: MonthKey, startDay = 1): BudgetSheet {
  const plans = planByCategory(data.budgets, month)
  const reals = realByCategory(data.transactions, month, startDay)
  const counts: Record<string, number> = {}
  for (const t of data.transactions) {
    if (monthOfDate(t.date, startDay) === month) counts[t.category] = (counts[t.category] ?? 0) + 1
  }

  const rows: SheetRow[] = []
  const parts: SheetBalance['parts'] = []
  let n = 1
  let plannedBalance = 0
  let realBalance = 0
  const groups = [...data.groups].sort(byOrder)

  for (const g of groups) {
    const tone = groupColor(g)
    rows.push({ type: 'group', n: n++, groupId: g.id, name: g.name, kind: g.kind, tone })
    const first = n
    let plan = 0
    let real = 0
    const lines = data.categories.filter((c) => c.group === g.id).sort(byOrder)
    for (const c of lines) {
      const p = plans[c.id] ?? 0
      const r = reals[c.id] ?? 0
      // Archivée : masquée (son prévu ne compte plus), sauf si elle a des opérations ce mois-ci :
      // cet argent a été dépensé, il doit rester dans les totaux et donc dans la grille.
      if (c.archived && r === 0) continue
      plan += p
      real += r
      rows.push({
        type: 'line', n: n++, groupId: g.id, categoryId: c.id, name: c.name, color: c.color, kind: g.kind, tone,
        archived: c.archived, plan: p, real: r, gap: gap(g.kind, p, r), count: counts[c.id] ?? 0,
        consumption: consumption(p, r, g.kind),
      })
    }
    const total: SheetTotal = {
      type: 'total', n: n++, groupId: g.id, name: `Total ${g.name.toLowerCase()}`, kind: g.kind, tone,
      plan, real, gap: gap(g.kind, plan, real), pct: plan > 0 ? Math.round((real * 100) / plan) : null,
      first, last: n - 2,
    }
    rows.push(total)
    parts.push({ n: total.n, kind: g.kind })
    const sign = g.kind === 'income' ? 1 : -1
    plannedBalance += sign * plan
    realBalance += sign * real
  }

  const balance: SheetBalance = {
    type: 'balance', n: n++, name: 'Solde du mois', plan: plannedBalance, real: realBalance,
    gap: realBalance - plannedBalance, parts,
  }
  rows.push(balance)

  const groupOrder = new Map(groups.map((g, i) => [g.id, i]))
  const archived = data.categories.filter((c) => c.archived)
    .sort((a, b) => (groupOrder.get(a.group) ?? 0) - (groupOrder.get(b.group) ?? 0) || a.order - b.order)

  return { rows, balance, archived }
}

/** Jours restants dans le mois budgétaire, aujourd'hui compris (0 si le mois est passé). */
export function remainingDays(month: MonthKey, now: Date, startDay = 1): number {
  const { from, to } = monthBounds(month, startDay)
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  if (today > to) return 0
  const start = today < from ? from : today
  const ms = Date.parse(`${to}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)
  return Math.round(ms / 86_400_000) + 1
}

const WORDS = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix']
const word = (k: number) => WORDS[k] ?? String(k)
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export interface WatchItem {
  categoryId: string
  name: string
  pct: number | null
  state: 'warn' | 'over'
  /** Suite de la phrase après le nom : « dépasse de 16,50 €. … ». */
  text: string
}

/** Panneau « À surveiller » : dépenses variables à 90 % ou plus, la plus consommée en premier. */
export function watchList(sheet: BudgetSheet, month: MonthKey, transactions: TransactionLike[], now: Date, startDay = 1): WatchItem[] {
  const items: WatchItem[] = []
  for (const r of sheet.rows) {
    if (r.type !== 'line' || r.kind !== 'variable' || r.consumption.state === 'normal') continue
    const state = r.consumption.state
    let text: string
    if (r.plan === 0) {
      text = `${formatEur(r.real)} dépensés sans budget prévu.`
    } else if (state === 'over') {
      text = `dépasse de ${formatEur(r.real - r.plan)}.`
      if (r.count > 0 && r.count <= 3) {
        const days = transactions
          .filter((t) => t.category === r.categoryId && monthOfDate(t.date, startDay) === month)
          .map((t) => Number(dateDay(t.date).slice(8)))
          .sort((a, b) => a - b)
        const list = days.length === 1 ? `le ${days[0]}` : `le ${days.slice(0, -1).join(', le ')} et le ${days.at(-1)}`
        text += ` ${capital(word(r.count))} ${r.count > 1 ? 'achats' : 'achat'} ${list} ${monthName(month)}.`
      }
    } else {
      const left = remainingDays(month, now, startDay)
      text = `il reste ${formatEur(r.plan - r.real)}`
      text += left === 0 ? '.' : left === 1 ? ' pour aujourd’hui.' : ` pour ${word(left)} jours.`
    }
    items.push({ categoryId: r.categoryId, name: r.name, pct: r.consumption.pct, state, text })
  }
  // Sans prévu (pct null) en tête, puis du plus consommé au moins consommé.
  return items.sort((a, b) => (b.pct ?? Infinity) - (a.pct ?? Infinity))
}

export interface CopyChanges {
  creates: { category: string, month: MonthKey, amount: number }[]
  updates: { id: string, category: string, amount: number, previous: number }[]
  /** Prévus déjà saisis sur le mois cible et remplacés par une autre valeur. */
  replaced: number
}

/** « Copier sur le mois suivant » : le prévu des lignes actives du mois `from` est recopié sur `to`. */
export function copyPlanChanges(budgets: BudgetLike[], categories: CategoryLike[], from: MonthKey, to: MonthKey): CopyChanges {
  const active = new Set(categories.filter((c) => !c.archived).map((c) => c.id))
  const target = new Map(budgets.filter((b) => b.month === to).map((b) => [b.category, b]))
  const changes: CopyChanges = { creates: [], updates: [], replaced: 0 }
  for (const b of budgets) {
    if (b.month !== from || !active.has(b.category)) continue
    const existing = target.get(b.category)
    if (!existing) changes.creates.push({ category: b.category, month: to, amount: b.amount })
    else if (existing.amount !== b.amount) {
      changes.updates.push({ id: existing.id, category: b.category, amount: b.amount, previous: existing.amount })
      changes.replaced++
    }
  }
  return changes
}

