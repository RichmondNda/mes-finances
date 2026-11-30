import { describe, expect, it } from 'vitest'
import type { CategoryRecord, CategoryGroupRecord } from '../types/pocketbase'
import {
  assignGap, buildImportPlan, cellAmount, cellMonth, checkTotals, guessKind, mappingSummary, parseSheet, planSize,
  proposeMapping, setSectionGroup, type ParsedSheet,
} from '../utils/import'
import { BUDGET_SHEET, MONTHS } from './fixtures/budget-excel'

const parsed = parseSheet(BUDGET_SHEET) as ParsedSheet
const line = (label: string) => parsed.sections.flatMap((s) => s.lines).find((l) => l.label === label)!

/** Identifiants prévisibles pour les tests. */
function ids() {
  let n = 0
  return () => `id${String(++n).padStart(13, '0')}`
}

const empty = { groups: [], categories: [], budgets: [], transactions: [] }

describe('lecture des cellules', () => {
  it('reconnaît les mois de l’en-tête', () => {
    expect(cellMonth(45962)).toBe('2025-11')
    expect(cellMonth(46057)).toBe('2026-02') // 4 février : le jour ne compte pas
    expect(cellMonth('nov.-25')).toBe('2025-11')
    expect(cellMonth('Déc. 2025')).toBe('2025-12')
    expect(cellMonth('juil-26')).toBe('2026-07')
    expect(cellMonth('juin-26')).toBe('2026-06')
    expect(cellMonth('févr.-26')).toBe('2026-02')
    expect(cellMonth('Aug-26')).toBe('2026-08')
    expect(cellMonth('11/2025')).toBe('2025-11')
    expect(cellMonth('2025-11')).toBe('2025-11')
    expect(cellMonth(new Date(2026, 0, 15))).toBe('2026-01')
    expect(cellMonth(2283)).toBeNull()
    expect(cellMonth('Salaire')).toBeNull()
  })

  it('lit les montants en centimes', () => {
    expect(cellAmount(2262.93)).toBe(226293)
    expect(cellAmount(4.36)).toBe(436)
    expect(cellAmount('1 234,50 €')).toBe(123450)
    expect(cellAmount('')).toBeNull()
    expect(cellAmount(null)).toBeNull()
    expect(cellAmount('abc')).toBeNaN()
  })

  it('propose un type de groupe d’après le nom de la section', () => {
    expect(guessKind('Mes revenus')).toBe('income')
    expect(guessKind('Dépenses fixes')).toBe('fixed')
    expect(guessKind('Investissement et Epargne')).toBe('saving')
    expect(guessKind('Dépenses variables')).toBe('variable')
    expect(guessKind('Dépenses occasionelles ')).toBe('variable')
  })
})

describe('lecture de la feuille', () => {
  it('trouve la ligne des mois', () => {
    expect(parsed.headerRow).toBe(2)
    expect(parsed.months).toEqual(MONTHS)
  })

  it('découpe les sections, avec leurs lignes et leur total', () => {
    expect(parsed.sections.map((s) => [s.row, s.name, s.kind, s.lines.length, s.total?.row])).toEqual([
      [6, 'Mes revenus', 'income', 4, 12],
      [14, 'Dépenses fixes', 'fixed', 4, 19],
      [21, 'Investissement et Epargne', 'saving', 2, 24],
      [26, 'Dépenses variables', 'variable', 2, 29],
      [31, 'Dépenses occasionelles', 'variable', 2, 34],
    ])
  })

  it('nettoie les libellés et garde le numéro de ligne d’origine', () => {
    expect(line('Argent Famille').row).toBe(18)
    expect(line('Nourriture - chez le client').row).toBe(28)
    expect(line('Salaire net 1').amounts).toEqual({ '2025-11': 228300, '2025-12': 224400, '2026-01': 228000, '2026-02': 226293, '2026-12': 220000 })
  })

  it('repère les lignes vides ou à zéro', () => {
    expect(line('Salaire net 2').empty).toBe(true)
    expect(line('Électricité et/ou gaz').empty).toBe(true)
    expect(line('Autres dépenses occasionelles 1').empty).toBe(true)
    expect(line('Coiffeur et/ou esthéticienne').empty).toBe(false)
  })

  it('ignore les lignes hors section', () => {
    expect(parsed.ignored).toEqual([
      { row: 3, label: 'Solde compte début du mois' },
      { row: 36, label: 'Total des dépenses' },
      { row: 38, label: 'Solde disponible' },
    ])
    expect(parsed.problems).toEqual([])
  })

  it('signale les montants illisibles ou négatifs', () => {
    const p = parseSheet([[null, 'nov.-25', 'déc.-25'], ['Revenus'], ['Salaire', 'beaucoup', -5], ['Total', 0, 0]]) as ParsedSheet
    expect(p.problems.map((x) => x.message)).toEqual([
      'Montant illisible en B3 (« beaucoup ») : il n’est pas importé.',
      'Montant négatif en C3 : il n’est pas importé (les montants sont toujours positifs).',
    ])
  })

  it('refuse une feuille sans ligne de mois, ou avec un mois en double', () => {
    expect(parseSheet([['Loyer', 584, 600]])).toHaveProperty('error')
    expect(parseSheet([[null, 'nov.-25', 45962], ['A'], ['B', 1, 2]])).toEqual({
      error: 'Le même mois apparaît dans les colonnes B et C. Gardez une seule colonne par mois.',
    })
  })
})

