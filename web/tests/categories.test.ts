import { describe, expect, it } from 'vitest'
import { CHART_COLORS, moveChanges, nextOrder, suggestColor, validateCategoryName } from '../utils/categories'
import { cat, categories } from './fixtures/novembre-2026'

describe('CHART_COLORS', () => {
  it('nomme les huit couleurs de graphique en français', () => {
    expect(CHART_COLORS.map((c) => c.value)).toEqual(['chart-1', 'chart-2', 'chart-3', 'chart-4', 'chart-5', 'chart-6', 'chart-7', 'chart-8'])
    expect(CHART_COLORS[0]!.label).toBe('Vert')
  })
})

describe('suggestColor', () => {
  it('propose la première couleur absente du groupe', () => {
    // Dépenses variables : chart-2, chart-6, chart-7, chart-5 → chart-1 est libre.
    expect(suggestColor(categories, 'g3')).toBe('chart-1')
    // Revenus : chart-1, chart-4 → chart-2.
    expect(suggestColor(categories, 'g1')).toBe('chart-2')
  })

  it('ignore les lignes archivées et, si tout est pris, la moins utilisée', () => {
    const all = (['chart-1', 'chart-2', 'chart-3', 'chart-4', 'chart-5', 'chart-6', 'chart-7', 'chart-8', 'chart-1'] as const)
      .map((color, i) => ({ id: `x${i}`, group: 'gx', name: `L${i}`, color, order: i, archived: false }))
    expect(suggestColor(all, 'gx')).toBe('chart-2')
    expect(suggestColor([...all.slice(0, 7), { ...all[7]!, archived: true }], 'gx')).toBe('chart-8')
  })
})

describe('validateCategoryName', () => {
  it('exige un nom, unique dans le groupe sans tenir compte de la casse', () => {
    expect(validateCategoryName('  ', categories, 'g3')).toBe('Donnez un nom à la ligne.')
    expect(validateCategoryName('shopping ', categories, 'g3')).toBe('Une ligne « Shopping » existe déjà dans ce groupe.')
    expect(validateCategoryName('Shopping', categories, 'g3', cat('Shopping'))).toBeNull()
    expect(validateCategoryName('Shopping', categories, 'g2')).toBeNull()
    expect(validateCategoryName('Cadeaux', categories, 'g3')).toBeNull()
    expect(validateCategoryName('x'.repeat(101), categories, 'g3')).toBe('Le nom ne doit pas dépasser 100 caractères.')
  })
})

describe('nextOrder', () => {
  it('place la nouvelle ligne en fin de groupe', () => {
    expect(nextOrder(categories, 'g3')).toBe(5)
    expect(nextOrder(categories, 'g-vide')).toBe(1)
  })
})

describe('moveChanges', () => {
  it('échange la ligne avec sa voisine visible', () => {
    expect(moveChanges(categories, cat('Shopping'), -1)).toEqual([
      { id: cat('Shopping'), order: 2 }, { id: cat('Restaurants et sorties'), order: 3 },
    ])
    expect(moveChanges(categories, cat('Shopping'), 1)).toEqual([
      { id: cat('Shopping'), order: 4 }, { id: cat('Santé'), order: 3 },
    ])
  })

  it('ne bouge pas au-delà des bords et saute les lignes archivées', () => {
    expect(moveChanges(categories, cat('Alimentation'), -1)).toEqual([])
    expect(moveChanges(categories, cat('Santé'), 1)).toEqual([])
    const withArchived = categories.map((c) => (c.name === 'Restaurants et sorties' ? { ...c, archived: true } : c))
    expect(moveChanges(withArchived, cat('Shopping'), -1)).toEqual([
      { id: cat('Shopping'), order: 1 }, { id: cat('Alimentation'), order: 3 },
    ])
  })

  it('renumérote si deux lignes ont le même ordre', () => {
    const tied = categories.map((c) => (c.group === 'g3' ? { ...c, order: 1 } : c))
    const changes = moveChanges(tied, cat('Shopping'), -1)
    const orders = Object.fromEntries(changes.map((c) => [c.id, c.order]))
    expect(orders[cat('Shopping')]).toBeLessThan(orders[cat('Restaurants et sorties')]!)
  })
})
