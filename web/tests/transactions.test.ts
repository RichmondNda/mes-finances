import { describe, expect, it } from 'vitest'
import { categoriesForSens, compareTransactions, previewText, rowNumberForNew, sensOf, shortDate, validateDraft } from '../utils/transactions'
import { cat, categories as rawCategories, groups as rawGroups, transactions as rawTx } from './fixtures/novembre-2026'

const groups = rawGroups.map((g, i) => ({ ...g, order: i + 1 }))
const categories = rawCategories.map((c, i) => ({ ...c, color: 'chart-2' as const, order: i, archived: false }))
const transactions = rawTx.map((t, i) => ({ ...t, created: `2026-11-${String((i % 28) + 1).padStart(2, '0')} 08:00:00.000Z` }))

describe('sensOf', () => {
  it('un revenu entre, tout le reste sort (y compris l’épargne)', () => {
    expect(sensOf('income')).toBe('in')
    expect(sensOf('fixed')).toBe('out')
    expect(sensOf('variable')).toBe('out')
    expect(sensOf('saving')).toBe('out')
  })
})

describe('categoriesForSens', () => {
  it('propose les dépenses, récentes d’abord', () => {
    const list = categoriesForSens(groups, categories, transactions, 'out')
    expect(list.slice(0, 4).map((c) => c.name)).toEqual(['Alimentation', 'Restaurants et sorties', 'Navigo', 'Abonnements'])
    expect(list.map((c) => c.name)).toContain('Livret A')
    expect(list.map((c) => c.name)).not.toContain('Salaire net')
  })

  it('les catégories jamais utilisées suivent, dans l’ordre du budget', () => {
    const list = categoriesForSens(groups, categories, transactions, 'out')
    expect(list.at(-1)!.name).toBe('Santé')
  })

  it('propose les revenus pour le sens « revenu »', () => {
    expect(categoriesForSens(groups, categories, transactions, 'in').map((c) => c.name)).toEqual(['Salaire net', 'Autres revenus'])
  })

  it('ne propose pas les lignes archivées', () => {
    const archived = categories.map((c) => ({ ...c, archived: c.name === 'Shopping' }))
    expect(categoriesForSens(groups, archived, transactions, 'out').map((c) => c.name)).not.toContain('Shopping')
  })
})

describe('compareTransactions', () => {
  it('trie la plus récente en haut, puis par ordre de saisie', () => {
    const list = [
      { category: 'a', date: '2026-11-02 12:00:00.000Z', created: '2026-11-02 09:00:00.000Z' },
      { category: 'b', date: '2026-11-28 12:00:00.000Z', created: '2026-11-28 09:00:00.000Z' },
      { category: 'c', date: '2026-11-28 12:00:00.000Z', created: '2026-11-28 10:00:00.000Z' },
    ].sort(compareTransactions)
    expect(list.map((t) => t.category)).toEqual(['c', 'b', 'a'])
  })
})

describe('previewText (maquette Mobile-Saisie)', () => {
  it('dépense avec budget : avant → après, sur le prévu, avec le pourcentage', () => {
    expect(previewText({ kind: 'variable', plan: 25000, real: 16840, amount: 5430 })).toBe('168,40 € → 222,70 € sur 250,00 € (89 %)')
    expect(previewText({ kind: 'variable', plan: 10000, real: 9200, amount: 5430 })).toBe('92,00 € → 146,30 € sur 100,00 € (146 %)')
    expect(previewText({ kind: 'variable', plan: 3000, real: 0, amount: 5430 })).toBe('0,00 € → 54,30 € sur 30,00 € (181 %)')
  })

  it('revenu : avant → après, ou « nouveau revenu »', () => {
    expect(previewText({ kind: 'income', plan: 226300, real: 226300, amount: 5430 })).toBe('2 263,00 € → 2 317,30 €')
    expect(previewText({ kind: 'income', plan: 0, real: 0, amount: 5430 })).toBe('nouveau revenu')
  })

  it('sans budget : « hors budget »', () => {
    expect(previewText({ kind: 'variable', plan: 0, real: 0, amount: 5430 })).toBe('hors budget')
    expect(previewText({ kind: 'variable', plan: 0, real: 1000, amount: 500 })).toBe('10,00 € → 15,00 € · hors budget')
  })

  it('sans montant saisi : l’état actuel', () => {
    expect(previewText({ kind: 'variable', plan: 25000, real: 16840, amount: null })).toBe('168,40 € sur 250,00 € (67 %)')
  })
})