describe('correspondance', () => {
  it('base vide : un nouveau groupe par section, une nouvelle ligne par ligne remplie', () => {
    const m = proposeMapping(parsed, [], [])
    expect(m.sections).toEqual(['s:0', 's:1', 's:2', 's:3', 's:4'])
    expect(m.kinds).toEqual(['income', 'fixed', 'saving', 'variable', 'variable'])
    expect(m.lines[7]).toBe('new:s:0')
    expect(m.lines[8]).toBe('skip') // Salaire net 2 : vide
    expect(mappingSummary(parsed, m)).toEqual({ matched: 0, created: 10, skipped: 4, skippedWithAmounts: 0 })
  })

  it('rapproche les groupes et lignes existants par nom, sans casse ni accents', () => {
    const groups = [{ id: 'gfix', name: 'Dépenses FIXES', kind: 'fixed', order: 1 }] as CategoryGroupRecord[]
    const categories = [
      { id: 'cloyer', group: 'gfix', name: 'loyer', color: 'chart-1', order: 1, archived: false },
      { id: 'cold', group: 'gfix', name: 'Frais bancaires', color: 'chart-2', order: 2, archived: true },
    ] as CategoryRecord[]
    const m = proposeMapping(parsed, groups, categories)
    expect(m.sections[1]).toBe('g:gfix')
    expect(m.lines[15]).toBe('cat:cloyer')
    expect(m.lines[17]).toBe('new:g:gfix') // ligne archivée : pas reprise
  })

  it('changer le groupe d’une section déplace ses nouvelles lignes', () => {
    const m = setSectionGroup(proposeMapping(parsed, [], []), parsed, 1, 's:3')
    expect(m.sections[1]).toBe('s:3')
    expect(m.lines[15]).toBe('new:s:3')
    expect(m.lines[16]).toBe('skip')
  })
})

describe('vérification des totaux', () => {
  const m = proposeMapping(parsed, [], [])

  it('retrouve tous les totaux du fichier, sauf le total saisi à la main', () => {
    const check = checkTotals(parsed, m, [])
    expect(check.compared).toBe(5 + 5 + 5 + 5 + 2)
    expect(check.gaps).toEqual([{
      section: 4, row: 34, label: 'TOTAL Dépenses occasionelles', month: '2026-02',
      expected: 7500, imported: 0, gap: 7500, causes: [],
    }])
  })

  it('désigne la ligne non importée qui cause un écart', () => {
    const skip = { ...m, lines: { ...m.lines, 18: 'skip' as const } }
    const gaps = checkTotals(parsed, skip, []).gaps.filter((g) => g.section === 1)
    expect(gaps.map((g) => [g.month, g.gap, g.causes])).toEqual([
      ['2025-11', 30000, [{ row: 18, label: 'Argent Famille' }]],
      ['2025-12', 30000, [{ row: 18, label: 'Argent Famille' }]],
    ])
  })

  it('ranger l’écart sur une ligne vide l’importe et équilibre le total', () => {
    const gap = checkTotals(parsed, m, []).gaps[0]!
    const fixed = assignGap(m, [], gap, 33)
    expect(fixed.mapping.lines[33]).toBe('new:s:4')
    expect(fixed.adjustments).toEqual([{ row: 33, month: '2026-02', amount: 7500 }])
    expect(checkTotals(parsed, fixed.mapping, fixed.adjustments).gaps).toEqual([])
  })
})

