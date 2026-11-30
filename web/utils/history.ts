/**
 * Feuille Historique (maquette Historique.dc.html) : grille des 12 mois glissants, mises en forme
 * conditionnelles, graphique des dépenses et « Ce que montre l'année ». Fonctions pures, centimes.
 */
import type { FormulaPart } from '~/components/FormulaBar.vue'
import { monthSummary, type BudgetData, type MonthSummary } from './budget'
import { addMonths, monthLabel, monthName, monthNameShort, rolling12, type MonthKey } from './dates'
import { formatEur, formatPct } from './money'

/** Solde de 300 € ou plus : mois confortable (vert). */
export const COMFORTABLE = 30000
/** Dépenses au-delà de la moyenne + 15 % : rouge. */
export const HIGH_EXPENSES = 1.15

export type HistoryKey = 'income' | 'expenses' | 'saving' | 'rate' | 'balance'
export type CellState = 'warn' | 'good' | 'bad' | ''

export interface HistoryCell {
  month: MonthKey
  /** Centimes (rapport pour le taux) ; null : mois non suivi, cellule vide. */
  value: number | null
  state: CellState
}

export interface HistoryRow {
  n: number
  key: HistoryKey
  name: string
  cells: HistoryCell[]
  total: number | null
  average: number | null
}

export interface HistoryTable {
  months: MonthKey[]
  /** Mois avec au moins une opération (les autres colonnes restent vides). */
  tracked: MonthSummary[]
  rows: HistoryRow[]
  /** Seuil des dépenses élevées : moyenne + 15 %. */
  highExpenses: number
}

/** Période de la feuille, dans le sélecteur de mois : « Déc. 2025 – nov. 2026 » (court : « Déc. 25 – nov. 26 »). */
export function periodLabel(end: MonthKey, short = false): string {
  const first = addMonths(end, -11)
  const name = (m: MonthKey) => `${monthNameShort(m)} ${short ? m.slice(2, 4) : m.slice(0, 4)}`
  const label = `${name(first)} – ${name(end)}`
  return label.charAt(0).toUpperCase() + label.slice(1)
}

/** En-têtes de colonnes : « Déc. 25 », « Janv. »… « Nov. 26 » (l'année sur la première et la dernière). */
export function monthHeaders(months: MonthKey[]): string[] {
  return months.map((m, i) => {
    const short = monthNameShort(m)
    const cap = short.charAt(0).toUpperCase() + short.slice(1)
    return i === 0 || i === months.length - 1 ? `${cap} ${m.slice(2, 4)}` : cap
  })
}

const hasData = (s: MonthSummary) => s.income !== 0 || s.expenses !== 0 || s.saving !== 0

export function historyTable(data: BudgetData, endMonth: MonthKey, threshold: number, startDay = 1): HistoryTable {
  const months = rolling12(endMonth)
  const all = months.map((m) => monthSummary(data, m, startDay))
  const first = all.findIndex(hasData)
  const isTracked = (i: number) => first >= 0 && i >= first
  const tracked = first >= 0 ? all.slice(first) : []
  const count = tracked.length

  const sum = (k: 'income' | 'expenses' | 'saving' | 'balance') => tracked.reduce((s, x) => s + x[k], 0)
  const avgOf = (total: number) => (count ? Math.round(total / count) : null)
  const expensesTotal = sum('expenses')
  const highExpenses = count ? (expensesTotal / count) * HIGH_EXPENSES : Infinity

  const money = (n: number, key: 'income' | 'expenses' | 'saving' | 'balance', name: string, state: (v: number) => CellState = () => ''): HistoryRow => {
    const total = sum(key)
    return {
      n, key, name,
      cells: all.map((s, i) => ({ month: s.month, value: isTracked(i) ? s[key] : null, state: isTracked(i) ? state(s[key]) : '' })),
      total: count ? total : null,
      average: avgOf(total),
    }
  }
  const income = sum('income')
  const saving = sum('saving')
  const rates = tracked.map((s) => s.savingRate).filter((r): r is number => r !== null)

  const rows: HistoryRow[] = [
    money(1, 'income', 'Revenus'),
    money(2, 'expenses', 'Dépenses', (v) => (v > highExpenses ? 'bad' : '')),
    money(3, 'saving', 'Épargne et investissements'),
    {
      n: 4, key: 'rate', name: 'Taux d’épargne',
      cells: all.map((s, i) => ({ month: s.month, value: isTracked(i) ? s.savingRate : null, state: '' })),
      // Total : épargne de l'année / revenus de l'année ; moyenne : moyenne des taux mensuels.
      total: income > 0 ? saving / income : null,
      average: rates.length ? rates.reduce((a, b) => a + b, 0) / rates.length : null,
    },
    money(5, 'balance', 'Solde disponible', (v) => (v < threshold ? 'warn' : v >= COMFORTABLE ? 'good' : '')),
  ]
  return { months, tracked, rows, highExpenses }
}