describe('rowNumberForNew', () => {
  const nov = transactions
  it('une opération du jour arrive en première ligne', () => {
    expect(rowNumberForNew(nov, '2026-11-29')).toBe(1)
  })
  it('une opération plus ancienne se range sous les plus récentes', () => {
    // Plus récentes que le 25/11 : 28, 27 et 26/11.
    expect(rowNumberForNew(nov, '2026-11-25')).toBe(4)
  })
})

describe('shortDate', () => {
  it('écrit JJ/MM', () => {
    expect(shortDate('2026-11-28 12:00:00.000Z')).toBe('28/11')
    expect(shortDate('2026-01-05')).toBe('05/01')
  })
})

describe('validateDraft', () => {
  const ok = { amount: 5430, category: cat('Alimentation'), day: '2026-11-29', label: '' }

  it('accepte une saisie complète (libellé facultatif)', () => {
    expect(validateDraft(ok, '54,30')).toEqual({})
  })

  it('dit quoi corriger', () => {
    expect(validateDraft({ ...ok, amount: null }, '').amount).toBe('Saisissez un montant.')
    expect(validateDraft({ ...ok, amount: null }, '12,345').amount).toMatch(/pas valide/)
    expect(validateDraft({ ...ok, amount: 0 }, '0').amount).toMatch(/supérieur à 0/)
    expect(validateDraft({ ...ok, amount: -500 }, '-5').amount).toMatch(/supérieur à 0/)
    expect(validateDraft({ ...ok, amount: 100_000_001 }, '1000000,01').amount).toMatch(/dépasse/)
    expect(validateDraft({ ...ok, category: null }, '54,30').category).toBe('Choisissez une catégorie.')
    expect(validateDraft({ ...ok, day: '' }, '54,30').day).toBe('Choisissez une date valide.')
  })
})

describe('transactionsOfMonth', () => {
  it('garde le mois et trie la plus récente en haut', async () => {
    const { transactionsOfMonth } = await import('../utils/transactions')
    const rows = transactionsOfMonth([...transactions, { ...transactions[0]!, id: 'x', date: '2026-10-31 12:00:00.000Z' }], '2026-11')
    expect(rows).toHaveLength(35)
    expect(rows[0]!.label).toBe('Courses Leclerc')
    expect(rows[1]!.label).toBe('Salaire novembre')
  })
})

describe('sameDayNextMonth', () => {
  it('avance d’un mois en restant dans le mois', async () => {
    const { sameDayNextMonth } = await import('../utils/transactions')
    expect(sameDayNextMonth('2026-11-28')).toBe('2026-12-28')
    expect(sameDayNextMonth('2026-12-15')).toBe('2027-01-15')
    expect(sameDayNextMonth('2027-01-31')).toBe('2027-02-28')
    expect(sameDayNextMonth('2028-01-31')).toBe('2028-02-29')
  })
})

describe('describeRows', () => {
  it('nomme une ligne, une plage ou une liste', async () => {
    const { describeRows } = await import('../utils/transactions')
    expect(describeRows([4])).toBe('la ligne 4')
    expect(describeRows([14, 12, 13])).toBe('les lignes 12 à 14')
    expect(describeRows([9, 2, 5])).toBe('les lignes 2, 5 et 9')
    expect(describeRows([1, 2])).toBe('les lignes 1 et 2')
  })
})
