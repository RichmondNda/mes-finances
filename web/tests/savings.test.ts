import { describe, expect, it } from 'vitest'
import { lineChart } from '../utils/chart'
import { formatPct } from '../utils/money'
import {
  goalsText, lastUpdateText, patrimonyCaption, patrimonyFormula, planCaption, savingsAria, savingsAt, savingsHeadline,
  savingsKpis, savingsSeries, savingsSubtitle, savingsSummary, shortPeriod, snapshotOfDay, supportFormula, updatedLabel,
} from '../utils/savings'
import * as h from './fixtures/historique'

const N = ' '
const M = '−'
const NOV = '2026-11'
const nov = savingsSummary(h.data, NOV)
const row = (name: string) => nov.rows.find((r) => r.name === name)!
const text = (f: { parts: (string | { term: string })[] }) => f.parts.map((p) => (typeof p === 'string' ? p : p.term)).join('')

describe('valeur d’un support : dernier relevé + versements postérieurs', () => {
  it('reprend Epargne.dc.html', () => {
    expect(nov.rows.map((r) => [r.n, r.name, r.paid, r.value, r.gain])).toEqual([
      [1, 'Livret A', 940000, 951680, 11680],
      [2, 'PEA', 465000, 503860, 38860],
      [3, 'Compte-titres', 230000, 222810, -7190],
    ])
    expect({ paid: nov.paid, value: nov.value, gain: nov.gain }).toEqual(h.expected.savings)
    expect(nov.rows.map((r) => formatPct(r.perf, { signed: true }))).toEqual([`+1,2${N}%`, `+8,4${N}%`, `${M}3,1${N}%`])
    expect(formatPct(nov.perf, { signed: true })).toBe(`+2,7${N}%`)
  })
  it('Livret A : intérêts au 31/12/2025, puis les versements de 2026 s’ajoutent', () => {
    expect(row('Livret A')).toMatchObject({ valuedOn: '2025-12-31', snapshotValue: 409180, paidSince: 542500 })
  })
  it('un versement du jour du relevé est compris dans le relevé ; un versement après s’ajoute', () => {
    const data = {
      groups: [{ id: 'g', kind: 'saving' as const }],
      categories: [{ id: 'c', group: 'g', name: 'PEA', color: 'chart-2' as const, order: 1, archived: false }],
      transactions: [
        { category: 'c', date: '2026-01-10 12:00:00.000Z', amount: 10000 },
        { category: 'c', date: '2026-01-20 12:00:00.000Z', amount: 5000 },
        { category: 'c', date: '2026-01-25 12:00:00.000Z', amount: 2000 },
      ],
      snapshots: [{ category: 'c', date: '2026-01-20 12:00:00.000Z', value: 16000 }],
    }
    expect(savingsAt(data, '2026-01-19').rows[0]).toMatchObject({ value: 10000, gain: 0, valuedOn: null })
    expect(savingsAt(data, '2026-01-20').rows[0]).toMatchObject({ value: 16000, gain: 1000 })
    expect(savingsAt(data, '2026-01-31').rows[0]).toMatchObject({ value: 18000, gain: 1000, paidSince: 2000 })
  })
  it('objectifs : part de la valeur', () => {
    expect(nov.rows.map((r) => r.goalPct)).toEqual([83, 50, null])
    expect(goalsText(nov)).toBe(`Objectifs : Livret A 11${N}500${N}€ · PEA 10${N}000${N}€`)
    expect(goalsText({ ...nov, rows: nov.rows.map((r) => ({ ...r, goal: 0 })) })).toBe('Aucun objectif. Ajoutez-en un dans « Mettre à jour une valeur ».')
  })
  it('dates de mise à jour', () => {
    expect(updatedLabel(row('Livret A').valuedOn, NOV)).toBe('31/12/2025')
    expect(updatedLabel(row('PEA').valuedOn, NOV)).toBe('28/11')
    expect(updatedLabel(null, NOV)).toBe('Aucun relevé')
    expect(lastUpdateText(nov)).toBe('Valeurs saisies à la main ; dernière mise à jour le 28/11 : PEA et Compte-titres.')
  })
  it('retrouve le relevé du jour pour le mettre à jour', () => {
    expect(snapshotOfDay(h.data.snapshots, h.cat('PEA'), '2026-11-28')?.value).toBe(503860)
    expect(snapshotOfDay(h.data.snapshots, h.cat('PEA'), '2026-11-29')).toBeUndefined()
  })
})

