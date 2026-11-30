/**
 * Import du fichier Excel « Budget mensuel » (étape 9) : fonctions pures, testées.
 *
 * Le fichier contient des montants mensuels par ligne, rangés en sections :
 *   ligne d'en-tête des mois (dates Excel ou « nov.-25 »), puis pour chaque section
 *   un titre sans montant (« Dépenses fixes »), ses lignes, et une ligne « TOTAL … ».
 * Les lignes hors section (« Solde disponible », « Total des dépenses ») sont ignorées.
 *
 * L'import crée, pour chaque ligne et chaque mois, un prévu et, pour les mois passés,
 * une opération de synthèse datée du dernier jour du mois (source « import »).
 */
import type { ChartColor, GroupKind, TransactionSource } from '~/types/pocketbase'
import { suggestColor } from './categories'
import { monthBounds, monthOfDate, toPbDate, type MonthKey } from './dates'
import { parseEur } from './money'

export type Cell = string | number | boolean | Date | null | undefined

export interface ImportLine {
  /** Numéro de la ligne dans le fichier (1 = première ligne). */
  row: number
  label: string
  /** Montants en centimes, par mois ; mois absent = cellule vide. */
  amounts: Partial<Record<MonthKey, number>>
  /** Aucun montant non nul : la ligne n'est pas importée par défaut. */
  empty: boolean
}

export interface ImportTotal {
  row: number
  label: string
  amounts: Partial<Record<MonthKey, number>>
}

export interface ImportSection {
  index: number
  row: number
  name: string
  /** Type de groupe proposé d'après le nom de la section. */
  kind: GroupKind
  lines: ImportLine[]
  total: ImportTotal | null
}

export interface ImportProblem {
  row: number
  message: string
}

export interface ParsedSheet {
  headerRow: number
  months: MonthKey[]
  sections: ImportSection[]
  /** Lignes hors section, non importées (soldes, total général). */
  ignored: { row: number, label: string }[]
  problems: ImportProblem[]
}

const pad = (n: number) => String(n).padStart(2, '0')

/** Minuscules, sans accents ni espaces superflus : pour rapprocher deux libellés. */
export function normalizeLabel(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase('fr').replace(/\s+/g, ' ').trim()
}

/** Libellé tel qu'il sera enregistré : espaces superflus retirés, 100 caractères au plus. */
export function cleanLabel(text: string): string {
  return text.replace(/\s+/g, ' ').trim().slice(0, 100)
}

/** Abréviations de mois, françaises et anglaises (sans accents). Juillet avant juin : « juil » commence par « jui ». */
const MONTH_WORDS: [RegExp, number][] = [
  [/^jan/, 1], [/^(fev|feb)/, 2], [/^mar/, 3], [/^(avr|apr)/, 4], [/^(mai|may)/, 5], [/^(juil|jul)/, 7], [/^(juin|jun)/, 6],
  [/^(aou|aug)/, 8], [/^sep/, 9], [/^oct/, 10], [/^nov/, 11], [/^dec/, 12],
]

function monthKey(y: number, m: number): MonthKey | null {
  if (!Number.isInteger(y) || !Number.isInteger(m) || m < 1 || m > 12 || y < 2000 || y > 2100) return null
  return `${y}-${pad(m)}`
}

const fullYear = (text: string) => Number(text.length === 2 ? `20${text}` : text)

/** Mois d'une cellule d'en-tête : date Excel (numéro de série), Date, « nov.-25 », « 11/2025 », « 2025-11 ». */
export function cellMonth(value: Cell): MonthKey | null {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : monthKey(value.getFullYear(), value.getMonth() + 1)
  if (typeof value === 'number') {
    // Numéro de série Excel (système 1900) entre l'an 2000 et l'an 2100.
    if (!Number.isInteger(value) || value < 36526 || value > 73050) return null
    const d = new Date(Date.UTC(1899, 11, 30) + value * 86_400_000)
    return monthKey(d.getUTCFullYear(), d.getUTCMonth() + 1)
  }
  if (typeof value !== 'string') return null
  const s = normalizeLabel(value)
  let m = /^(\d{4})-(\d{1,2})(-\d{1,2})?$/.exec(s)
  if (m) return monthKey(Number(m[1]), Number(m[2]))
  m = /^(?:\d{1,2}\/)?(\d{1,2})\/(\d{2}|\d{4})$/.exec(s)
  if (m) return monthKey(fullYear(m[2]!), Number(m[1]))
  m = /^([a-z]+)\.?[\s.\-/]*(\d{2}|\d{4})$/.exec(s)
  if (m) {
    const n = MONTH_WORDS.find(([re]) => re.test(m![1]!))?.[1]
    if (n) return monthKey(fullYear(m[2]!), n)
  }
  return null
}

