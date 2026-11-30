import { describe, expect, it } from 'vitest'
import { barChart } from '../utils/chart'
import {
  cellText, expensesAria, expensesHeadline, expensesSubtitle, historyFormula, historySummary, historyTable,
  legendTexts, monthHeaders, yearFacts,
} from '../utils/history'
import * as h from './fixtures/historique'

const N = ' '
const M = '−'
const t = historyTable(h.data, '2026-11', 10000)
const row = (k: string) => t.rows.find((r) => r.key === k)!
const text = (f: { parts: (string | { term: string })[] }) => f.parts.map((p) => (typeof p === 'string' ? p : p.term)).join('')

describe('grille des 12 mois', () => {
  it('en-têtes de la maquette', () => {
    expect(monthHeaders(t.months)).toEqual(['Déc. 25', 'Janv.', 'Févr.', 'Mars', 'Avr.', 'Mai', 'Juin', 'Juil.', 'Août', 'Sept.', 'Oct.', 'Nov. 26'])
  })
  it('totaux et moyennes de Historique.dc.html', () => {
    expect(row('income').total).toBe(3022906)
    expect(row('expenses').total).toBe(1810462)
    expect(row('expenses').average).toBe(150872)
    expect(row('saving').total).toBe(1051000)
    expect(row('balance').total).toBe(161444)
    expect(cellText('rate', row('rate').total, false)).toBe(`34,8${N}%`)
    expect(historySummary(t)).toBe(`30${N}229,06${N}€ de revenus, 10${N}510,00${N}€ épargnés : 34,8${N}% des revenus mis de côté sur l’année.`)
  })
  it('mises en forme conditionnelles', () => {
    const states = (k: string) => row(k).cells.map((c) => c.state)
    expect(states('balance')).toEqual(['', 'warn', 'warn', 'warn', 'warn', 'good', 'good', '', 'warn', 'warn', '', ''])
    expect(states('expenses').map((s, i) => (s ? t.months[i] : '')).filter(Boolean)).toEqual(['2026-03', '2026-05'])
    expect(legendTexts(t, 10000)).toEqual({ low: `sous 100${N}€`, good: `300${N}€ et plus`, high: `plus de 1${N}735${N}€` })
  })
  it('format des négatifs : signe moins ou parenthèses ; les dépenses sont négatives', () => {
    const dec = row('expenses').cells[0]!.value
    expect(cellText('expenses', dec, false)).toBe(`${M}1${N}473,82${N}€`)
    expect(cellText('expenses', dec, true)).toBe(`(1${N}473,82${N}€)`)
    expect(cellText('income', row('income').cells[0]!.value, true)).toBe(`2${N}474,00${N}€`)
    expect(cellText('rate', row('rate').cells[0]!.value, false)).toBe(`34,4${N}%`)
  })
  it('un mois non suivi reste vide et ne compte pas dans la moyenne', () => {
    const short = historyTable(h.data, '2025-12', 10000)
    expect(short.rows[0]!.cells.slice(0, 10).every((c) => c.value === null)).toBe(true)
    expect(short.tracked.map((s) => s.month)).toEqual(['2025-11', '2025-12'])
    expect(short.rows[0]!.average).toBe(Math.round((584000 + 247400) / 2))
    expect(cellText('income', null, false)).toBe('')
  })
})

describe('ce que montre l’année', () => {
  it('reprend la maquette', () => {
    expect(yearFacts(t, 10000, 30).map((f) => [f.label, f.text, f.state])).toEqual([
      ['Meilleur mois', `juin · 357,71${N}€`, 'good'],
      ['Mois le plus serré', `févr. · 9,67${N}€`, 'warn'],
      // Écart au revenu médian de l'année (maquette : +474,13 €, base non précisée).
      ['Revenu exceptionnel', `avr. · +465,67${N}€`, ''],
      ['Épargne la plus forte', `avr. · 1${N}310,00${N}€`, ''],
      ['Épargne la plus faible', `mai · 185,00${N}€`, 'warn'],
      ['Solde cumulé', `1${N}614,44${N}€`, ''],
    ])
  })
})

