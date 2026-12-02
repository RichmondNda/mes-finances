import { describe, expect, it } from 'vitest'
import { balanceEffect, gap, monthSummary, realByCategory, signedAmount, unplannedSummary } from '../utils/budget'
import { recentOperations, unplannedText } from '../utils/home'
import { savingsSummary } from '../utils/savings'
import { categoriesForSens, kindAccepts, previewText, sensOfTransaction } from '../utils/transactions'
import * as h from './fixtures/historique'
import { cat } from './fixtures/novembre-2026'

const NOV = '2026-11'
const LIVRET = cat('Livret A')
const at = (day: string) => `${day} 12:00:00.000Z`
const base = monthSummary(h.data, NOV)
const baseReal = realByCategory(h.data.transactions, NOV)
const baseSavings = savingsSummary(h.data, NOV)
const withTx = (...extra: typeof h.data.transactions) => ({ ...h.data, transactions: [...h.data.transactions, ...extra] })
const withdrawal = (amount: number, day = '2026-11-29', unplanned = false) =>
  ({ id: `w${amount}`, category: LIVRET, date: at(day), amount, label: 'Retrait urgence', created: '', withdrawal: true, unplanned })

describe('signedAmount : un retrait d’épargne compte en moins', () => {
  it('versement positif, retrait négatif, champ absent = versement', () => {
    expect(signedAmount({ amount: 30000 })).toBe(30000)
    expect(signedAmount({ amount: 30000, withdrawal: false })).toBe(30000)
    expect(signedAmount({ amount: 30000, withdrawal: true })).toBe(-30000)
  })

  it('effet sur le solde disponible : revenu et retrait entrent, le reste sort', () => {
    expect(balanceEffect('income', { amount: 100 })).toBe(100)
    expect(balanceEffect('variable', { amount: 100 })).toBe(-100)
    expect(balanceEffect('saving', { amount: 100 })).toBe(-100)
    expect(balanceEffect('saving', { amount: 100, withdrawal: true })).toBe(100)
  })
})

describe('retrait sur le Livret A en novembre 2026', () => {
  const data = withTx(withdrawal(30000))
  const s = monthSummary(data, NOV)

  it('réduit le réel de la catégorie, qui peut devenir négatif', () => {
    expect(realByCategory(data.transactions, NOV)[LIVRET]).toBe((baseReal[LIVRET] ?? 0) - 30000)
    const big = withTx(withdrawal(5_000_000))
    expect(realByCategory(big.transactions, NOV)[LIVRET]).toBe((baseReal[LIVRET] ?? 0) - 5_000_000)
  })

  it('compte contre le prévu : l’écart se creuse du montant retiré (500 prévus, 500 versés, 300 retirés → −300)', () => {
    expect(gap('saving', 50000, 50000 - 30000)).toBe(-30000)
    expect(gap('saving', 50000, 50000 + 10000)).toBe(10000) // épargner plus que prévu est favorable
  })

  it('épargne nette du mois et solde : le retrait remonte le solde', () => {
    expect(s.saving).toBe(base.saving - 30000)
    expect(s.balance).toBe(base.balance + 30000)
    expect(s.income).toBe(base.income)
    expect(s.expenses).toBe(base.expenses)
    expect(s.savingRate).toBeCloseTo((base.saving - 30000) / base.income)
  })

  it('valeur du support : dernier relevé + versements − retraits postérieurs', () => {
    const r = savingsSummary(data, NOV).rows.find((x) => x.name === 'Livret A')!
    const r0 = baseSavings.rows.find((x) => x.name === 'Livret A')!
    expect(r.value).toBe(r0.value - 30000)
    expect(r.paid).toBe(r0.paid - 30000)
  })

  it('opérations récentes : le retrait s’affiche en entrée', () => {
    const { items } = recentOperations(data, NOV)
    expect(items[0]).toMatchObject({ label: 'Retrait urgence', amount: 30000 })
  })
})

describe('previewText pour un retrait', () => {
  it('le réel baisse : avant → après sur le prévu', () => {
    expect(previewText({ kind: 'saving', plan: 50000, real: 50000, amount: -30000 })).toBe('500,00\u00A0€ → 200,00\u00A0€ sur 500,00\u00A0€ (40\u00A0%)')
  })
})

describe('unplannedSummary : imprévus du mois', () => {
  const kinds = { [cat('Shopping')]: 'variable', [LIVRET]: 'saving', [cat('Salaire net')]: 'income', [cat('Loyer')]: 'fixed' } as const
  const t = (category: string, amount: number, extra: object = {}) =>
    ({ category, date: at('2026-11-10'), amount, unplanned: true, ...extra })

  it('compte les opérations marquées et totalise les sorties (dépenses et versements)', () => {
    const s = unplannedSummary([
      t(cat('Shopping'), 12000),
      t(LIVRET, 5000),
      t(cat('Loyer'), 1000, { unplanned: false }),
      t(cat('Shopping'), 700, { date: at('2026-10-10') }),
    ], kinds, NOV)
    expect(s).toEqual({ count: 2, total: 17000 })
  })

  it('un retrait ou un revenu imprévu est compté mais n’entre pas dans le total des sorties', () => {
    const s = unplannedSummary([t(LIVRET, 30000, { withdrawal: true }), t(cat('Salaire net'), 5000), t(cat('Shopping'), 2000)], kinds, NOV)
    expect(s).toEqual({ count: 3, total: 2000 })
  })

  it('aucun imprévu', () => {
    expect(unplannedSummary([], kinds, NOV)).toEqual({ count: 0, total: 0 })
  })
})

describe('sens « Retrait » à la saisie', () => {
  const groups = h.groups.map((g, i) => ({ ...g, order: i + 1 }))
  const categories = h.categories.map((c, i) => ({ ...c, order: i, archived: false }))

  it('ne propose que les catégories d’épargne', () => {
    expect(categoriesForSens(groups, categories, [], 'withdraw').map((c) => c.name)).toEqual(['Livret A', 'PEA', 'Compte-titres'])
  })

  it('le sens d’une opération enregistrée tient compte du retrait', () => {
    expect(sensOfTransaction('saving', { withdrawal: true })).toBe('withdraw')
    expect(sensOfTransaction('saving', { withdrawal: false })).toBe('out')
    expect(sensOfTransaction('income', {})).toBe('in')
    expect(kindAccepts('variable', 'withdraw')).toBe(false)
  })
})

describe('unplannedText', () => {
  it('nombre et total des sorties imprévues', () => {
    expect(unplannedText({ count: 0, total: 0 })).toBe('')
    expect(unplannedText({ count: 1, total: 0 })).toBe('1 imprévu')
    expect(unplannedText({ count: 2, total: 17000 })).toBe('2 imprévus · 170,00 €')
  })
})
