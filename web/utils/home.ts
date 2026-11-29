/**
 * Feuille Accueil (maquettes Main.dc.html et Mobile-Accueil.dc.html) : cellules nommées et leurs
 * variations, alertes, dépenses variables, dernières opérations, courbe du solde et patrimoine.
 * Fonctions pures, montants en centimes.
 */
import type { CategoryGroupRecord, CategoryRecord, ChartColor, GroupKind, InvestmentSnapshotRecord, TransactionRecord } from '~/types/pocketbase'
import { monthSummary, type BudgetData, type MonthSummary } from './budget'
import type { FormulaPart } from '~/components/FormulaBar.vue'
import { addMonths, dateDay, monthBounds, monthLabel, monthName, monthNameShort, monthOfDate, rolling12, type MonthKey } from './dates'
import { formatEur, formatPct } from './money'
import type { BudgetSheet, SheetLine, SheetTotal } from './sheet'
import { compareTransactions } from './transactions'

const NBSP = '\u00A0'
const WORDS = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze']
const word = (k: number) => WORDS[k] ?? String(k)
const plural = (k: number, one: string, many: string) => (k > 1 ? many : one)

/** Un mois « suivi » : au moins une opération dans un groupe. */
export function hasData(s: MonthSummary): boolean {
  return s.income !== 0 || s.expenses !== 0 || s.saving !== 0
}

// Cellules nommées ---------------------------------------------------------------------------

export type Tone = 'up' | 'down' | ''

/** Ligne de variation d'une cellule : partie en gras (colorée selon `tone`), puis texte. */
export interface KpiCaption {
  strong: string
  text: string
  /** « up » : évolution favorable (positive) ; « down » : défavorable (negative). */
  tone: Tone
}

const caption = (text: string, strong = '', tone: Tone = ''): KpiCaption => ({ strong, text, tone })

/** Solde : écart en euros avec le mois précédent. `short` : « vs octobre » (mobile). */
export function balanceCaption(cur: MonthSummary, prev: MonthSummary, short = false): KpiCaption {
  const m = monthName(prev.month)
  if (!hasData(prev)) return caption(`Aucune opération en ${m}`)
  const diff = cur.balance - prev.balance
  if (diff === 0) return caption(`Identique à ${m}`)
  return caption(short ? `vs ${m}` : `par rapport à ${m}`, formatEur(diff, { signed: true }), diff > 0 ? 'up' : 'down')
}

/**
 * Revenus ou dépenses : variation en pourcentage. Une hausse est favorable pour un revenu et
 * défavorable pour une dépense (KpiCard : la couleur dit si c'est bon pour vous).
 */
export function changeCaption(kind: 'income' | 'expenses', cur: MonthSummary, prev: MonthSummary): KpiCaption {
  const m = monthName(prev.month)
  if (!hasData(prev)) return caption(`Aucune opération en ${m}`)
  const a = cur[kind]
  const b = prev[kind]
  if (a === b) return caption(`Identiques à ${m}`)
  const vs = `vs ${monthNameShort(prev.month)}`
  if (b === 0) return caption(vs, formatEur(a - b, { signed: true }), (a > b) === (kind === 'income') ? 'up' : 'down')
  const ratio = (a - b) / b
  const good = (ratio > 0) === (kind === 'income')
  return caption(vs, formatPct(ratio, { signed: true }), good ? 'up' : 'down')
}

/** Épargne : part des revenus et objectif. */
export function savingCaption(cur: MonthSummary, goalPct: number): KpiCaption {
  if (cur.savingRate === null) return caption(`Objectif ${goalPct}${NBSP}% des revenus`)
  return caption(`${formatPct(cur.savingRate)} des revenus · objectif ${goalPct}${NBSP}%`)
}


/** Reste à dépenser = prévu des variables − réel des variables (négatif s'il est dépassé). */
export function remaining(variables: SheetTotal | undefined): { amount: number, plan: number, real: number } {
  const plan = variables?.plan ?? 0
  const real = variables?.real ?? 0
  return { amount: plan - real, plan, real }
}

export function remainingCaption(variables: SheetTotal | undefined): KpiCaption {
  const { plan } = remaining(variables)
  return caption(plan > 0 ? `sur ${formatEur(plan)} de variables` : 'Aucun prévu pour les variables')
}

// Variables et alertes -----------------------------------------------------------------------

