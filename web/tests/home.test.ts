import { describe, expect, it } from 'vitest'
import { monthSummary } from '../utils/budget'
import { lineChart, niceStep, xAt, yScale } from '../utils/chart'
import {
  balanceAria, balanceCaption, balanceHeadline, balanceSeries, balanceSubtitle, changeCaption, countsByKind,
  homeAlerts, homeBudget, homeFormula, operationsCount, recentOperations, remaining, remainingCaption,
  savingCaption, savingsSummary, syncedLabel,
} from '../utils/home'
import { budgetSheet } from '../utils/sheet'
import * as h from './fixtures/historique'

const N = '\u00A0'
const M = '−'
const NOV = '2026-11'
const OCT = '2026-10'
const nov = monthSummary(h.data, NOV)
const oct = monthSummary(h.data, OCT)
const budget = homeBudget(budgetSheet(h.data, NOV))

describe('jeu d’essai avec historique', () => {
  it('reprend les totaux des maquettes pour octobre et novembre', () => {
    expect(oct).toMatchObject(h.expected['2026-10'])
    expect(nov.balance).toBe(27693)
  })
  it('donne les soldes de la courbe de Main.dc.html', () => {
    expect(balanceSeries(h.data, NOV).map((s) => s.balance)).toEqual(h.expected.balances)
  })
})

describe('cellules nommées', () => {
  it('solde : écart avec le mois précédent', () => {
    expect(balanceCaption(nov, oct)).toEqual({ strong: `+117,98${N}€`, text: 'par rapport à octobre', tone: 'up' })
    expect(balanceCaption(nov, oct, true).text).toBe('vs octobre')
    expect(balanceCaption(oct, nov).tone).toBe('down')
    expect(balanceCaption(nov, nov).text).toBe('Identique à novembre')
  })
  it('revenus identiques, dépenses en baisse (favorable)', () => {
    expect(changeCaption('income', nov, oct)).toEqual({ strong: '', text: 'Identiques à octobre', tone: '' })
    expect(changeCaption('expenses', nov, oct)).toEqual({ strong: `${M}16,2${N}%`, text: 'vs oct.', tone: 'up' })
    expect(changeCaption('expenses', oct, nov).tone).toBe('down')
  })
  it('sans données le mois précédent, le dit', () => {
    const empty = monthSummary(h.data, '2025-10')
    expect(changeCaption('income', monthSummary(h.data, '2025-11'), empty).text).toBe('Aucune opération en octobre')
    expect(balanceCaption(nov, empty).strong).toBe('')
  })
  it('épargne : part des revenus et objectif', () => {
    expect(savingCaption(nov, 30).text).toBe(`33,8${N}% des revenus · objectif 30${N}%`)
    expect(savingCaption(monthSummary(h.data, '2025-10'), 30).text).toBe(`Objectif 30${N}% des revenus`)
  })
  it('reste à dépenser sur les variables', () => {
    expect(remaining(budget.variableTotal)).toEqual({ amount: 10310, plan: 50000, real: 39690 })
    expect(remainingCaption(budget.variableTotal).text).toBe(`sur 500,00${N}€ de variables`)
    expect(remainingCaption(undefined).text).toBe('Aucun prévu pour les variables')
  })
})

describe('dépenses variables et alertes', () => {
  it('numérote les lignes de 1 à n et garde les totaux', () => {
    expect(budget.variables.map((r) => [r.local, r.name])).toEqual([
      [1, 'Alimentation'], [2, 'Restaurants et sorties'], [3, 'Shopping'], [4, 'Santé'],
    ])
    expect(budget.fixedTotal).toMatchObject({ plan: 99137, real: 98917 })
  })
  it('signale les variables à 90 % ou plus dans l’ordre du budget', () => {
    expect(homeAlerts(budget).map((a) => [a.state, a.text])).toEqual([
      ['warn', `Restaurants et sorties à 92${N}%`],
      ['over', `Shopping dépassé de 16,50${N}€`],
    ])
  })
  it('signale une dépense sans prévu', () => {
    const data = { ...h.data, budgets: h.data.budgets.filter((b) => !(b.month === NOV && b.category === h.cat('Shopping'))) }
    const alerts = homeAlerts(homeBudget(budgetSheet(data, NOV)))
    expect(alerts.find((a) => a.categoryId === h.cat('Shopping'))?.text).toBe(`Shopping : 136,50${N}€ sans prévu`)
  })
})

