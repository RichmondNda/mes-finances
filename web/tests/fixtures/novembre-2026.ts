// Jeu d'essai de novembre 2026 (pocketbase/seed/novembre-2026.json) converti en enregistrements,
// comme les renverrait PocketBase. Une seule source de chiffres pour le seed et les tests.
import seed from '../../../pocketbase/seed/novembre-2026.json'
import type { BudgetRecord, CategoryGroupRecord, CategoryRecord, ChartColor, GroupKind, TransactionRecord } from '../../types/pocketbase'

type G = Pick<CategoryGroupRecord, 'id' | 'name' | 'kind' | 'order'>
type C = Pick<CategoryRecord, 'id' | 'group' | 'name' | 'color' | 'order' | 'archived'>
type T = Pick<TransactionRecord, 'id' | 'category' | 'date' | 'amount' | 'label'>
type B = Pick<BudgetRecord, 'id' | 'category' | 'month' | 'amount'>

export const expected = seed.expected

export const groups: G[] = []
export const categories: C[] = []
export const transactions: T[] = []
export const budgets: B[] = []

let n = 0
for (const g of seed.groups) {
  const groupId = `g${g.order}`
  groups.push({ id: groupId, name: g.name, kind: g.kind as GroupKind, order: g.order })
  for (const c of g.categories) {
    const catId = `c${g.order}-${c.order}`
    categories.push({ id: catId, group: groupId, name: c.name, color: c.color as ChartColor, order: c.order, archived: false })
    budgets.push({ id: `b${catId}`, category: catId, month: seed.month, amount: c.budget })
    for (const t of c.transactions) {
      const day = String(t.day).padStart(2, '0')
      transactions.push({ id: `t${++n}`, category: catId, date: `${seed.month}-${day} 12:00:00.000Z`, amount: t.amount, label: t.label })
    }
  }
}

/** Identifiant d'une catégorie du jeu d'essai, par son nom. */
export function cat(name: string): string {
  const c = categories.find((x) => x.name === name)
  if (!c) throw new Error(`Catégorie inconnue dans le jeu d'essai : ${name}`)
  return c.id
}