/** Sous-titre : « 30 229,06 € de revenus, 10 510,00 € épargnés : 34,8 % des revenus mis de côté sur l'année. » */
export function historySummary(t: HistoryTable): string {
  const income = t.rows[0]!.total
  const saving = t.rows[2]!.total
  if (income === null || saving === null) return 'Aucune opération sur ces douze mois.'
  const span = t.tracked.length === 12 ? 'sur l’année' : `sur ${t.tracked.length} mois`
  const rate = t.rows[3]!.total
  return `${formatEur(income)} de revenus, ${formatEur(saving)} épargnés${rate === null ? '' : ` : ${formatPct(rate)} des revenus mis de côté ${span}`}.`
}

/** Montant d'une cellule, au format des négatifs choisi (les dépenses s'affichent en négatif). */
export function cellText(key: HistoryKey, value: number | null, accounting: boolean): string {
  if (value === null) return ''
  if (key === 'rate') return formatPct(value)
  return formatEur(key === 'expenses' ? -value : value, { accounting })
}

/** Légende des mises en forme : seuils en euros ronds. */
export function legendTexts(t: HistoryTable, threshold: number) {
  const eur = (c: number) => formatEur(c, { whole: true })
  return {
    low: `sous ${eur(threshold)}`,
    good: `${eur(COMFORTABLE)} et plus`,
    high: Number.isFinite(t.highExpenses) ? `plus de ${eur(t.highExpenses)}` : '',
  }
}

// Ce que montre l'année --------------------------------------------------------------------------

export interface YearFact {
  label: string
  text: string
  state: CellState
  total?: boolean
}

const at = (s: MonthSummary, amount: string) => `${monthNameShort(s.month)} · ${amount}`

function median(values: number[]): number {
  const v = [...values].sort((a, b) => a - b)
  const m = Math.floor(v.length / 2)
  return v.length % 2 ? v[m]! : (v[m - 1]! + v[m]!) / 2
}

export function yearFacts(t: HistoryTable, threshold: number, goalPct: number): YearFact[] {
  const s = t.tracked
  if (!s.length) return []
  const by = (k: 'balance' | 'income' | 'saving', dir: 1 | -1) => s.reduce((best, x) => (dir * (x[k] - best[k]) > 0 ? x : best))
  const best = by('balance', 1)
  const worst = by('balance', -1)
  const facts: YearFact[] = [
    { label: 'Meilleur mois', text: at(best, formatEur(best.balance)), state: best.balance >= COMFORTABLE ? 'good' : '' },
    { label: 'Mois le plus serré', text: at(worst, formatEur(worst.balance)), state: worst.balance < threshold ? 'warn' : '' },
  ]
  // Revenu exceptionnel : le mois le plus éloigné au-dessus du revenu médian (au moins 10 % de plus).
  if (s.length >= 3) {
    const med = median(s.map((x) => x.income))
    const top = by('income', 1)
    if (med > 0 && top.income - med >= med * 0.1) {
      facts.push({ label: 'Revenu exceptionnel', text: at(top, formatEur(Math.round(top.income - med), { signed: true })), state: '' })
    }
  }
  const most = by('saving', 1)
  const least = by('saving', -1)
  const belowGoal = (x: MonthSummary) => x.savingRate !== null && x.savingRate * 100 < goalPct
  facts.push(
    { label: 'Épargne la plus forte', text: at(most, formatEur(most.saving)), state: '' },
    { label: 'Épargne la plus faible', text: at(least, formatEur(least.saving)), state: belowGoal(least) ? 'warn' : '' },
    { label: 'Solde cumulé', text: formatEur(t.rows[4]!.total), state: '', total: true },
  )
  return facts
}

// Graphique des dépenses ------------------------------------------------------------------------

const capital = (x: string) => x.charAt(0).toUpperCase() + x.slice(1)
const list = (names: string[]) => (names.length === 1 ? names[0]! : `${names.slice(0, -1).join(', ')} et ${names.at(-1)}`)
const WORDS = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze']