describe('cellules nommées', () => {
  const k = savingsKpis(h.data, NOV)
  it('versé sur 12 mois, en novembre, moyenne mensuelle', () => {
    expect(k).toMatchObject({ paid12: 1051000, income12: 3022906, months: 12, average: 87583, paidMonth: 85000, planMonth: 85000, firstMonth: '2025-12' })
    expect(formatPct(k.paid12 / k.income12)).toBe(`34,8${N}%`)
    expect(shortPeriod(k.firstMonth, NOV)).toBe('déc. 2025 à nov. 2026')
  })
  it('comparaison au prévu', () => {
    expect(planCaption(85000, 85000)).toBe('Comme prévu au budget')
    expect(planCaption(90000, 85000)).toBe(`50,00${N}€ de plus que prévu`)
    expect(planCaption(80000, 85000)).toBe(`50,00${N}€ de moins que prévu`)
    expect(planCaption(0, 0)).toBe('Aucun versement prévu')
  })
  it('patrimoine : plus-value sur le versé', () => {
    expect(patrimonyCaption(nov)).toEqual({ strong: `+433,50${N}€`, text: `de plus-value sur 16${N}350,00${N}€ versés (+2,7${N}%)`, tone: 'up' })
    expect(patrimonyCaption({ rows: [], paid: 0, value: 0, gain: 0, perf: null }).text).toBe('Aucun versement pour l’instant')
  })
})

describe('courbe de la valeur et du versé', () => {
  const series = savingsSeries(h.data, NOV)
  it('reprend les plus-values de la maquette, mois par mois', () => {
    expect(series).toHaveLength(12)
    expect(series[0]).toEqual({ month: '2025-12', paid: 669000, value: 673000 })
    expect(series.map((p) => p.value - p.paid)).toEqual(h.expected.savingsByMonth.gains)
    expect(series.at(-1)).toEqual({ month: NOV, paid: 1635000, value: 1678350 })
  })
  it('énonce le constat', () => {
    expect(savingsHeadline(series)).toBe('Le patrimoine a été multiplié par 2,5 en un an, surtout grâce aux versements')
    expect(savingsSubtitle(series)).toBe('Valeur et versé cumulé en fin de mois, décembre 2025 à novembre 2026')
    expect(savingsAria(series)).toBe(`Patrimoine de décembre 2025 à novembre 2026 : de 6${N}730${N}€ à 16${N}784${N}€, versé cumulé de 6${N}690${N}€ à 16${N}350${N}€`)
  })
  it('autres constats', () => {
    const s = (pairs: [number, number][]) => pairs.map(([paid, value], i) => ({ month: `2026-0${i + 1}`, paid, value }))
    expect(savingsHeadline(s([[1000, 1000], [1050, 1200]]))).toBe(`Le patrimoine a progressé de 20,0${N}% en 2 mois, surtout grâce aux plus-values`)
    expect(savingsHeadline(s([[1000, 1000], [1000, 900]]))).toBe(`Le patrimoine a baissé de 10,0${N}% en 2 mois`)
    expect(savingsHeadline(s([[1000, 1000]]))).toBe(`Patrimoine de 10,00${N}€ fin janvier`)
  })
  it('échelle sans zéro forcé et versé en pointillés', () => {
    const c = lineChart(series.map((p) => p.value), null, { compare: series.map((p) => p.paid), includeZero: false })
    expect(c.ticks[0]!.value).toBeGreaterThan(0)
    expect(c.ticks[0]!.value).toBeLessThanOrEqual(669000)
    expect(c.compareLine.startsWith('M44.0 ')).toBe(true)
    expect(c.compareLine.split('L')).toHaveLength(12)
  })
})

describe('barre de formule', () => {
  it('patrimoine et cellules des supports', () => {
    expect(text(patrimonyFormula(nov))).toBe(`= Livret A 9${N}516,80 + PEA 5${N}038,60 + Compte-titres 2${N}228,10`)
    const pea = supportFormula(row('PEA'), 'value', NOV)
    expect(pea.name).toBe('D3')
    expect(text(pea)).toBe(`= PEA relevé du 28/11/2026 5${N}038,60 + versements depuis 0,00 = 5${N}038,60${N}€`)
    expect(text(supportFormula(row('Livret A'), 'value', NOV))).toBe(`= Livret A relevé du 31/12/2025 4${N}091,80 + versements depuis 5${N}425,00 = 9${N}516,80${N}€`)
    const paid = supportFormula(row('PEA'), 'paid', NOV)
    expect(paid.name).toBe('C3')
    expect(text(paid)).toBe(`= PEA SOMME(versements jusqu’au 30/11/2026) · 13 versements = 4${N}650,00${N}€`)
  })
})