const isBlank = (v: Cell) => v === null || v === undefined || (typeof v === 'string' && v.trim() === '')
const isTotal = (label: string) => /^total\b/i.test(label)

/** Montant d'une cellule en centimes ; null si vide ; NaN si illisible. */
export function cellAmount(value: Cell): number | null {
  if (isBlank(value)) return null
  if (typeof value === 'number') return Number.isFinite(value) ? Math.round(value * 100) : Number.NaN
  if (typeof value === 'string') return parseEur(value) ?? Number.NaN
  return Number.NaN
}

/** Type de groupe proposé d'après le nom d'une section. */
export function guessKind(name: string): GroupKind {
  const s = normalizeLabel(name)
  if (/revenu|salaire|recette/.test(s)) return 'income'
  if (/epargne|invest|placement/.test(s)) return 'saving'
  if (/fixe/.test(s)) return 'fixed'
  return 'variable'
}

/** Nom de colonne Excel : 0 → A, 26 → AA. */
export function colName(col: number): string {
  let n = col + 1
  let s = ''
  while (n > 0) {
    const k = (n - 1) % 26
    s = String.fromCharCode(65 + k) + s
    n = Math.floor((n - 1) / 26)
  }
  return s
}

/** Lit les lignes d'une feuille (tableau de lignes, cellules brutes). */
export function parseSheet(rows: Cell[][]): ParsedSheet | { error: string } {
  // En-tête : la première ligne dont toutes les cellules remplies (hors colonne A) sont des mois, au moins deux.
  let headerIndex = -1
  let columns: { col: number, month: MonthKey }[] = []
  for (let i = 0; i < rows.length && headerIndex < 0; i++) {
    const cells = (rows[i] ?? []).slice(1).map((v, k) => ({ col: k + 1, v })).filter((c) => !isBlank(c.v))
    if (cells.length < 2) continue
    const months = cells.map((c) => ({ col: c.col, month: cellMonth(c.v) }))
    if (months.every((m) => m.month)) {
      headerIndex = i
      columns = months as { col: number, month: MonthKey }[]
    }
  }
  if (headerIndex < 0) {
    return { error: 'Aucune ligne de mois trouvée. La feuille doit avoir une ligne d’en-tête avec un mois par colonne (par exemple « nov.-25 »).' }
  }

  const seen = new Map<MonthKey, number>()
  for (const c of columns) {
    const first = seen.get(c.month)
    if (first !== undefined) {
      return { error: `Le même mois apparaît dans les colonnes ${colName(first)} et ${colName(c.col)}. Gardez une seule colonne par mois.` }
    }
    seen.set(c.month, c.col)
  }

  const parsed: ParsedSheet = { headerRow: headerIndex + 1, months: columns.map((c) => c.month), sections: [], ignored: [], problems: [] }
  let open: ImportSection | null = null

  for (let i = headerIndex + 1; i < rows.length; i++) {
    const r = rows[i] ?? []
    const row = i + 1
    const label = isBlank(r[0]) ? '' : cleanLabel(String(r[0]))
    const amounts: Partial<Record<MonthKey, number>> = {}
    let filled = false
    for (const c of columns) {
      const a = cellAmount(r[c.col])
      if (a === null) continue
      filled = true
      if (Number.isNaN(a)) {
        parsed.problems.push({ row, message: `Montant illisible en ${colName(c.col)}${row} (« ${String(r[c.col])} ») : il n’est pas importé.` })
      } else if (a < 0 && !isTotal(label)) {
        parsed.problems.push({ row, message: `Montant négatif en ${colName(c.col)}${row} : il n’est pas importé (les montants sont toujours positifs).` })
      } else {
        amounts[c.month] = a
      }
    }

    if (!label) {
      if (filled) parsed.problems.push({ row, message: 'Montants sans libellé en colonne A : la ligne n’est pas importée.' })
      continue
    }
    if (isTotal(label)) {
      if (open) {
        open.total = { row, label, amounts }
        open = null
      } else {
        parsed.ignored.push({ row, label })
      }
      continue
    }
    if (open) {
      const empty = !Object.values(amounts).some((a) => a !== 0)
      open.lines.push({ row, label, amounts, empty })
    } else if (!filled) {
      open = { index: parsed.sections.length, row, name: label, kind: guessKind(label), lines: [], total: null }
      parsed.sections.push(open)
    } else {
      parsed.ignored.push({ row, label })
    }
  }

  parsed.sections = parsed.sections.filter((s) => s.lines.length > 0)
  parsed.sections.forEach((s, k) => { s.index = k })
  if (!parsed.sections.length) return { error: 'Aucune section trouvée sous la ligne des mois (un titre comme « Dépenses fixes », puis ses lignes).' }
  return parsed
}

