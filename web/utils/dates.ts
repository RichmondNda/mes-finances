/**
 * Mois budgétaires et dates de Mes Finances.
 *
 * - Un mois se note « AAAA-MM » (MonthKey).
 * - Une opération est rattachée à son jour calendaire : la partie « AAAA-MM-JJ » de la date
 *   PocketBase. L'application enregistre chaque jour à midi UTC (toPbDate) pour qu'il reste
 *   le même dans tous les fuseaux.
 * - Le mois budgétaire M commence le jour `startDay` de M et finit la veille du jour `startDay`
 *   de M+1. Avec `startDay` = 1 (réglage par défaut), c'est le mois civil.
 */

export type MonthKey = string
/** Jour calendaire « AAAA-MM-JJ ». */
export type DayKey = string

const MONTH_RE = /^(\d{4})-(0[1-9]|1[0-2])$/

export function isMonthKey(value: string): boolean {
  return MONTH_RE.test(value)
}

function parseMonth(month: MonthKey): { y: number, m: number } {
  const match = MONTH_RE.exec(month)
  if (!match) throw new Error(`Mois invalide : « ${month} » (attendu AAAA-MM)`)
  return { y: Number(match[1]), m: Number(match[2]) }
}

const pad = (n: number) => String(n).padStart(2, '0')

function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate()
}

export function addMonths(month: MonthKey, n: number): MonthKey {
  const { y, m } = parseMonth(month)
  const index = y * 12 + (m - 1) + n
  return `${Math.floor(index / 12)}-${pad((index % 12) + 1)}`
}

/** Jour calendaire d'une date PocketBase (« 2026-11-28 12:00:00.000Z » → « 2026-11-28 »). */
export function dateDay(date: string): DayKey {
  return date.slice(0, 10)
}

/** Date PocketBase d'un jour calendaire, à midi UTC. */
export function toPbDate(day: DayKey): string {
  return `${day} 12:00:00.000Z`
}

/** Mois budgétaire auquel appartient une date. */
export function monthOfDate(date: string, startDay = 1): MonthKey {
  const day = dateDay(date)
  const month = day.slice(0, 7)
  return Number(day.slice(8, 10)) < startDay ? addMonths(month, -1) : month
}

/** Premier et dernier jour (inclus) d'un mois budgétaire. */
export function monthBounds(month: MonthKey, startDay = 1): { from: DayKey, to: DayKey } {
  const { y, m } = parseMonth(month)
  const from = `${month}-${pad(startDay)}`
  if (startDay === 1) return { from, to: `${month}-${pad(daysInMonth(y, m))}` }
  const next = addMonths(month, 1)
  return { from, to: `${next}-${pad(startDay - 1)}` }
}

/** Les 12 mois glissants qui finissent à `endMonth` inclus, du plus ancien au plus récent. */
export function rolling12(endMonth: MonthKey): MonthKey[] {
  return Array.from({ length: 12 }, (_, i) => addMonths(endMonth, i - 11))
}

const MONTH_NAMES = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']
const MONTH_SHORT = ['Janv.', 'Févr.', 'Mars', 'Avr.', 'Mai', 'Juin', 'Juil.', 'Août', 'Sept.', 'Oct.', 'Nov.', 'Déc.']

/** Nom du mois en minuscules : « novembre ». */
export function monthName(month: MonthKey): string {
  return MONTH_NAMES[parseMonth(month).m - 1]!
}

/** Mois en toutes lettres pour un titre : « Novembre 2026 ». */
export function monthLabel(month: MonthKey): string {
  const { y } = parseMonth(month)
  const name = monthName(month)
  return `${name[0]!.toUpperCase()}${name.slice(1)} ${y}`
}

/** Mois abrégé en minuscules (axes de graphique, « vs oct. ») : « oct. », « mai ». */
export function monthNameShort(month: MonthKey): string {
  return MONTH_SHORT[parseMonth(month).m - 1]!.toLowerCase()
}

/** Mois abrégé (mobile, en-têtes de colonnes) : « Nov. 2026 ». */
export function monthLabelShort(month: MonthKey): string {
  const { y, m } = parseMonth(month)
  return `${MONTH_SHORT[m - 1]} ${y}`
}

/** Jour calendaire local d'aujourd'hui (fuseau de l'appareil). */
export function todayKey(now: Date = new Date()): DayKey {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

export interface MonthCell {
  key: MonthKey
  /** Libellé affiché, contenu dans le nom accessible : « Novembre ». */
  short: string
  /** « Novembre 2026 » (nom accessible). */
  label: string
  selected: boolean
  current: boolean
  disabled: boolean
}

/** Les 12 mois d'une année pour le sélecteur de mois ; les mois futurs sont désactivés si la page ne les permet pas. */
export function monthGrid(year: number, o: { selected: MonthKey, current: MonthKey, allowFuture: boolean }): MonthCell[] {
  return MONTH_NAMES.map((name, i) => {
    const key = `${year}-${pad(i + 1)}`
    const short = `${name[0]!.toUpperCase()}${name.slice(1)}`
    return { key, short, label: monthLabel(key), selected: key === o.selected, current: key === o.current, disabled: !o.allowFuture && key > o.current }
  })
}