/** Titre : le constat (« Mars et mai ont été les mois les plus dépensiers »). */
export function expensesHeadline(t: HistoryTable): string {
  const s = t.tracked
  if (!s.length) return 'Aucune dépense sur ces douze mois'
  const high = s.filter((x) => x.expenses > t.highExpenses).map((x) => monthName(x.month))
  if (high.length === 1) return `${capital(high[0]!)} a été le mois le plus dépensier`
  if (high.length >= 2 && high.length <= 3) return `${capital(list(high))} ont été les mois les plus dépensiers`
  if (high.length > 3) return `${capital(WORDS[high.length] ?? String(high.length))} mois ont dépassé la moyenne de plus de 15 %`
  return 'Les dépenses sont restées proches de la moyenne'
}

export function expensesSubtitle(t: HistoryTable): string {
  const avg = t.rows[1]!.average
  return `Dépenses mensuelles, hors épargne ; trait : moyenne de ${formatEur(avg ?? 0)}`
}

export function expensesAria(t: HistoryTable): string {
  const s = t.tracked
  if (!s.length) return 'Aucune dépense sur ces douze mois'
  const top = s.reduce((a, b) => (b.expenses > a.expenses ? b : a))
  const first = s[0]!.month
  const last = s.at(-1)!.month
  return `Dépenses mensuelles de ${monthLabel(first).toLowerCase()} à ${monthLabel(last).toLowerCase()}, maximum en ${monthName(top.month)} à ${formatEur(top.expenses, { whole: true })}`
}

// Barre de formule ------------------------------------------------------------------------------

const LETTERS = 'CDEFGHIJKLMN'
const n2 = (c: number) => formatEur(c, { unit: false })

/** Référence d'une cellule : colonnes C à N pour les mois, O (Total), P (Moyenne) ; ligne 1 = en-tête. */
export function cellRef(row: HistoryRow, col: number | 'total' | 'average'): string {
  const letter = col === 'total' ? 'O' : col === 'average' ? 'P' : LETTERS[col]
  return `${letter}${row.n + 1}`
}

export function historyFormula(t: HistoryTable, row: HistoryRow, col: number | 'total' | 'average'): { name: string, parts: FormulaPart[] } {
  const name = cellRef(row, col)
  const letter = col === 'total' ? 'O' : col === 'average' ? 'P' : LETTERS[col]!
  const first = t.tracked.length ? LETTERS[12 - t.tracked.length]! : 'C'
  if (col === 'total' || col === 'average') {
    if (row.key === 'rate') {
      return col === 'total'
        ? { name, parts: ['= ', { term: 'Épargne' }, ` O4 / `, { term: 'Revenus' }, ` O2 = ${formatPct(row.total)}`] }
        : { name, parts: ['= MOYENNE(', `${first}5:N5) = ${formatPct(row.average)}`] }
    }
    const fn = col === 'total' ? 'SOMME' : 'MOYENNE'
    const v = col === 'total' ? row.total : row.average
    return { name, parts: [`= ${fn}(${first}${row.n + 1}:N${row.n + 1}) = ${formatEur(v)}`] }
  }
  const cell = row.cells[col]!
  const m = `${monthName(cell.month)} ${cell.month.slice(0, 4)}`
  if (cell.value === null) return { name, parts: [`= aucune opération en ${m}`] }
  switch (row.key) {
    case 'rate': {
      const sum = t.tracked.find((s) => s.month === cell.month)!
      return { name, parts: ['= ', { term: 'Épargne' }, ` ${n2(sum.saving)} / `, { term: 'Revenus' }, ` ${n2(sum.income)} = ${formatPct(cell.value)}`] }
    }
    case 'balance':
      return { name, parts: [`= ${letter}2 − ${letter}3 − ${letter}4 = ${formatEur(cell.value)}`] }
    case 'expenses': {
      const sum = t.tracked.find((s) => s.month === cell.month)!
      return { name, parts: ['= ', { term: 'Dépenses fixes' }, ` ${n2(sum.fixed)} + `, { term: 'Dépenses variables' }, ` ${n2(sum.variable)} = ${formatEur(cell.value)} en ${m}`] }
    }
    default:
      return { name, parts: ['= ', { term: row.name }, ` SOMME(${m}) = ${formatEur(cell.value)}`] }
  }
}