// --- Correspondance ------------------------------------------------------------------------

interface GroupLike { id: string, name: string, kind: GroupKind, order: number }
interface CategoryLike { id: string, group: string, name: string, color: ChartColor, order: number, archived: boolean }

/** Groupe cible d'une section : groupe existant (« g:<id> ») ou nouveau groupe de la section (« s:<index> »). */
export type GroupKey = `g:${string}` | `s:${number}`
/** Cible d'une ligne : ne pas importer, catégorie existante, ou nouvelle catégorie dans un groupe. */
export type LineTarget = 'skip' | `cat:${string}` | `new:${GroupKey}`

export interface ImportMapping {
  /** Groupe de chaque section, par index. */
  sections: GroupKey[]
  /** Type des nouveaux groupes, par index de section. */
  kinds: GroupKind[]
  /** Cible de chaque ligne, par numéro de ligne du fichier. */
  lines: Record<number, LineTarget>
}

/** Correspondance proposée : rapprochement par nom (casse et accents ignorés). */
export function proposeMapping(parsed: ParsedSheet, groups: GroupLike[], categories: CategoryLike[]): ImportMapping {
  const mapping: ImportMapping = { sections: [], kinds: [], lines: {} }
  const live = categories.filter((c) => !c.archived)
  for (const s of parsed.sections) {
    const group = groups.find((g) => normalizeLabel(g.name) === normalizeLabel(s.name))
    const key: GroupKey = group ? `g:${group.id}` : `s:${s.index}`
    mapping.sections.push(key)
    mapping.kinds.push(group?.kind ?? s.kind)
    for (const l of s.lines) {
      if (l.empty) {
        mapping.lines[l.row] = 'skip'
        continue
      }
      const name = normalizeLabel(l.label)
      const same = live.filter((c) => normalizeLabel(c.name) === name)
      const match = same.find((c) => group && c.group === group.id) ?? same[0]
      mapping.lines[l.row] = match ? `cat:${match.id}` : `new:${key}`
    }
  }
  return mapping
}

/** Change le groupe d'une section : ses lignes « nouvelle ligne » suivent. */
export function setSectionGroup(mapping: ImportMapping, parsed: ParsedSheet, section: number, key: GroupKey): ImportMapping {
  const old = mapping.sections[section]
  const lines = { ...mapping.lines }
  for (const l of parsed.sections[section]?.lines ?? []) {
    if (lines[l.row] === `new:${old}`) lines[l.row] = `new:${key}`
  }
  const sections = [...mapping.sections]
  sections[section] = key
  return { ...mapping, sections, lines }
}

export interface MappingSummary {
  matched: number
  created: number
  skipped: number
  /** Lignes non vides que l'on n'importe pas. */
  skippedWithAmounts: number
}

export function mappingSummary(parsed: ParsedSheet, mapping: ImportMapping): MappingSummary {
  const s: MappingSummary = { matched: 0, created: 0, skipped: 0, skippedWithAmounts: 0 }
  for (const l of parsed.sections.flatMap((x) => x.lines)) {
    const t = mapping.lines[l.row] ?? 'skip'
    if (t === 'skip') {
      s.skipped++
      if (!l.empty) s.skippedWithAmounts++
    } else if (t.startsWith('cat:')) s.matched++
    else s.created++
  }
  return s
}

