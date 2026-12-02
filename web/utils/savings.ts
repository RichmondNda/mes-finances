/**
 * Feuille Épargne (maquette Epargne.dc.html) et patrimoine de l'Accueil : versé, valeur, plus-value,
 * objectifs, cellules nommées et courbe sur 12 mois. Fonctions pures, montants en centimes.
 *
 * Valeur d'un support = dernier relevé (investment_snapshot) + versements postérieurs à ce relevé ;
 * sans relevé, la valeur est le total versé. Un versement du jour du relevé est compris dans le relevé.
 */
import type { FormulaPart } from '~/components/FormulaBar.vue'
import type { BudgetRecord, CategoryGroupRecord, CategoryRecord, ChartColor, InvestmentSnapshotRecord, TransactionRecord } from '~/types/pocketbase'
import { monthSummary, signedAmount, type BudgetData } from './budget'
import { dateDay, monthBounds, monthLabel, monthName, monthNameShort, rolling12, type MonthKey } from './dates'
import { formatEur, formatPct } from './money'

type GroupLike = Pick<CategoryGroupRecord, 'id' | 'kind'>
type SavingCat = Pick<CategoryRecord, 'id' | 'group' | 'name' | 'color' | 'order' | 'archived'> & Partial<Pick<CategoryRecord, 'goal'>>
type TxLike = Pick<TransactionRecord, 'category' | 'date' | 'amount'> & Partial<Pick<TransactionRecord, 'withdrawal'>>
type SnapshotLike = Pick<InvestmentSnapshotRecord, 'category' | 'date' | 'value'>

export interface SavingsData {
  groups: GroupLike[]
  categories: SavingCat[]
  transactions: TxLike[]
  snapshots: SnapshotLike[]
}

export interface SavingRow {
  n: number
  categoryId: string
  name: string
  color: ChartColor
  /** Total versé jusqu'à la fin du mois affiché. */
  paid: number
  /** Dernier relevé + versements postérieurs ; sans relevé, le total versé. */
  value: number
  gain: number
  /** Plus-value / versé ; null si rien n'a été versé. */
  perf: number | null
  /** Date (AAAA-MM-JJ) du relevé utilisé ; null sans relevé. */
  valuedOn: string | null
  /** Valeur du relevé utilisé ; null sans relevé. */
  snapshotValue: number | null
  /** Versements faits après le relevé. */
  paidSince: number
  /** Nombre de versements jusqu'à la fin du mois. */
  count: number
  /** Objectif en centimes ; 0 = aucun. */
  goal: number
  /** Valeur / objectif, en pourcentage arrondi ; null sans objectif. */
  goalPct: number | null
}

export interface SavingsSummary {
  rows: SavingRow[]
  paid: number
  value: number
  gain: number
  perf: number | null
}

/** Supports d'épargne (lignes des groupes « saving »), dans l'ordre du budget. */
export function savingCategories<C extends Pick<CategoryRecord, 'group' | 'order'>>(data: { groups: GroupLike[], categories: C[] }): C[] {
  const groups = new Set(data.groups.filter((g) => g.kind === 'saving').map((g) => g.id))
  return data.categories.filter((c) => groups.has(c.group)).sort((a, b) => a.order - b.order)
}

/** Patrimoine épargné à la fin du mois : versé, valeur et plus-value par support. */
export function savingsSummary(data: SavingsData, month: MonthKey, startDay = 1): SavingsSummary {
  return savingsAt(data, monthBounds(month, startDay).to)
}

