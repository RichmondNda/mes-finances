// Jeu d'essai complet : novembre 2026 et ses onze mois d'historique (pocketbase/seed/historique.json),
// comme le charge pocketbase/seed/seed.mjs. Les tableaux de novembre-2026.ts ne sont pas modifiés.
import history from '../../../pocketbase/seed/historique.json'
import type { InvestmentSnapshotRecord, TransactionRecord } from '../../types/pocketbase'
import * as nov from './novembre-2026'

type T = Pick<TransactionRecord, 'id' | 'category' | 'date' | 'amount' | 'label' | 'created'>
type S = Pick<InvestmentSnapshotRecord, 'category' | 'date' | 'value'>

export const expected = history.expected
export const groups = nov.groups
export const categories = nov.categories.map((c) => ({ ...c, goal: (history.goals as Record<string, number>)[c.name] ?? 0 }))
export const budgets = [...nov.budgets]
export const transactions: T[] = nov.transactions.map((t) => ({ ...t, created: '' }))
export const snapshots: S[] = history.snapshots.map((s) => ({ category: nov.cat(s.category), date: `${s.date} 12:00:00.000Z`, value: s.value }))

let n = 0
const tx = (category: string, day: string, amount: number, label: string) =>
  transactions.push({ id: `h${++n}`, category, date: `${day} 12:00:00.000Z`, amount, label, created: '' })

for (const h of history.months) {
  for (const b of nov.budgets) budgets.push({ ...b, id: `${b.id}-${h.month}`, month: h.month })
  for (const [name, amount] of Object.entries(h.amounts)) tx(nov.cat(name), `${h.month}-15`, amount, name)
}
const r = history.reprise
let repris = 0
for (const [name, amount] of Object.entries(r.amounts)) {
  tx(nov.cat(name), `${r.month}-01`, amount, r.label)
  repris += amount
}
tx(nov.cat(r.income), `${r.month}-01`, repris, r.label)

export const data = { groups, categories, transactions, budgets, snapshots }
export const cat = nov.cat