describe('graphique des dépenses', () => {
  it('constat, sous-titre et description', () => {
    expect(expensesHeadline(t)).toBe('Mars et mai ont été les mois les plus dépensiers')
    expect(expensesSubtitle(t)).toBe(`Dépenses mensuelles, hors épargne ; trait : moyenne de 1${N}508,72${N}€`)
    expect(expensesAria(t)).toBe(`Dépenses mensuelles de décembre 2025 à novembre 2026, maximum en mai à 1${N}912${N}€`)
  })
  it('barres de la maquette', () => {
    const c = barChart(row('expenses').cells.map((x) => x.value ?? 0), row('expenses').average, t.highExpenses)
    expect(c.ticks.map((x) => x.value)).toEqual([0, 50000, 100000, 150000, 200000])
    expect(c.bars.map((b) => b.cx).slice(0, 2)).toEqual([68.2, 116.5])
    expect(c.bars[0]!.width).toBe(30)
    expect(c.bars.filter((b) => b.high)).toHaveLength(2)
    expect(c.normal.startsWith('M53.2 ')).toBe(true)
  })
})

describe('barre de formule', () => {
  it('cellules, total et moyenne', () => {
    expect(historyFormula(t, row('balance'), 0).name).toBe('C6')
    expect(text(historyFormula(t, row('balance'), 0))).toBe(`= C2 − C3 − C4 = 150,18${N}€`)
    expect(text(historyFormula(t, row('income'), 'total'))).toBe(`= SOMME(C2:N2) = 30${N}229,06${N}€`)
    expect(historyFormula(t, row('income'), 'average').name).toBe('P2')
    expect(text(historyFormula(t, row('rate'), 11))).toBe(`= Épargne 850,00 / Revenus 2${N}513,00 = 33,8${N}%`)
    expect(text(historyFormula(t, row('expenses'), 11))).toBe(`= Dépenses fixes 989,17 + Dépenses variables 396,90 = 1${N}386,07${N}€ en novembre 2026`)
  })
})

describe('export .xlsx', () => {
  it('écrit les montants en euros, avec le format des négatifs choisi', async () => {
    const { historySheet, EUR, EUR_ACCOUNTING, PCT, exportFileName } = await import('../utils/export')
    const s = historySheet(t, false)
    expect(s.rows[0]!.map((c) => c.v)).toEqual(['Ligne', 'Déc. 25', 'Janv.', 'Févr.', 'Mars', 'Avr.', 'Mai', 'Juin', 'Juil.', 'Août', 'Sept.', 'Oct.', 'Nov. 26', 'Total', 'Moyenne'])
    expect(s.rows[2]![1]).toEqual({ v: -1473.82, z: EUR })
    expect(s.rows[5]![13]).toEqual({ v: 1614.44, z: EUR })
    expect(s.rows[4]![1]!.z).toBe(PCT)
    expect(historySheet(t, true).rows[2]![1]!.z).toBe(EUR_ACCOUNTING)
    expect(exportFileName('historique', '2025-12', '2026-11')).toBe('historique-2025-12-a-2026-11.xlsx')
  })
  it('écrit réellement un classeur lisible (SheetJS)', async () => {
    const XLSX = await import('xlsx')
    const { historySheet } = await import('../utils/export')
    const s = historySheet(t, true)
    const ws = XLSX.utils.aoa_to_sheet(s.rows.map((r) => r.map((c) => c.v)))
    const book = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(book, ws, s.name)
    const back = XLSX.read(XLSX.write(book, { type: 'array', bookType: 'xlsx' }))
    const rows = XLSX.utils.sheet_to_json<unknown[]>(back.Sheets.Historique!, { header: 1 })
    expect(rows[1]![0]).toBe('Revenus')
    expect(rows[1]![13]).toBeCloseTo(30229.06)
  })
})

describe('période du sélecteur', () => {
  it('douze mois qui finissent au mois choisi', async () => {
    const { periodLabel } = await import('../utils/history')
    expect(periodLabel('2026-11')).toBe('Déc. 2025 – nov. 2026')
    expect(periodLabel('2026-11', true)).toBe('Déc. 25 – nov. 26')
    expect(periodLabel('2026-12')).toBe('Janv. 2026 – déc. 2026')
  })
})