describe('plan d’écriture', () => {
  const m0 = proposeMapping(parsed, [], [])
  const gap = checkTotals(parsed, m0, []).gaps[0]!
  const { mapping, adjustments } = assignGap(m0, [], gap, 33)
  const plan = buildImportPlan(parsed, mapping, adjustments, empty, '2026-11', ids())
  const cat = (name: string) => plan.categories.find((c) => c.name === name)!

  it('crée les groupes et les lignes dans l’ordre du fichier', () => {
    expect(plan.groups.map((g) => [g.name, g.kind, g.order])).toEqual([
      ['Mes revenus', 'income', 1],
      ['Dépenses fixes', 'fixed', 2],
      ['Investissement et Epargne', 'saving', 3],
      ['Dépenses variables', 'variable', 4],
      ['Dépenses occasionelles', 'variable', 5],
    ])
    expect(plan.categories.map((c) => c.name)).toEqual([
      'Salaire net 1', 'Apport Loyer', 'Autres revenus 2', 'Loyer', 'Frais bancaires', 'Argent Famille',
      'Epargne fixe', 'Investissement en bourse - PEA', 'Coiffeur et/ou esthéticienne', 'Nourriture - chez le client',
      'Autres dépenses occasionelles 1',
    ])
    expect(plan.categories.filter((c) => c.group === plan.groups[0]!.id).map((c) => [c.order, c.color])).toEqual([
      [1, 'chart-1'], [2, 'chart-2'], [3, 'chart-3'],
    ])
  })

  it('un prévu par ligne et par mois, sans les montants nuls', () => {
    const budgets = (name: string) => plan.budgets.create.filter((b) => b.category === cat(name).id).map((b) => [b.month, b.amount])
    expect(budgets('Salaire net 1')).toHaveLength(5)
    expect(budgets('Coiffeur et/ou esthéticienne')).toEqual([['2026-02', 14000], ['2026-12', 10000]])
    expect(budgets('Autres dépenses occasionelles 1')).toEqual([['2026-02', 7500]])
  })

  it('une opération de synthèse par mois passé, au dernier jour du mois ; prévu seul pour les mois à venir', () => {
    expect(plan.realMonths).toEqual(['2025-11', '2025-12', '2026-01', '2026-02'])
    expect(plan.planMonths).toEqual(['2026-12'])
    const ops = plan.transactions.create.filter((t) => t.category === cat('Salaire net 1').id)
    expect(ops.map((t) => [t.date, t.amount, t.label, t.source])).toEqual([
      ['2025-11-30 12:00:00.000Z', 228300, 'Reprise du fichier Excel', 'import'],
      ['2025-12-31 12:00:00.000Z', 224400, 'Reprise du fichier Excel', 'import'],
      ['2026-01-31 12:00:00.000Z', 228000, 'Reprise du fichier Excel', 'import'],
      ['2026-02-28 12:00:00.000Z', 226293, 'Reprise du fichier Excel', 'import'],
    ])
    expect(plan.transactions.create.some((t) => t.date.startsWith('2026-12'))).toBe(false)
  })

  it('les totaux mensuels importés redonnent ceux du fichier, au centime près', () => {
    for (const s of parsed.sections) {
      const groupId = plan.groups[s.index]!.id
      const catIds = new Set(plan.categories.filter((c) => c.group === groupId).map((c) => c.id))
      for (const month of parsed.months) {
        const sum = plan.budgets.create.filter((b) => catIds.has(b.category) && b.month === month).reduce((a, b) => a + b.amount, 0)
        expect(sum, `${s.name} ${month}`).toBe(s.total!.amounts[month] ?? 0)
      }
    }
  })

  it('une ligne rangée dans un autre groupe y est créée (Argent Famille en dépenses variables)', () => {
    const moved = { ...mapping, lines: { ...mapping.lines, 18: 'new:s:3' as const } }
    const p = buildImportPlan(parsed, moved, adjustments, empty, '2026-11', ids())
    const variables = p.groups.find((g) => g.name === 'Dépenses variables')!
    expect(p.categories.find((c) => c.name === 'Argent Famille')!.group).toBe(variables.id)
  })

  it('rejouable : prévus existants mis à jour, opérations d’un import précédent remplacées', () => {
    const existing = {
      groups: [{ id: 'gfix', name: 'Dépenses fixes', kind: 'fixed' as const, order: 3 }],
      categories: [{ id: 'cloyer', group: 'gfix', name: 'Loyer', color: 'chart-1' as const, order: 1, archived: false }],
      budgets: [
        { id: 'b1', category: 'cloyer', month: '2025-11', amount: 58400 },
        { id: 'b2', category: 'cloyer', month: '2025-12', amount: 1 },
      ],
      transactions: [
        { id: 't1', date: '2025-11-30 12:00:00.000Z', source: 'import' as const },
        { id: 't2', date: '2025-11-12 12:00:00.000Z', source: 'manual' as const },
        { id: 't3', date: '2024-01-31 12:00:00.000Z', source: 'import' as const },
      ],
    }
    const m = proposeMapping(parsed, existing.groups, existing.categories)
    const p = buildImportPlan(parsed, m, [], existing, '2026-11', ids())
    expect(p.groups.map((g) => [g.name, g.order])).toContainEqual(['Mes revenus', 4])
    expect(p.categories.some((c) => c.name === 'Loyer')).toBe(false)
    expect(p.budgets.update).toEqual([{ id: 'b2', amount: 60000 }])
    expect(p.budgets.create.some((b) => b.category === 'cloyer' && b.month === '2025-11')).toBe(false)
    expect(p.transactions.delete).toEqual(['t1'])
    expect(planSize(p)).toBe(p.groups.length + p.categories.length + p.budgets.create.length + 1 + 1 + p.transactions.create.length)
  })

  it('deux lignes du fichier vers la même catégorie : montants additionnés', () => {
    const twice = { ...parsed, sections: parsed.sections.map((s) => (s.index === 0
      ? { ...s, lines: s.lines.map((l) => (l.row === 9 ? { ...l, label: 'Salaire net 1' } : l)) }
      : s)) }
    const p = buildImportPlan(twice, mapping, [], empty, '2026-11', ids())
    const salary = p.categories.filter((c) => c.name === 'Salaire net 1')
    expect(salary).toHaveLength(1)
    expect(p.budgets.create.find((b) => b.category === salary[0]!.id && b.month === '2025-11')!.amount).toBe(251300)
  })
})