/** Patrimoine épargné au jour `day` (AAAA-MM-JJ) inclus. */
export function savingsAt(data: SavingsData, day: string): SavingsSummary {
  const latest: Record<string, SnapshotLike> = {}
  for (const s of data.snapshots) {
    const d = dateDay(s.date)
    if (d > day) continue
    const cur = latest[s.category]
    if (!cur || dateDay(cur.date) <= d) latest[s.category] = s
  }
  const paid: Record<string, number> = {}
  const since: Record<string, number> = {}
  const count: Record<string, number> = {}
  for (const t of data.transactions) {
    const d = dateDay(t.date)
    if (d > day) continue
    paid[t.category] = (paid[t.category] ?? 0) + signedAmount(t)
    count[t.category] = (count[t.category] ?? 0) + 1
    const snap = latest[t.category]
    if (snap && d > dateDay(snap.date)) since[t.category] = (since[t.category] ?? 0) + signedAmount(t)
  }

  const rows: SavingRow[] = []
  for (const c of savingCategories(data)) {
    const p = paid[c.id] ?? 0
    const snap = latest[c.id]
    // Une ligne archivée sans argent placé n'a rien à montrer.
    if (c.archived && p === 0 && !snap) continue
    const paidSince = since[c.id] ?? 0
    const value = snap ? snap.value + paidSince : p
    const goal = c.goal ?? 0
    rows.push({
      n: rows.length + 1,
      categoryId: c.id,
      name: c.name,
      color: c.color,
      paid: p,
      value,
      gain: value - p,
      perf: p > 0 ? (value - p) / p : null,
      valuedOn: snap ? dateDay(snap.date) : null,
      snapshotValue: snap ? snap.value : null,
      paidSince,
      count: count[c.id] ?? 0,
      goal,
      goalPct: goal > 0 ? Math.round((value * 100) / goal) : null,
    })
  }
  const sum = (k: 'paid' | 'value' | 'gain') => rows.reduce((s, r) => s + r[k], 0)
  const total = { paid: sum('paid'), value: sum('value'), gain: sum('gain') }
  return { rows, ...total, perf: total.paid > 0 ? total.gain / total.paid : null }
}

// Courbe et cellules nommées ------------------------------------------------------------------

export interface SavingsPoint {
  month: MonthKey
  paid: number
  value: number
}

/** Valeur et versé cumulé à la fin de chacun des 12 derniers mois, à partir du premier mois avec de l'épargne. */
export function savingsSeries(data: SavingsData, month: MonthKey, startDay = 1): SavingsPoint[] {
  const all = rolling12(month).map((m) => {
    const s = savingsSummary(data, m, startDay)
    return { month: m, paid: s.paid, value: s.value }
  })
  const first = all.findIndex((p) => p.paid !== 0 || p.value !== 0)
  return first < 0 ? all.slice(-1) : all.slice(first)
}

export interface SavingsKpis {
  /** Versé sur les mois suivis des 12 derniers (au plus 12). */
  paid12: number
  income12: number
  /** Nombre de mois suivis. */
  months: number
  /** Moyenne mensuelle sur ces mois. */
  average: number
  paidMonth: number
  planMonth: number
  firstMonth: MonthKey
}

type KpiData = BudgetData & { categories: Pick<CategoryRecord, 'id' | 'group' | 'order'>[], budgets: Pick<BudgetRecord, 'category' | 'month' | 'amount'>[] }

export function savingsKpis(data: KpiData, month: MonthKey, startDay = 1): SavingsKpis {
  const summaries = rolling12(month).map((m) => monthSummary(data, m, startDay))
  let first = summaries.findIndex((s) => s.income !== 0 || s.expenses !== 0 || s.saving !== 0)
  if (first < 0) first = summaries.length - 1
  const tracked = summaries.slice(first)
  const paid12 = tracked.reduce((s, x) => s + x.saving, 0)
  const income12 = tracked.reduce((s, x) => s + x.income, 0)
  const cats = new Set(savingCategories(data).map((c) => c.id))
  const planMonth = data.budgets.filter((b) => b.month === month && cats.has(b.category)).reduce((s, b) => s + b.amount, 0)
  return {
    paid12,
    income12,
    months: tracked.length,
    average: Math.round(paid12 / tracked.length),
    paidMonth: summaries.at(-1)!.saving,
    planMonth,
    firstMonth: tracked[0]!.month,
  }
}

