/**
 * Export .xlsx : construction des feuilles (fonctions pures, testées). L'écriture du fichier se fait
 * dans composables/useXlsx.ts avec SheetJS, chargé seulement au moment de l'export.
 * Les montants sont écrits en euros (nombres), avec un format de cellule : le fichier reste calculable.
 */
import type { MonthKey } from './dates'
import { monthHeaders, type HistoryTable } from './history'
import type { SavingsSummary } from './savings'

export interface XCell {
  /** Valeur : nombre (euros ou rapport), texte, ou vide. */
  v: number | string | null
  /** Format de nombre Excel. */
  z?: string
  bold?: boolean
}

export interface XSheet {
  name: string
  rows: XCell[][]
  /** Largeur des colonnes, en caractères. */
  widths: number[]
}

/** Formats Excel : « 1 234,56 € », négatifs « −1 234,56 € » ou « (1 234,56 €) ». */
export const EUR = '#,##0.00\\ "€";\\-#,##0.00\\ "€"'
export const EUR_ACCOUNTING = '#,##0.00\\ "€";\\(#,##0.00\\ "€"\\)'
export const PCT = '0.0%'

const euros = (cents: number | null) => (cents === null ? null : cents / 100)

/** Grille de l'Historique, telle qu'affichée (dépenses en négatif, format des négatifs choisi). */
export function historySheet(t: HistoryTable, accounting: boolean): XSheet {
  const fmt = accounting ? EUR_ACCOUNTING : EUR
  const header: XCell[] = [{ v: 'Ligne', bold: true }, ...monthHeaders(t.months).map((m) => ({ v: m, bold: true })), { v: 'Total', bold: true }, { v: 'Moyenne', bold: true }]
  const rows = t.rows.map((r): XCell[] => {
    const sign = r.key === 'expenses' ? -1 : 1
    const cell = (value: number | null): XCell => {
      if (value === null) return { v: null }
      if (r.key === 'rate') return { v: value, z: PCT }
      return { v: euros(sign * value), z: fmt }
    }
    return [{ v: r.name, bold: r.key === 'balance' }, ...r.cells.map((c) => cell(c.value)), cell(r.total), cell(r.average)]
  })
  return { name: 'Historique', rows: [header, ...rows], widths: [28, ...t.months.map(() => 12), 14, 14] }
}

/** Grille de l'Épargne : un support par ligne, puis le total. */
export function savingsSheet(s: SavingsSummary, updated: (r: SavingsSummary['rows'][number]) => string): XSheet {
  const header: XCell[] = ['Support', 'Versé', 'Valeur', 'Plus-value', 'Performance', 'Mise à jour', 'Objectif'].map((v) => ({ v, bold: true }))
  const rows = s.rows.map((r): XCell[] => [
    { v: r.name },
    { v: euros(r.paid), z: EUR },
    { v: euros(r.value), z: EUR },
    { v: euros(r.gain), z: EUR },
    { v: r.perf, z: PCT },
    { v: updated(r) },
    r.goal > 0 ? { v: euros(r.goal), z: EUR } : { v: null },
  ])
  const total: XCell[] = [
    { v: 'Total', bold: true },
    { v: euros(s.paid), z: EUR, bold: true },
    { v: euros(s.value), z: EUR, bold: true },
    { v: euros(s.gain), z: EUR, bold: true },
    { v: s.perf, z: PCT, bold: true },
    { v: null },
    { v: null },
  ]
  return { name: 'Épargne', rows: [header, ...rows, total], widths: [24, 14, 14, 14, 12, 14, 14] }
}

/** Nom de fichier : « historique-2025-12-a-2026-11.xlsx », « epargne-2026-11.xlsx ». */
export function exportFileName(kind: 'historique' | 'epargne', first: MonthKey, last: MonthKey): string {
  return kind === 'historique' ? `historique-${first}-a-${last}.xlsx` : `epargne-${last}.xlsx`
}

