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