describe('dernières opérations', () => {
  it('les cinq plus récentes du mois, signées selon le sens', () => {
    const { items, count } = recentOperations(h.data, NOV)
    expect(count).toBe(35)
    expect(items.map((o) => [o.day.slice(8), o.label, o.amount])).toEqual([
      ['28', 'Courses Leclerc', -5430],
      ['27', 'Salaire novembre', 226300],
      ['26', 'Dîner Le Lieu Unique', -3800],
      ['25', 'Navigo', -8640],
      ['22', 'Netflix', -1349],
    ])
  })
  it('compte les opérations du mois par groupe', () => {
    expect(countsByKind(h.data, NOV)).toEqual({ income: 2, fixed: 9, variable: 21, saving: 3 })
  })
  it('écrit le nombre et la synchronisation', () => {
    expect(operationsCount(0)).toBe('Aucune opération ce mois-ci')
    expect(operationsCount(1)).toBe('1 opération ce mois-ci')
    expect(operationsCount(47)).toBe('47 opérations ce mois-ci')
    const t = Date.parse('2026-11-29T10:00:00')
    expect(syncedLabel(null, t)).toBe('Synchronisation…')
    expect(syncedLabel(t - 20_000, t)).toBe('Synchronisé à l’instant')
    expect(syncedLabel(t - 125_000, t)).toBe('Synchronisé il y a 2 min')
    expect(syncedLabel(t - 3 * 3_600_000, t)).toBe('Synchronisé il y a 3 h')
  })
})

describe('courbe du solde', () => {
  const series = balanceSeries(h.data, NOV)
  it('énonce le constat de la maquette', () => {
    expect(balanceHeadline(series, 10000)).toBe(`Le solde remonte depuis septembre, après six mois sous 100${N}€`)
    expect(balanceSubtitle(series)).toBe('Solde disponible en fin de mois, décembre 2025 à novembre 2026')
    expect(balanceAria(series, 10000)).toBe(`Solde mensuel sur douze mois : sous 100${N}€ six mois sur douze, 276,93${N}€ en novembre`)
  })
  it('autres constats', () => {
    const s = (values: number[]) => values.map((balance, i) => ({ ...nov, month: `2026-0${i + 1}`, balance }))
    expect(balanceHeadline(s([50000, 40000, 30000]), 10000)).toBe('Le solde baisse depuis février')
    expect(balanceHeadline(s([50000, 40000, 5000]), 10000)).toBe(`Le solde baisse depuis février et passe sous 100${N}€`)
    expect(balanceHeadline(s([50000, 20000, 30000]), 10000)).toBe(`Le solde est resté au-dessus de 100${N}€ pendant trois mois`)
    expect(balanceHeadline(s([5000, 20000, 3000, 30000]), 10000)).toBe(`Le solde est passé sous 100${N}€ deux mois sur quatre`)
    expect(balanceHeadline(s([100000, 200000, 300000]), 10000)).toBe('Le solde progresse depuis février')
    expect(balanceHeadline(s([2000]), 10000)).toBe(`Premier mois suivi : solde de 20,00${N}€ en janvier`)
  })
  it('commence au premier mois suivi', () => {
    const recent = balanceSeries(h.data, '2025-12')
    expect(recent.map((s) => s.month)).toEqual(['2025-11', '2025-12'])
    expect(balanceSeries({ groups: [], categories: [], transactions: [] }, NOV).map((s) => s.month)).toEqual([NOV])
  })
  it('trace la courbe de Main.dc.html', () => {
    const c = lineChart(series.map((s) => s.balance), 10000)
    expect(c.ticks.map((t) => [t.value, t.y])).toEqual([[0, 192], [10000, 148], [20000, 104], [30000, 60], [40000, 16]])
    expect(c.thresholdY).toBe(148)
    expect(c.line.startsWith('M44.0 125.9 L96.7 162.6')).toBe(true)
    expect(c.line.endsWith('L624.0 70.2')).toBe(true)
    expect(c.area.endsWith('L624.0 192 L44.0 192 Z')).toBe(true)
    expect(c.points.filter((p) => p.low)).toHaveLength(6)
    expect(c.lowDots.split('M')).toHaveLength(7)
  })
})