// --- Vérification --------------------------------------------------------------------------

/** Montant ajouté à une ligne pour un mois (écart d'un total rangé sur une ligne). */
export interface Adjustment {
  row: number
  month: MonthKey
  amount: number
}

/** Montant importé d'une ligne pour un mois, ajustements compris. */
export function lineAmount(line: ImportLine, month: MonthKey, adjustments: Adjustment[]): number {
  const extra = adjustments.filter((a) => a.row === line.row && a.month === month).reduce((s, a) => s + a.amount, 0)
  return (line.amounts[month] ?? 0) + extra
}

export interface TotalGap {
  section: number
  /** Ligne du total dans le fichier. */
  row: number
  label: string
  month: MonthKey
  expected: number
  imported: number
  /** expected − imported. */
  gap: number
  /** Lignes non importées qui ont un montant ce mois-là : la cause de l'écart. */
  causes: { row: number, label: string }[]
}

export interface TotalsCheck {
  /** Nombre de totaux (ligne × mois) comparés. */
  compared: number
  gaps: TotalGap[]
}

/** Compare chaque total du fichier (ligne « TOTAL … », chaque mois) à la somme importée de sa section. */
export function checkTotals(parsed: ParsedSheet, mapping: ImportMapping, adjustments: Adjustment[]): TotalsCheck {
  const result: TotalsCheck = { compared: 0, gaps: [] }
  for (const s of parsed.sections) {
    if (!s.total) continue
    for (const month of parsed.months) {
      const expected = s.total.amounts[month]
      if (expected === undefined) continue
      result.compared++
      let imported = 0
      const causes: TotalGap['causes'] = []
      for (const l of s.lines) {
        const amount = lineAmount(l, month, adjustments)
        if ((mapping.lines[l.row] ?? 'skip') === 'skip') {
          if (amount !== 0) causes.push({ row: l.row, label: l.label })
        } else {
          imported += amount
        }
      }
      if (imported !== expected) {
        result.gaps.push({ section: s.index, row: s.total.row, label: s.total.label, month, expected, imported, gap: expected - imported, causes })
      }
    }
  }
  return result
}

/**
 * Range l'écart d'un total sur une ligne de sa section : ajoute l'ajustement et, si la ligne
 * n'était pas importée, l'importe comme nouvelle ligne du groupe de la section.
 */
export function assignGap(
  mapping: ImportMapping, adjustments: Adjustment[], gap: TotalGap, row: number,
): { mapping: ImportMapping, adjustments: Adjustment[] } {
  const lines = { ...mapping.lines }
  if ((lines[row] ?? 'skip') === 'skip') lines[row] = `new:${mapping.sections[gap.section]!}`
  return { mapping: { ...mapping, lines }, adjustments: [...adjustments, { row, month: gap.month, amount: gap.gap }] }
}

// --- Plan d'écriture -----------------------------------------------------------------------

interface BudgetLike { id: string, category: string, month: string, amount: number }
interface TransactionLike { id: string, date: string, source: TransactionSource }

export interface ExistingData {
  groups: GroupLike[]
  categories: CategoryLike[]
  budgets: BudgetLike[]
  transactions: TransactionLike[]
}

export interface ImportPlan {
  groups: { id: string, name: string, kind: GroupKind, order: number }[]
  categories: { id: string, group: string, name: string, color: ChartColor, order: number }[]
  budgets: {
    create: { category: string, month: MonthKey, amount: number }[]
    update: { id: string, amount: number }[]
  }
  transactions: {
    /** Opérations d'un import précédent sur les mois du fichier : remplacées. */
    delete: string[]
    create: { category: string, date: string, amount: number, label: string, source: 'import' }[]
  }
  /** Mois avec opération de synthèse (avant le mois en cours). */
  realMonths: MonthKey[]
  /** Mois en cours et à venir : prévu seulement. */
  planMonths: MonthKey[]
}

export const IMPORT_LABEL = 'Reprise du fichier Excel'

/** Identifiant PocketBase : 15 caractères [a-z0-9]. */
export function newRecordId(): string {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789'
  const bytes = new Uint8Array(15)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('')
}

