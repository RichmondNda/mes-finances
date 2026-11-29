import { describe, expect, it } from 'vitest'
import {
  budgetSheet, copyPlanChanges, remainingDays, watchList, type SheetLine, type SheetTotal,
} from '../utils/sheet'
import { budgets, cat, categories, expected, groups, transactions } from './fixtures/novembre-2026'

const data = { groups, categories, transactions, budgets }
const NBSP = ' '
const eur = (s: string) => s.replace(/ €/g, `${NBSP}€`)

describe('budgetSheet', () => {
  const sheet = budgetSheet(data, '2026-11')
  const byName = (name: string) => sheet.rows.find((r) => r.type !== 'group' && r.name === name) as SheetLine | SheetTotal

  it('numérote les lignes comme la maquette : groupes, postes, totaux, puis le solde en ligne 24', () => {
    expect(sheet.rows.map((r) => `${r.n}:${r.type}`).slice(0, 5)).toEqual(['1:group', '2:line', '3:line', '4:total', '5:group'])
    expect(byName('Shopping').n).toBe(16)
    expect(sheet.balance.n).toBe(24)
    expect(sheet.rows.at(-1)).toBe(sheet.balance)
  })

  it('calcule prévu, réel, écart et consommation par poste', () => {
    const shopping = byName('Shopping') as SheetLine
    expect(shopping).toMatchObject({ plan: 12000, real: 13650, gap: -1650, count: 2, consumption: { pct: 114, state: 'over' } })
    expect(byName('Restaurants et sorties')).toMatchObject({ real: 9200, consumption: { pct: 92, state: 'warn' } })
    expect(byName('Santé')).toMatchObject({ plan: 3000, real: 0, gap: 3000, count: 0 })
    // Revenu : l'écart est favorable quand le réel dépasse le prévu.
    expect(byName('Salaire net')).toMatchObject({ plan: 226300, real: 226300, gap: 0 })
  })

  it('totalise chaque groupe et renvoie la plage de lignes de la formule', () => {
    const variables = byName('Total dépenses variables') as SheetTotal
    expect(variables).toMatchObject({ n: 18, first: 14, last: 17, plan: 50000, real: 39690 })
    expect(variables.pct).toBe(79)
    expect(byName('Total revenus')).toMatchObject({ real: expected.income, first: 2, last: 3 })
  })

  it('solde prévu 171,63 €, solde réel 276,93 € (KPI de la maquette)', () => {
    expect(sheet.balance).toMatchObject({ plan: 17163, real: expected.balance, gap: 10530 })
    expect(sheet.balance.parts.map((p) => p.n)).toEqual([4, 12, 18, 23])
  })

  it('une ligne ajoutée apparaît dans son groupe et dans les totaux', () => {
    const extra = { id: 'new', group: 'g3', name: 'Cadeaux', color: 'chart-6' as const, order: 5, archived: false }
    const s = budgetSheet({
      ...data,
      categories: [...categories, extra],
      budgets: [...budgets, { id: 'bn', category: 'new', month: '2026-11', amount: 4000 }],
    }, '2026-11')
    const names = s.rows.filter((r) => r.type === 'line' && r.groupId === 'g3').map((r) => r.name)
    expect(names).toEqual(['Alimentation', 'Restaurants et sorties', 'Shopping', 'Santé', 'Cadeaux'])
    expect(s.rows.find((r) => r.name === 'Total dépenses variables')).toMatchObject({ plan: 54000 })
    expect(s.balance.plan).toBe(17163 - 4000)
  })

  it('une ligne archivée sans opération disparaît (son prévu ne compte plus) ; avec des opérations, elle reste visible', () => {
    const archived = categories.map((c) => (c.name === 'Santé' || c.name === 'Shopping' ? { ...c, archived: true } : c))
    // Santé : 30 € prévus, aucune opération.
    const s = budgetSheet({ ...data, categories: archived }, '2026-11')
    expect(s.rows.some((r) => r.name === 'Santé')).toBe(false)
    expect(s.rows.find((r) => r.name === 'Total dépenses variables')).toMatchObject({ plan: 47000, real: 39690 })
    expect(s.rows.find((r) => r.name === 'Shopping')).toMatchObject({ archived: true })
    // Décembre : aucun montant, Shopping disparaît aussi.
    expect(budgetSheet({ ...data, categories: archived }, '2026-12').rows.some((r) => r.name === 'Shopping')).toBe(false)
    expect(s.archived.map((c) => c.name)).toEqual(['Shopping', 'Santé'])
  })

  it('respecte l’ordre des groupes et des lignes', () => {
    const shuffled = categories.map((c) => (c.name === 'Alimentation' ? { ...c, order: 10 } : c))
    const s = budgetSheet({ ...data, categories: shuffled }, '2026-11')
    expect(s.rows.filter((r) => r.type === 'line' && r.groupId === 'g3').map((r) => r.name).at(-1)).toBe('Alimentation')
  })

  it('un mois sans budget ni opération : lignes à zéro', () => {
    const s = budgetSheet(data, '2026-12')
    expect(s.rows.filter((r) => r.type === 'line')).toHaveLength(15)
    expect(s.balance).toMatchObject({ plan: 0, real: 0 })
  })
})

