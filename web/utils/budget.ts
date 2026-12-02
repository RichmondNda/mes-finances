/**
 * Calculs du budget : fonctions pures, montants en centimes.
 * Les totaux ne sont jamais stockés : ils se recalculent à partir des opérations et des budgets.
 */
import type { BudgetRecord, CategoryGroupRecord, CategoryRecord, GroupKind, TransactionRecord } from '~/types/pocketbase'
import { monthBounds, monthOfDate, type DayKey, type MonthKey } from './dates'

export { rolling12 } from './dates'

type GroupLike = Pick<CategoryGroupRecord, 'id' | 'kind'>
type CategoryLike = Pick<CategoryRecord, 'id' | 'group'>
type TransactionLike = Pick<TransactionRecord, 'category' | 'date' | 'amount'> & Partial<Pick<TransactionRecord, 'withdrawal'>>
type BudgetLike = Pick<BudgetRecord, 'category' | 'month' | 'amount'>

/** Centimes par identifiant de catégorie. Une catégorie absente vaut 0. */
export type AmountsByCategory = Record<string, number>

export interface BudgetData {
  groups: GroupLike[]
  categories: CategoryLike[]
  transactions: TransactionLike[]
}

/**
 * Montant d'une opération dans le réel de sa catégorie : positif, sauf un retrait d'épargne,
 * qui vient en moins (le montant stocké, lui, reste positif).
 */
export function signedAmount(t: Pick<TransactionRecord, 'amount'> & Partial<Pick<TransactionRecord, 'withdrawal'>>): number {
  return t.withdrawal ? -t.amount : t.amount
}

/** Effet d'une opération sur le solde disponible : un revenu ou un retrait d'épargne entre, le reste sort. */
export function balanceEffect(kind: GroupKind | undefined, t: Pick<TransactionRecord, 'amount'> & Partial<Pick<TransactionRecord, 'withdrawal'>>): number {
  return kind === 'income' || t.withdrawal ? t.amount : -t.amount
}

/** Réel du mois par catégorie : somme des opérations du mois budgétaire (retraits en moins). */
export function realByCategory(transactions: TransactionLike[], month: MonthKey, startDay = 1): AmountsByCategory {
  const out: AmountsByCategory = {}
  for (const t of transactions) {
    if (monthOfDate(t.date, startDay) !== month) continue
    out[t.category] = (out[t.category] ?? 0) + signedAmount(t)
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
  /** Épargne nette : versements − retraits (peut être négative). */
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

/**
 * Écart au prévu, positif quand il est favorable : réel − prévu pour un revenu ou une épargne
 * (épargner moins que prévu, ou retirer, creuse l'écart), prévu − réel pour une dépense.
 */
export function gap(kind: GroupKind, plan: number, real: number): number {
  return kind === 'income' || kind === 'saving' ? real - plan : plan - real
}

export interface UnplannedSummary {
  /** Nombre d'opérations marquées « imprévu » dans le mois. */
  count: number
  /** Total des sorties imprévues : dépenses et versements d'épargne (ni revenus ni retraits). */
  total: number
}

/** Imprévus du mois budgétaire. */
export function unplannedSummary(
  transactions: (TransactionLike & Partial<Pick<TransactionRecord, 'unplanned'>>)[],
  kinds: Record<string, GroupKind>, month: MonthKey, startDay = 1,
): UnplannedSummary {
  let count = 0
  let total = 0
  for (const t of transactions) {
    if (!t.unplanned || monthOfDate(t.date, startDay) !== month) continue
    count++
    const kind = kinds[t.category]
    if (kind && kind !== 'income' && !t.withdrawal) total += t.amount
  }
  return { count, total }
}

export type RealAdjustment = { ok: true, amount: number, withdrawal: boolean } | { ok: false, error: string }

/**
 * Réel modifié dans la cellule du budget : le montant tapé est le nouveau réel du mois.
 * Le réel reste la somme des opérations : on crée une opération « Ajustement » de la différence.
 * Une hausse est une opération ordinaire ; une baisse n'est possible que sur l'épargne (un retrait),
 * les montants restant positifs en base.
 */
export function realAdjustment(kind: GroupKind, current: number, target: number): RealAdjustment {
  const diff = target - current
  if (diff >= 0) return { ok: true, amount: diff, withdrawal: false }
  if (kind === 'saving') return { ok: true, amount: -diff, withdrawal: true }
  const what = kind === 'income' ? 'd’un revenu' : 'd’une dépense'
  return { ok: false, error: `Pour baisser le réel ${what}, modifiez ou supprimez une opération dans Opérations.` }
}

/** Jour de l'ajustement : aujourd'hui s'il est dans le mois affiché, sinon le dernier jour (mois passé) ou le premier (mois futur). */
export function adjustmentDay(month: MonthKey, startDay: number, today: DayKey): DayKey {
  const { from, to } = monthBounds(month, startDay)
  if (today < from) return from
  if (today > to) return to
  return today
}
