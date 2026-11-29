/**
 * Calculs du budget : fonctions pures, montants en centimes.
 * Les totaux ne sont jamais stockés : ils se recalculent à partir des opérations et des budgets.
 */
import type { BudgetRecord, CategoryGroupRecord, CategoryRecord, GroupKind, TransactionRecord } from '~/types/pocketbase'
import { monthOfDate, type MonthKey } from './dates'

export { rolling12 } from './dates'

type GroupLike = Pick<CategoryGroupRecord, 'id' | 'kind'>
type CategoryLike = Pick<CategoryRecord, 'id' | 'group'>
type TransactionLike = Pick<TransactionRecord, 'category' | 'date' | 'amount'>
type BudgetLike = Pick<BudgetRecord, 'category' | 'month' | 'amount'>

/** Centimes par identifiant de catégorie. Une catégorie absente vaut 0. */
export type AmountsByCategory = Record<string, number>

export interface BudgetData {
  groups: GroupLike[]
  categories: CategoryLike[]
  transactions: TransactionLike[]
}

/** Réel du mois par catégorie : somme des opérations du mois budgétaire. */
export function realByCategory(transactions: TransactionLike[], month: MonthKey, startDay = 1): AmountsByCategory {
  const out: AmountsByCategory = {}
  for (const t of transactions) {
    if (monthOfDate(t.date, startDay) !== month) continue
    out[t.category] = (out[t.category] ?? 0) + t.amount
  }
  return out
}

/** Prévu du mois par catégorie. */
export function planByCategory(budgets: BudgetLike[], month: MonthKey): AmountsByCategory {
  const out: AmountsByCategory = {}
  for (const b of budgets) {
    if (b.month === month) out[b.category] = b.amount
  }
  return out
}

/** Sens de chaque catégorie, donné par le type de son groupe. */
export function kindByCategory(groups: GroupLike[], categories: CategoryLike[]): Record<string, GroupKind> {
  const groupKind = new Map(groups.map((g) => [g.id, g.kind]))
  const out: Record<string, GroupKind> = {}
  for (const c of categories) {
    const kind = groupKind.get(c.group)
    if (kind) out[c.id] = kind
  }
  return out
}

export interface MonthSummary {
  month: MonthKey
  income: number
  fixed: number
  variable: number
  /** Dépenses = fixes + variables. */
  expenses: number
  saving: number
  /** Solde = revenus − dépenses − épargne. */
  balance: number
  /** Épargne / revenus (0 à 1, ou plus) ; null sans revenus. */
  savingRate: number | null
}

/** Synthèse d'un mois : revenus, dépenses, épargne, solde et taux d'épargne. */
export function monthSummary(data: BudgetData, month: MonthKey, startDay = 1): MonthSummary {
  const kinds = kindByCategory(data.groups, data.categories)
  const totals: Record<GroupKind, number> = { income: 0, fixed: 0, variable: 0, saving: 0 }
  for (const [categoryId, amount] of Object.entries(realByCategory(data.transactions, month, startDay))) {
    const kind = kinds[categoryId]
    if (kind) totals[kind] += amount
  }
  const expenses = totals.fixed + totals.variable
  return {
    month,
    income: totals.income,
    fixed: totals.fixed,
    variable: totals.variable,
    expenses,
    saving: totals.saving,
    balance: totals.income - expenses - totals.saving,
    savingRate: totals.income > 0 ? totals.saving / totals.income : null,
  }
}

export type ConsumptionState = 'normal' | 'warn' | 'over'

export interface Consumption {
  /** Pourcentage consommé, arrondi à l'unité (tel qu'affiché) ; null sans prévu. */
  pct: number | null
  /** Alerte : seulement pour les dépenses variables. */
  state: ConsumptionState
}

/**
 * Part du prévu consommée. L'état se fonde sur le pourcentage affiché (arrondi), pour que la
 * couleur corresponde toujours au chiffre : normal (< 90 %), warn (90 à 100 %), over (> 100 %).
 * Sans prévu, une dépense variable est « over » dès le premier centime.
 */
export function consumption(plan: number, real: number, kind: GroupKind = 'variable'): Consumption {
  // real * 100 d'abord : sur des centimes entiers, la division est exacte au demi près (100,5 % → 101 %).
  const pct = plan > 0 ? Math.round((real * 100) / plan) : null
  if (kind !== 'variable') return { pct, state: 'normal' }
  if (pct === null) return { pct, state: real > 0 ? 'over' : 'normal' }
  return { pct, state: pct > 100 ? 'over' : pct >= 90 ? 'warn' : 'normal' }
}

/** Écart au prévu, positif quand il est favorable : réel − prévu pour un revenu, prévu − réel sinon. */
export function gap(kind: GroupKind, plan: number, real: number): number {
  return kind === 'income' ? real - plan : plan - real
}
