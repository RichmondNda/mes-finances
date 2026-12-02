// Améliorations de l'interface : grille des mois, couleur des groupes, réel modifié dans la cellule
// (ajustement), suppression d'une ligne archivée.
import { describe, expect, it } from 'vitest'
import { adjustmentDay, realAdjustment } from '../utils/budget'
import { deleteLineText, groupColor, lineUsage } from '../utils/categories'
import { monthGrid } from '../utils/dates'

describe('monthGrid : les 12 mois d’une année', () => {
  it('libellés courts, nom complet, mois courant et mois choisi', () => {
    const g = monthGrid(2026, { selected: '2026-11', current: '2026-12', allowFuture: true })
    expect(g).toHaveLength(12)
    expect(g[0]).toEqual({ key: '2026-01', short: 'Janvier', label: 'Janvier 2026', selected: false, current: false, disabled: false })
    expect(g[10]).toMatchObject({ key: '2026-11', short: 'Novembre', selected: true, current: false })
    expect(g[11]).toMatchObject({ key: '2026-12', current: true, disabled: false })
  })

  it('sans les mois futurs (Accueil), les mois après le mois en cours sont désactivés', () => {
    const g = monthGrid(2026, { selected: '2026-11', current: '2026-11', allowFuture: false })
    expect(g.filter((m) => m.disabled).map((m) => m.key)).toEqual(['2026-12'])
    expect(monthGrid(2027, { selected: '2026-11', current: '2026-11', allowFuture: false }).every((m) => m.disabled)).toBe(true)
    expect(monthGrid(2027, { selected: '2026-11', current: '2026-11', allowFuture: true }).some((m) => m.disabled)).toBe(false)
  })
})

describe('groupColor : couleur d’un groupe', () => {
  it('la couleur choisie, sinon celle du type', () => {
    expect(groupColor({ kind: 'fixed', color: 'chart-6' })).toBe('chart-6')
    expect(groupColor({ kind: 'income', color: '' })).toBe('chart-1')
    expect(groupColor({ kind: 'fixed' })).toBe('chart-2')
    expect(groupColor({ kind: 'variable', color: '' })).toBe('chart-3')
    expect(groupColor({ kind: 'saving', color: '' })).toBe('chart-5')
  })
})

describe('realAdjustment : le montant tapé est le nouveau réel', () => {
  it('hausse : une opération de la différence, quel que soit le type', () => {
    expect(realAdjustment('variable', 13650, 20000)).toEqual({ ok: true, amount: 6350, withdrawal: false })
    expect(realAdjustment('income', 251300, 260000)).toEqual({ ok: true, amount: 8700, withdrawal: false })
    expect(realAdjustment('saving', 50000, 80000)).toEqual({ ok: true, amount: 30000, withdrawal: false })
  })

  it('même montant : rien à faire', () => {
    expect(realAdjustment('fixed', 75000, 75000)).toEqual({ ok: true, amount: 0, withdrawal: false })
  })

  it('baisse de l’épargne : un retrait de la différence, même sous zéro', () => {
    expect(realAdjustment('saving', 50000, 20000)).toEqual({ ok: true, amount: 30000, withdrawal: true })
    expect(realAdjustment('saving', 0, -15000)).toEqual({ ok: true, amount: 15000, withdrawal: true })
  })

  it('baisse d’une dépense ou d’un revenu : refusée avec un message', () => {
    const r = realAdjustment('variable', 13650, 10000)
    expect(r.ok).toBe(false)
    expect(!r.ok && r.error).toBe('Pour baisser le réel d’une dépense, modifiez ou supprimez une opération dans Opérations.')
    const i = realAdjustment('income', 251300, 0)
    expect(!i.ok && i.error).toBe('Pour baisser le réel d’un revenu, modifiez ou supprimez une opération dans Opérations.')
    expect(realAdjustment('fixed', 0, -100).ok).toBe(false)
  })
})

describe('adjustmentDay : date de l’ajustement', () => {
  it('aujourd’hui dans le mois affiché, sinon son dernier jour (passé) ou son premier jour (futur)', () => {
    expect(adjustmentDay('2026-12', 1, '2026-12-02')).toBe('2026-12-02')
    expect(adjustmentDay('2026-11', 1, '2026-12-02')).toBe('2026-11-30')
    expect(adjustmentDay('2027-01', 1, '2026-12-02')).toBe('2027-01-01')
    // Mois budgétaire du 25 au 24 : le 2 décembre appartient à novembre.
    expect(adjustmentDay('2026-11', 25, '2026-12-02')).toBe('2026-12-02')
    expect(adjustmentDay('2026-10', 25, '2026-12-02')).toBe('2026-11-24')
  })
})

describe('lineUsage et deleteLineText : suppression d’une ligne archivée', () => {
  const data = {
    transactions: [{ category: 'a' }, { category: 'a' }, { category: 'b' }],
    budgets: [{ category: 'a' }, { category: 'b' }],
    snapshots: [{ category: 'b' }],
  }
  it('compte ce qui sera supprimé avec la ligne', () => {
    expect(lineUsage('a', data)).toEqual({ transactions: 2, budgets: 1, snapshots: 0 })
    expect(lineUsage('b', data)).toEqual({ transactions: 1, budgets: 1, snapshots: 1 })
    expect(lineUsage('c', data)).toEqual({ transactions: 0, budgets: 0, snapshots: 0 })
  })
  it('texte de confirmation', () => {
    expect(deleteLineText('Sorare', { transactions: 2, budgets: 1, snapshots: 0 }))
      .toBe('« Sorare » sera supprimée avec 2 opérations et 1 prévu. Les totaux des mois passés changeront.')
    expect(deleteLineText('PEA', { transactions: 1, budgets: 3, snapshots: 2 }))
      .toBe('« PEA » sera supprimée avec 1 opération, 3 prévus et 2 relevés de valeur. Les totaux des mois passés changeront.')
    expect(deleteLineText('Vide', { transactions: 0, budgets: 0, snapshots: 0 }))
      .toBe('« Vide » sera supprimée. Elle n’a ni opération, ni prévu.')
  })
})

describe('budgetSheet : couleur de groupe sur l’en-tête, les lignes et le total', () => {
  it('couleur du type par défaut, couleur choisie sinon', async () => {
    const { budgetSheet } = await import('../utils/sheet')
    const { data } = await import('./fixtures/historique')
    const fixed = data.groups.find((g) => g.kind === 'fixed')!
    const sheet = budgetSheet(data, '2026-11')
    const ofFixed = sheet.rows.filter((r) => r.type !== 'balance' && r.groupId === fixed.id)
    expect(ofFixed.length).toBeGreaterThan(2)
    expect(ofFixed.every((r) => r.type !== 'balance' && r.tone === 'chart-2')).toBe(true)
    const recolored = budgetSheet({ ...data, groups: data.groups.map((g) => (g.id === fixed.id ? { ...g, color: 'chart-6' as const } : g)) }, '2026-11')
    expect(recolored.rows.find((r) => r.type === 'total' && r.groupId === fixed.id)).toMatchObject({ tone: 'chart-6' })
  })
})