describe('échelle du graphique', () => {
  it('choisit des pas ronds', () => {
    expect(niceStep(35771)).toBe(10000)
    expect(niceStep(10000)).toBe(2500)
    expect(niceStep(1_678_350)).toBe(500000)
    expect(niceStep(0)).toBe(100)
  })
  it('inclut les négatifs et le seuil', () => {
    const s = yScale([-12000, 5000], [10000])
    expect([s.min, s.max]).toEqual([-20000, 10000])
    expect(s.y(-20000)).toBe(192)
    expect(s.y(10000)).toBe(16)
  })
  it('place un point seul à droite', () => {
    expect(xAt(0, 1)).toBe(624)
    expect(xAt(11, 12)).toBe(624)
    expect(lineChart([0], 0).thresholdY).toBeNull()
  })
})

describe('patrimoine épargné', () => {
  it('reprend Main.dc.html : versé, valeur et plus-value par support', () => {
    const p = savingsSummary(h.data, NOV)
    expect(p.rows.map((r) => [r.name, r.paid, r.value, r.gain])).toEqual([
      ['Livret A', 940000, 951680, 11680],
      ['PEA', 465000, 503860, 38860],
      ['Compte-titres', 230000, 222810, -7190],
    ])
    expect({ paid: p.paid, value: p.value, gain: p.gain }).toEqual(h.expected.savings)
  })
  it('suit le mois affiché (octobre : relevés de fin octobre)', () => {
    const p = savingsSummary(h.data, OCT)
    expect(p.paid).toBe(1635000 - 85000)
    expect(p.gain).toBe(h.expected.savingsByMonth.gains[10])
    expect(p.rows.find((r) => r.name === 'PEA')!.valuedOn).toBe('2026-10-31')
  })
})

describe('barre de formule', () => {
  const f = {
    summary: nov, budget, counts: countsByKind(h.data, NOV),
    groupNames: { income: 'Revenus', fixed: 'Dépenses fixes', variable: 'Dépenses variables', saving: 'Épargne et investissements' },
  }
  const text = (parts: ReturnType<typeof homeFormula>['parts']) => parts.map((p) => (typeof p === 'string' ? p : p.term)).join('')
  it('solde : la formule de la maquette', () => {
    const r = homeFormula('balance', f)
    expect(r.name).toBe('Solde')
    expect(text(r.parts)).toBe(`= Revenus 2${N}513,00 − Dépenses 1${N}386,07 − Épargne 850,00`)
  })
  it('les autres cellules', () => {
    expect(text(homeFormula('income', f).parts)).toBe(`= Revenus SOMME(Revenus, novembre) · 2 opérations = 2${N}513,00${N}€`)
    expect(text(homeFormula('expenses', f).parts)).toBe(`= Dépenses fixes 989,17 + Dépenses variables 396,90 = 1${N}386,07${N}€`)
    expect(text(homeFormula('saving', f).parts)).toBe(`= Épargne SOMME(Épargne et investissements, novembre) · 3 opérations = 850,00${N}€ · 850,00 / 2${N}513,00 = 33,8${N}% des revenus`)
    expect(text(homeFormula('remaining', f).parts)).toBe(`= Prévu variables 500,00 − Réel variables 396,90 = 103,10${N}€`)
  })
})