/** « Comme prévu au budget », « 50,00 € de plus que prévu »… */
export function planCaption(paid: number, plan: number): string {
  if (plan === 0) return paid === 0 ? 'Aucun versement prévu' : 'Aucun versement prévu au budget'
  if (paid === plan) return 'Comme prévu au budget'
  return paid > plan ? `${formatEur(paid - plan)} de plus que prévu` : `${formatEur(plan - paid)} de moins que prévu`
}

/** Période courte : « déc. 2025 à nov. 2026 ». */
export function shortPeriod(first: MonthKey, last: MonthKey): string {
  const f = (m: MonthKey) => `${monthNameShort(m)} ${m.slice(0, 4)}`
  return first === last ? f(last) : `${f(first)} à ${f(last)}`
}

/** Variation de la cellule Patrimoine : « +433,50 € de plus-value sur 16 350,00 € versés (+2,7 %) ». */
export function patrimonyCaption(s: SavingsSummary): { strong: string, text: string, tone: 'up' | 'down' | '' } {
  if (s.paid === 0 && s.value === 0) return { strong: '', text: 'Aucun versement pour l’instant', tone: '' }
  if (s.gain === 0) return { strong: '', text: `Aucune plus-value sur ${formatEur(s.paid)} versés`, tone: '' }
  const perf = s.perf === null ? '' : ` (${formatPct(s.perf, { signed: true })})`
  return {
    strong: formatEur(s.gain, { signed: true }),
    text: `de ${s.gain > 0 ? 'plus-value' : 'moins-value'} sur ${formatEur(s.paid)} versés${perf}`,
    tone: s.gain > 0 ? 'up' : 'down',
  }
}

const dm = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}`
const dmy = (day: string) => `${dm(day)}/${day.slice(0, 4)}`

/** Date d'un relevé dans la grille : « 28/11 », ou « 31/12/2025 » s'il date d'une autre année. */
export function updatedLabel(valuedOn: string | null, month: MonthKey): string {
  if (!valuedOn) return 'Aucun relevé'
  return valuedOn.slice(0, 4) === month.slice(0, 4) ? dm(valuedOn) : dmy(valuedOn)
}

/** Sous-titre de la page : la dernière mise à jour des valeurs. */
export function lastUpdateText(s: SavingsSummary): string {
  const dated = s.rows.filter((r) => r.valuedOn)
  if (!dated.length) return 'Aucune valeur saisie : la valeur de chaque support est son total versé.'
  const last = dated.reduce((d, r) => (r.valuedOn! > d ? r.valuedOn! : d), '')
  const names = dated.filter((r) => r.valuedOn === last).map((r) => r.name)
  const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} et ${names.at(-1)}`
  return `Valeurs saisies à la main ; dernière mise à jour le ${dm(last)} : ${list}.`
}

/** Pied de la grille : « Objectifs : Livret A 11 500 € · PEA 10 000 € ». */
export function goalsText(s: SavingsSummary): string {
  const withGoal = s.rows.filter((r) => r.goal > 0)
  if (!withGoal.length) return 'Aucun objectif. Ajoutez-en un dans « Mettre à jour une valeur ».'
  const eur = (c: number) => (c % 100 === 0 ? formatEur(c, { whole: true }) : formatEur(c))
  return `Objectifs : ${withGoal.map((r) => `${r.name} ${eur(r.goal)}`).join(' · ')}`
}

/** « 2,5 » : un rapport à une décimale, sans décimale nulle. */
function ratioText(r: number): string {
  const t = Math.round(r * 10)
  return t % 10 === 0 ? String(t / 10) : `${Math.floor(t / 10)},${t % 10}`
}