/**
 * Écritures à faire pour importer le fichier. Rejouable : les prévus sont remplacés,
 * les opérations d'un import précédent (source « import ») des mois du fichier sont supprimées.
 */
export function buildImportPlan(
  parsed: ParsedSheet,
  mapping: ImportMapping,
  adjustments: Adjustment[],
  existing: ExistingData,
  currentMonth: MonthKey,
  newId: () => string = newRecordId,
): ImportPlan {
  const plan: ImportPlan = {
    groups: [], categories: [], budgets: { create: [], update: [] }, transactions: { delete: [], create: [] },
    realMonths: parsed.months.filter((m) => m < currentMonth),
    planMonths: parsed.months.filter((m) => m >= currentMonth),
  }

  // Groupes et catégories à créer, dans l'ordre du fichier.
  const groupIds = new Map<GroupKey, string>()
  let groupOrder = Math.max(0, ...existing.groups.map((g) => g.order))
  const allCategories: CategoryLike[] = [...existing.categories]
  const newCategoryIds = new Map<string, string>() // `${groupId}|${nom normalisé}` → id

  const groupIdOf = (key: GroupKey): string => {
    if (key.startsWith('g:')) return key.slice(2)
    let id = groupIds.get(key)
    if (!id) {
      const s = parsed.sections[Number(key.slice(2))]!
      id = newId()
      groupIds.set(key, id)
      plan.groups.push({ id, name: cleanLabel(s.name), kind: mapping.kinds[s.index] ?? s.kind, order: ++groupOrder })
    }
    return id
  }

  const categoryOf = (target: LineTarget, line: ImportLine): string | null => {
    if (target === 'skip') return null
    if (target.startsWith('cat:')) return target.slice(4)
    const groupId = groupIdOf(target.slice(4) as GroupKey)
    const name = cleanLabel(line.label)
    const twin = existing.categories.find((c) => c.group === groupId && !c.archived && normalizeLabel(c.name) === normalizeLabel(name))
    if (twin) return twin.id
    const key = `${groupId}|${normalizeLabel(name)}`
    let id = newCategoryIds.get(key)
    if (!id) {
      id = newId()
      newCategoryIds.set(key, id)
      const order = Math.max(0, ...allCategories.filter((c) => c.group === groupId).map((c) => c.order)) + 1
      const color = suggestColor(allCategories, groupId)
      allCategories.push({ id, group: groupId, name, color, order, archived: false })
      plan.categories.push({ id, group: groupId, name, color, order })
    }
    return id
  }

  // Montants par catégorie et par mois (plusieurs lignes du fichier peuvent aller dans la même catégorie).
  const totals = new Map<string, Map<MonthKey, number>>()
  for (const s of parsed.sections) {
    for (const l of s.lines) {
      const months = parsed.months.filter((m) => lineAmount(l, m, adjustments) !== 0)
      if (!months.length) continue
      const category = categoryOf(mapping.lines[l.row] ?? 'skip', l)
      if (!category) continue
      const byMonth = totals.get(category) ?? new Map<MonthKey, number>()
      for (const m of months) byMonth.set(m, (byMonth.get(m) ?? 0) + lineAmount(l, m, adjustments))
      totals.set(category, byMonth)
    }
  }

  for (const [category, byMonth] of totals) {
    for (const [month, amount] of byMonth) {
      if (amount <= 0) continue
      const current = existing.budgets.find((b) => b.category === category && b.month === month)
      if (!current) plan.budgets.create.push({ category, month, amount })
      else if (current.amount !== amount) plan.budgets.update.push({ id: current.id, amount })
      if (month < currentMonth) {
        plan.transactions.create.push({ category, date: toPbDate(monthBounds(month).to), amount, label: IMPORT_LABEL, source: 'import' })
      }
    }
  }

  const months = new Set(parsed.months)
  plan.transactions.delete = existing.transactions
    .filter((t) => t.source === 'import' && months.has(monthOfDate(t.date)))
    .map((t) => t.id)
  return plan
}

/** Nombre total d'écritures du plan. */
export function planSize(plan: ImportPlan): number {
  return plan.groups.length + plan.categories.length + plan.budgets.create.length + plan.budgets.update.length
    + plan.transactions.delete.length + plan.transactions.create.length
}