export interface HomeBudget {
  /** Lignes de dépenses variables, numérotées de 1 à n comme dans la maquette. */
  variables: (SheetLine & { local: number })[]
  /** Total des variables (numéro n + 1). */
  variableTotal: SheetTotal | undefined
  fixedTotal: SheetTotal | undefined
}

export function homeBudget(sheet: BudgetSheet): HomeBudget {
  const variables = sheet.rows
    .filter((r): r is SheetLine => r.type === 'line' && r.kind === 'variable')
    .map((r, i) => ({ ...r, local: i + 1 }))
  const total = (kind: GroupKind) => sheet.rows.find((r): r is SheetTotal => r.type === 'total' && r.kind === kind)
  return { variables, variableTotal: total('variable'), fixedTotal: total('fixed') }
}

export interface HomeAlert {
  categoryId: string
  state: 'warn' | 'over'
  text: string
}

/** Badges de l'en-tête : dépenses variables à 90 % ou plus, dans l'ordre du budget. */
export function homeAlerts(budget: HomeBudget): HomeAlert[] {
  const out: HomeAlert[] = []
  for (const r of budget.variables) {
    const { state, pct } = r.consumption
    if (state === 'normal') continue
    let text: string
    if (r.plan === 0) text = `${r.name} : ${formatEur(r.real)} sans prévu`
    else if (state === 'over') text = `${r.name} dépassé de ${formatEur(r.real - r.plan)}`
    else text = `${r.name} à ${pct}${NBSP}%`
    out.push({ categoryId: r.categoryId, state, text })
  }
  return out
}

// Dernières opérations -----------------------------------------------------------------------

type TxLike = Pick<TransactionRecord, 'id' | 'category' | 'date' | 'amount' | 'label' | 'created'>
type CatLike = Pick<CategoryRecord, 'id' | 'group' | 'name' | 'color'>
type GroupLike = Pick<CategoryGroupRecord, 'id' | 'kind'>

export interface RecentOperation {
  id: string
  n: number
  day: string
  label: string
  categoryName: string
  color: ChartColor
  /** Signé : positif pour un revenu, négatif pour une dépense ou un versement d'épargne. */
  amount: number
}

/** Les `limit` opérations les plus récentes du mois, et le nombre total d'opérations du mois. */
export function recentOperations(
  data: { groups: GroupLike[], categories: CatLike[], transactions: TxLike[] },
  month: MonthKey, startDay = 1, limit = 5,
): { items: RecentOperation[], count: number } {
  const ofMonth = data.transactions.filter((t) => monthOfDate(t.date, startDay) === month).sort(compareTransactions)
  const cats = new Map(data.categories.map((c) => [c.id, c]))
  const kinds = new Map(data.groups.map((g) => [g.id, g.kind]))
  const items = ofMonth.slice(0, limit).map((t, i) => {
    const c = cats.get(t.category)
    const income = c ? kinds.get(c.group) === 'income' : false
    return {
      id: t.id,
      n: i + 1,
      day: dateDay(t.date),
      label: t.label || c?.name || '',
      categoryName: c?.name ?? 'Catégorie supprimée',
      color: c?.color ?? 'chart-8',
      amount: income ? t.amount : -t.amount,
    }
  })
  return { items, count: ofMonth.length }
}

/** « 47 opérations ce mois-ci ». */
export function operationsCount(count: number): string {
  if (count === 0) return 'Aucune opération ce mois-ci'
  return `${count} ${plural(count, 'opération', 'opérations')} ce mois-ci`
}

/** « Synchronisé il y a 2 min » : depuis les dernières données reçues du serveur. */
export function syncedLabel(syncedAt: number | null, now: number): string {
  if (syncedAt === null) return 'Synchronisation…'
  const min = Math.floor((now - syncedAt) / 60_000)
  if (min < 1) return 'Synchronisé à l’instant'
  if (min < 60) return `Synchronisé il y a ${min} min`
  const h = Math.floor(min / 60)
  if (h < 24) return `Synchronisé il y a ${h} h`
  const d = new Date(syncedAt)
  return `Synchronisé le ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`
}

// Courbe du solde ----------------------------------------------------------------------------

/**
 * Solde des 12 mois glissants qui finissent au mois affiché, à partir du premier mois suivi
 * (un compte récent n'affiche pas une suite de zéros). Le mois affiché est toujours présent.
 */
export function balanceSeries(data: BudgetData, month: MonthKey, startDay = 1): MonthSummary[] {
  const all = rolling12(month).map((m) => monthSummary(data, m, startDay))
  const first = all.findIndex(hasData)
  return first < 0 ? all.slice(-1) : all.slice(first)
}