/** Titre de la courbe : le constat (« Le patrimoine a été multiplié par 2,5 en un an, surtout grâce aux versements »). */
export function savingsHeadline(series: SavingsPoint[]): string {
  const first = series[0]!
  const last = series.at(-1)!
  if (series.length === 1 || first.value <= 0) return `Patrimoine de ${formatEur(last.value)} fin ${monthName(last.month)}`
  const span = series.length === 12 ? 'en un an' : `en ${series.length} mois`
  const ratio = last.value / first.value
  const fromPaid = last.paid - first.paid
  const fromGain = (last.value - last.paid) - (first.value - first.paid)
  const why = fromPaid >= fromGain ? 'surtout grâce aux versements' : 'surtout grâce aux plus-values'
  if (ratio >= 1.5) return `Le patrimoine a été multiplié par ${ratioText(ratio)} ${span}, ${why}`
  if (ratio > 1) return `Le patrimoine a progressé de ${formatPct(ratio - 1)} ${span}, ${why}`
  if (ratio === 1) return `Le patrimoine est stable ${span}`
  return `Le patrimoine a baissé de ${formatPct(1 - ratio)} ${span}`
}

/** Sous-titre de la courbe : la mesure et la période. */
export function savingsSubtitle(series: SavingsPoint[]): string {
  const first = series[0]!.month
  const last = series.at(-1)!.month
  const period = first === last ? monthLabel(last).toLowerCase() : `${monthLabel(first).toLowerCase()} à ${monthLabel(last).toLowerCase()}`
  return `Valeur et versé cumulé en fin de mois, ${period}`
}

/** Description du graphique pour les lecteurs d'écran. */
export function savingsAria(series: SavingsPoint[]): string {
  const first = series[0]!
  const last = series.at(-1)!
  const w = (c: number) => formatEur(c, { whole: true })
  const period = first.month === last.month ? monthLabel(last.month).toLowerCase() : `de ${monthLabel(first.month).toLowerCase()} à ${monthLabel(last.month).toLowerCase()}`
  return `Patrimoine ${period} : de ${w(first.value)} à ${w(last.value)}, versé cumulé de ${w(first.paid)} à ${w(last.paid)}`
}

// Barre de formule -----------------------------------------------------------------------------

const n2 = (c: number) => formatEur(c, { unit: false })

/** Cellule Patrimoine : la somme des valeurs des supports. */
export function patrimonyFormula(s: SavingsSummary): { name: string, parts: FormulaPart[] } {
  if (!s.rows.length) return { name: 'Patrimoine', parts: ['= aucun support d’épargne'] }
  const parts: FormulaPart[] = ['= ']
  s.rows.forEach((r, i) => {
    if (i) parts.push(' + ')
    parts.push({ term: r.name }, ` ${n2(r.value)}`)
  })
  return { name: 'Patrimoine', parts }
}

/** Cellule de la grille des supports : colonne C (Versé) ou D (Valeur) ; la ligne 1 est l'en-tête. */
export function supportFormula(r: SavingRow, col: 'paid' | 'value', month: MonthKey, startDay = 1): { name: string, parts: FormulaPart[] } {
  const row = r.n + 1
  if (col === 'paid') {
    const { to } = monthBounds(month, startDay)
    const ops = r.count === 0 ? 'aucun versement' : `${r.count} ${r.count > 1 ? 'versements' : 'versement'}`
    return { name: `C${row}`, parts: ['= ', { term: r.name }, ` SOMME(versements jusqu’au ${dmy(to)}) · ${ops} = ${formatEur(r.paid)}`] }
  }
  if (r.valuedOn === null) {
    return { name: `D${row}`, parts: ['= ', { term: r.name }, ` versé ${n2(r.paid)} (aucun relevé) = ${formatEur(r.value)}`] }
  }
  return {
    name: `D${row}`,
    parts: ['= ', { term: r.name }, ` relevé du ${dmy(r.valuedOn)} ${n2(r.snapshotValue!)} + versements depuis ${n2(r.paidSince)} = ${formatEur(r.value)}`],
  }
}

/** Relevé déjà saisi ce jour-là pour ce support : on le met à jour plutôt que d'en créer un second. */
export function snapshotOfDay<T extends SnapshotLike>(snapshots: T[], category: string, day: string): T | undefined {
  return snapshots.find((s) => s.category === category && dateDay(s.date) === day)
}