describe('watchList', () => {
  const sheet = budgetSheet(data, '2026-11')

  it('liste les dépenses variables à 90 % ou plus, la plus consommée en premier', () => {
    const list = watchList(sheet, '2026-11', data.transactions, new Date('2026-11-29T10:00:00'))
    expect(list.map((w) => [w.name, w.pct, w.state])).toEqual([['Shopping', 114, 'over'], ['Restaurants et sorties', 92, 'warn']])
    expect(list[0]!.text).toBe(eur('dépasse de 16,50 €. Deux achats le 8 et le 17 novembre.'))
    expect(list[1]!.text).toBe(eur('il reste 8,00 € pour deux jours.'))
  })

  it('pour un mois passé, ne parle pas des jours restants', () => {
    const list = watchList(sheet, '2026-11', data.transactions, new Date('2026-12-05T10:00:00'))
    expect(list[1]!.text).toBe(eur('il reste 8,00 €.'))
  })

  it('une dépense sans prévu est signalée dès le premier euro', () => {
    const s = budgetSheet({ ...data, budgets: budgets.filter((b) => b.category !== cat('Alimentation')) }, '2026-11')
    const list = watchList(s, '2026-11', data.transactions, new Date('2026-11-29T10:00:00'))
    expect(list[0]).toMatchObject({ name: 'Alimentation', pct: null, state: 'over' })
    expect(list[0]!.text).toBe(eur('168,40 € dépensés sans budget prévu.'))
  })
})

describe('remainingDays', () => {
  it('compte aujourd’hui et les jours restants du mois budgétaire', () => {
    expect(remainingDays('2026-11', new Date('2026-11-29T10:00:00'))).toBe(2)
    expect(remainingDays('2026-11', new Date('2026-11-01T10:00:00'))).toBe(30)
    expect(remainingDays('2026-11', new Date('2026-12-01T10:00:00'))).toBe(0)
    expect(remainingDays('2026-12', new Date('2026-11-29T10:00:00'))).toBe(31)
    expect(remainingDays('2026-11', new Date('2026-11-29T10:00:00'), 5)).toBe(6)
  })
})

describe('copyPlanChanges', () => {
  it('recopie le prévu des lignes actives sur le mois suivant', () => {
    const changes = copyPlanChanges(data.budgets, data.categories, '2026-11', '2026-12')
    expect(changes.creates).toHaveLength(15)
    expect(changes.creates.find((c) => c.category === cat('Loyer'))).toEqual({ category: cat('Loyer'), month: '2026-12', amount: 77000 })
    expect(changes.updates).toEqual([])
  })

  it('met à jour les prévus déjà saisis et ignore ceux qui sont identiques', () => {
    const existing = [
      { id: 'd1', category: cat('Loyer'), month: '2026-12', amount: 77000 },
      { id: 'd2', category: cat('Shopping'), month: '2026-12', amount: 20000 },
    ]
    const changes = copyPlanChanges([...data.budgets, ...existing], data.categories, '2026-11', '2026-12')
    expect(changes.creates).toHaveLength(13)
    expect(changes.updates).toEqual([{ id: 'd2', category: cat('Shopping'), amount: 12000, previous: 20000 }])
    expect(changes.replaced).toBe(1)
  })

  it('ne recopie pas les lignes archivées', () => {
    const archived = data.categories.map((c) => (c.name === 'Santé' ? { ...c, archived: true } : c))
    const changes = copyPlanChanges(data.budgets, archived, '2026-11', '2026-12')
    expect(changes.creates.some((c) => c.category === cat('Santé'))).toBe(false)
  })
})
