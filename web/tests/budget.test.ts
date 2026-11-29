import { describe, expect, it } from 'vitest'
import { consumption, gap, kindByCategory, monthSummary, planByCategory, realByCategory } from '../utils/budget'
import { budgets, cat, categories, expected, groups, transactions } from './fixtures/novembre-2026'

const data = { groups, categories, transactions }

describe('monthSummary — acceptation de l’étape 3 (novembre 2026)', () => {
  const s = monthSummary(data, '2026-11')

  it('donne exactement les chiffres des maquettes', () => {
    expect(s.income).toBe(251300) // 2 513,00 €
    expect(s.expenses).toBe(138607) // 1 386,07 €
    expect(s.saving).toBe(85000) // 850,00 €
    expect(s.balance).toBe(27693) // 276,93 €
    expect(s).toMatchObject(expected)
  })

  it('détaille les dépenses fixes et variables', () => {
    expect(s.fixed).toBe(98917)
    expect(s.variable).toBe(39690)
    expect(s.fixed + s.variable).toBe(s.expenses)
  })

  it('calcule le taux d’épargne (épargne / revenus)', () => {
    expect(s.savingRate).toBeCloseTo(85000 / 251300, 10)
    expect(Math.round(s.savingRate! * 1000) / 10).toBe(33.8)
  })

  it('un mois sans opération est à zéro, sans taux d’épargne', () => {
    const empty = monthSummary(data, '2026-12')
    expect(empty).toMatchObject({ income: 0, expenses: 0, saving: 0, balance: 0, savingRate: null })
  })

  it('ignore les opérations hors du mois', () => {
    const extra = [
      ...transactions,
      { category: cat('Shopping'), date: '2026-10-31 12:00:00.000Z', amount: 99999 },
      { category: cat('Shopping'), date: '2026-12-01 12:00:00.000Z', amount: 99999 },
    ]
    expect(monthSummary({ ...data, transactions: extra }, '2026-11').balance).toBe(27693)
  })

  it('compte les lignes archivées : l’historique reste juste', () => {
    const archived = categories.map((c) => ({ ...c, archived: c.name === 'Shopping' }))
    expect(monthSummary({ ...data, categories: archived }, '2026-11').expenses).toBe(138607)
  })

  it('le solde peut être négatif', () => {
    const big = [...transactions, { category: cat('Shopping'), date: '2026-11-29 12:00:00.000Z', amount: 50000 }]
    expect(monthSummary({ ...data, transactions: big }, '2026-11').balance).toBe(27693 - 50000)
  })

  it('respecte le jour de début du mois budgétaire', () => {
    // Avec un début au 25, « novembre » court du 25/11 au 24/12 : seules les opérations des 25 au 28/11 y entrent.
    const s25 = monthSummary(data, '2026-11', 25)
    expect(s25.income).toBe(226300) // salaire du 27/11
    expect(s25.expenses).toBe(5430 + 3800 + 8640) // Leclerc, dîner, Navigo
  })
})

describe('realByCategory', () => {
  const real = realByCategory(transactions, '2026-11')

  it('somme les opérations du mois par catégorie (Budget.dc.html)', () => {
    expect(real[cat('Alimentation')]).toBe(16840)
    expect(real[cat('Restaurants et sorties')]).toBe(9200)
    expect(real[cat('Shopping')]).toBe(13650)
    expect(real[cat('Internet et mobile')]).toBe(3498)
    expect(real[cat('Abonnements')]).toBe(2499)
    expect(real[cat('Salaire net')]).toBe(226300)
  })

  it('une catégorie sans opération n’a pas d’entrée (lue comme 0)', () => {
    expect(real[cat('Santé')]).toBeUndefined()
  })
})

describe('planByCategory', () => {
  it('lit le prévu du mois par catégorie', () => {
    const plan = planByCategory(budgets, '2026-11')
    expect(plan[cat('Alimentation')]).toBe(25000)
    expect(plan[cat('Énergie')]).toBe(4500)
    expect(planByCategory(budgets, '2026-12')).toEqual({})
  })
})

describe('kindByCategory', () => {
  it('donne le sens de chaque catégorie par son groupe', () => {
    const kinds = kindByCategory(groups, categories)
    expect(kinds[cat('Salaire net')]).toBe('income')
    expect(kinds[cat('Loyer')]).toBe('fixed')
    expect(kinds[cat('Shopping')]).toBe('variable')
    expect(kinds[cat('PEA')]).toBe('saving')
  })
})

describe('consumption', () => {
  it('reprend les états de la maquette Budget', () => {
    expect(consumption(25000, 16840)).toEqual({ pct: 67, state: 'normal' })
    expect(consumption(10000, 9200)).toEqual({ pct: 92, state: 'warn' })
    expect(consumption(12000, 13650)).toEqual({ pct: 114, state: 'over' })
    expect(consumption(3000, 0)).toEqual({ pct: 0, state: 'normal' })
  })

  it('bascule à 90 % et au-delà de 100 %, sur le pourcentage affiché', () => {
    expect(consumption(10000, 8949).state).toBe('normal') // 89 %
    expect(consumption(10000, 8950).state).toBe('warn') // 90 % (arrondi)
    expect(consumption(10000, 10000).state).toBe('warn') // 100 %
    expect(consumption(10000, 10049)).toEqual({ pct: 100, state: 'warn' }) // affiché 100 %
    expect(consumption(10000, 10050)).toEqual({ pct: 101, state: 'over' })
  })

  it('n’alerte que pour les dépenses variables', () => {
    expect(consumption(77000, 77000, 'fixed')).toEqual({ pct: 100, state: 'normal' })
    expect(consumption(4500, 9000, 'fixed').state).toBe('normal')
    expect(consumption(50000, 60000, 'saving').state).toBe('normal')
    expect(consumption(226300, 300000, 'income').state).toBe('normal')
  })

  it('sans prévu : pas de pourcentage, dépassé dès la première dépense variable', () => {
    expect(consumption(0, 0)).toEqual({ pct: null, state: 'normal' })
    expect(consumption(0, 1500)).toEqual({ pct: null, state: 'over' })
    expect(consumption(0, 1500, 'fixed')).toEqual({ pct: null, state: 'normal' })
  })
})

describe('gap', () => {
  it('écart favorable positif : réel − prévu pour un revenu, prévu − réel sinon', () => {
    expect(gap('income', 226300, 226300)).toBe(0)
    expect(gap('income', 226300, 230000)).toBe(3700)
    expect(gap('fixed', 4500, 4280)).toBe(220) // Énergie : +2,20 €
    expect(gap('variable', 12000, 13650)).toBe(-1650) // Shopping : −16,50 €
    expect(gap('variable', 25000, 16840)).toBe(8160) // Alimentation : +81,60 €
    expect(gap('saving', 50000, 50000)).toBe(0)
  })
})