/** Montant arrondi à l'euro s'il tombe juste (« 100 € »), au centime sinon. */
export function roundEur(cents: number): string {
  return cents % 100 === 0 ? formatEur(cents, { whole: true }) : formatEur(cents)
}

/**
 * Titre du graphique : le constat, chiffre compris (Chart : « Le solde est passé sous 100 € six
 * mois sur onze »), et non le sujet.
 */
export function balanceHeadline(series: MonthSummary[], threshold: number): string {
  const values = series.map((s) => s.balance)
  const n = values.length
  const last = values[n - 1] ?? 0
  const thr = roundEur(threshold)
  if (n <= 1) return `Premier mois suivi : solde de ${formatEur(last)} en ${monthName(series[0]!.month)}`
  const below = values.filter((v) => v < threshold).length

  // Remontée (ou baisse) continue sur au moins les deux derniers mois.
  let k = n - 1
  while (k > 0 && values[k - 1]! < values[k]!) k--
  const rises = n - 1 - k
  if (rises >= 2 && last >= threshold) {
    const since = monthName(series[k + 1]!.month)
    return below > 0
      ? `Le solde remonte depuis ${since}, après ${word(below)} mois sous ${thr}`
      : `Le solde progresse depuis ${since}`
  }
  k = n - 1
  while (k > 0 && values[k - 1]! > values[k]!) k--
  const falls = n - 1 - k
  if (falls >= 2) {
    const since = monthName(series[k + 1]!.month)
    return last < threshold
      ? `Le solde baisse depuis ${since} et passe sous ${thr}`
      : `Le solde baisse depuis ${since}`
  }
  if (below === 0) return `Le solde est resté au-dessus de ${thr} ${n === 12 ? 'toute l’année' : `pendant ${word(n)} mois`}`
  return `Le solde est passé sous ${thr} ${word(below)} mois sur ${word(n)}`
}

/** Sous-titre : la mesure et la période. */
export function balanceSubtitle(series: MonthSummary[]): string {
  const first = series[0]!.month
  const last = series.at(-1)!.month
  const period = first === last ? monthLabel(last).toLowerCase() : `${monthLabel(first).toLowerCase()} à ${monthLabel(last).toLowerCase()}`
  return `Solde disponible en fin de mois, ${period}`
}

/** Description du graphique pour les lecteurs d'écran. */
export function balanceAria(series: MonthSummary[], threshold: number): string {
  const n = series.length
  const below = series.filter((s) => s.balance < threshold).length
  const last = series.at(-1)!
  const scope = n === 1 ? 'un mois' : `${word(n)} mois`
  const low = threshold > 0 ? ` : sous ${roundEur(threshold)} ${word(below)} mois sur ${word(n)},` : ' :'
  return `Solde mensuel sur ${scope}${low} ${formatEur(last.balance)} en ${monthName(last.month)}`
}

/** Mois précédent du mois affiché, pour les variations. */
export const previousMonth = (month: MonthKey) => addMonths(month, -1)

// Patrimoine ---------------------------------------------------------------------------------

type SavingCat = Pick<CategoryRecord, 'id' | 'group' | 'name' | 'color' | 'order' | 'archived'>
type SnapshotLike = Pick<InvestmentSnapshotRecord, 'category' | 'date' | 'value'>

export interface SavingRow {
  categoryId: string
  name: string
  color: ChartColor
  /** Total versé jusqu'à la fin du mois affiché. */
  paid: number
  /** Dernière valorisation à la fin du mois ; à défaut, le total versé. */
  value: number
  gain: number
  /** Date de la valorisation utilisée ; null si la valeur est le versé. */
  valuedOn: string | null
}

export interface SavingsSummary {
  rows: SavingRow[]
  paid: number
  value: number
  gain: number
}

/** Patrimoine épargné à la fin du mois : versé, valeur et plus-value par support. */
export function savingsSummary(
  data: { groups: GroupLike[], categories: SavingCat[], transactions: Pick<TransactionRecord, 'category' | 'date' | 'amount'>[], snapshots: SnapshotLike[] },
  month: MonthKey, startDay = 1,
): SavingsSummary {
  const { to } = monthBounds(month, startDay)
  const savingGroups = new Set(data.groups.filter((g) => g.kind === 'saving').map((g) => g.id))
  const cats = data.categories.filter((c) => savingGroups.has(c.group)).sort((a, b) => a.order - b.order)
  const paid: Record<string, number> = {}
  for (const t of data.transactions) {
    if (dateDay(t.date) <= to) paid[t.category] = (paid[t.category] ?? 0) + t.amount
  }
  const latest: Record<string, SnapshotLike> = {}
  for (const s of data.snapshots) {
    const d = dateDay(s.date)
    if (d > to) continue
    const cur = latest[s.category]
    if (!cur || dateDay(cur.date) <= d) latest[s.category] = s
  }
  const rows: SavingRow[] = []
  for (const c of cats) {
    const p = paid[c.id] ?? 0
    const snap = latest[c.id]
    // Une ligne archivée sans argent placé n'a rien à montrer.
    if (c.archived && p === 0 && !snap) continue
    const value = snap ? snap.value : p
    rows.push({ categoryId: c.id, name: c.name, color: c.color, paid: p, value, gain: value - p, valuedOn: snap ? dateDay(snap.date) : null })
  }
  const sum = (k: 'paid' | 'value' | 'gain') => rows.reduce((s, r) => s + r[k], 0)
  return { rows, paid: sum('paid'), value: sum('value'), gain: sum('gain') }
}

// Barre de formule ---------------------------------------------------------------------------

export type HomeCell = 'balance' | 'income' | 'expenses' | 'saving' | 'remaining'

export interface HomeFormulaInput {
  summary: MonthSummary
  budget: HomeBudget
  /** Nombre d'opérations du mois par groupe. */
  counts: Record<GroupKind, number>
  groupNames: Partial<Record<GroupKind, string>>
}

const n2 = (c: number) => formatEur(c, { unit: false })
const opsText = (k: number) => (k === 0 ? 'aucune opération' : `${k} ${plural(k, 'opération', 'opérations')}`)

/** Calcul d'une cellule nommée, affiché dans la barre de formule (KpiCard : un clic montre le calcul). */
export function homeFormula(cell: HomeCell, f: HomeFormulaInput): { name: string, parts: FormulaPart[] } {
  const s = f.summary
  const m = monthName(s.month)
  const g = (k: GroupKind, fallback: string) => f.groupNames[k] ?? fallback
  switch (cell) {
    case 'income':
      return { name: 'B2', parts: ['= ', { term: 'Revenus' }, ` SOMME(${g('income', 'Revenus')}, ${m}) · ${opsText(f.counts.income)} = ${formatEur(s.income)}`] }
    case 'expenses':
      return { name: 'B3', parts: ['= ', { term: g('fixed', 'Dépenses fixes') }, ` ${n2(s.fixed)} + `, { term: g('variable', 'Dépenses variables') }, ` ${n2(s.variable)} = ${formatEur(s.expenses)}`] }
    case 'saving': {
      const rate = s.savingRate === null ? '' : ` · ${n2(s.saving)} / ${n2(s.income)} = ${formatPct(s.savingRate)} des revenus`
      return { name: 'B4', parts: ['= ', { term: 'Épargne' }, ` SOMME(${g('saving', 'Épargne et investissements')}, ${m}) · ${opsText(f.counts.saving)} = ${formatEur(s.saving)}${rate}`] }
    }
    case 'remaining': {
      const r = remaining(f.budget.variableTotal)
      return { name: 'B5', parts: ['= ', { term: 'Prévu variables' }, ` ${n2(r.plan)} − `, { term: 'Réel variables' }, ` ${n2(r.real)} = ${formatEur(r.amount)}`] }
    }
    default:
      return { name: 'Solde', parts: ['= ', { term: 'Revenus' }, ` ${n2(s.income)} − `, { term: 'Dépenses' }, ` ${n2(s.expenses)} − `, { term: 'Épargne' }, ` ${n2(s.saving)}`] }
  }
}

/** Nombre d'opérations du mois par type de groupe. */
export function countsByKind(
  data: { groups: GroupLike[], categories: Pick<CategoryRecord, 'id' | 'group'>[], transactions: Pick<TransactionRecord, 'category' | 'date'>[] },
  month: MonthKey, startDay = 1,
): Record<GroupKind, number> {
  const kinds = new Map(data.groups.map((g) => [g.id, g.kind]))
  const catKind = new Map(data.categories.map((c) => [c.id, kinds.get(c.group)]))
  const out: Record<GroupKind, number> = { income: 0, fixed: 0, variable: 0, saving: 0 }
  for (const t of data.transactions) {
    if (monthOfDate(t.date, startDay) !== month) continue
    const k = catKind.get(t.category)
    if (k) out[k]++
  }
  return out
}
