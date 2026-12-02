import type { RecordSubscription } from 'pocketbase'
import type {
  BudgetRecord, CategoryGroupRecord, CategoryRecord, CollectionName, Collections, InvestmentSnapshotRecord, TransactionRecord,
} from '~/types/pocketbase'
import type { ImportPlan } from '~/utils/import'

/**
 * Données de l'utilisateur, chargées une fois puis tenues à jour en temps réel :
 * une opération saisie sur le téléphone apparaît aussitôt sur l'ordinateur.
 * Pour un usage personnel (quelques milliers d'opérations), tout tient en mémoire.
 */
interface FinanceState {
  status: 'idle' | 'loading' | 'ready' | 'error'
  error: string
  groups: CategoryGroupRecord[]
  categories: CategoryRecord[]
  transactions: TransactionRecord[]
  budgets: BudgetRecord[]
  snapshots: InvestmentSnapshotRecord[]
  /** Heure (ms) des dernières données reçues du serveur : chargement ou événement temps réel. */
  syncedAt: number | null
}

type ListKey = 'groups' | 'categories' | 'transactions' | 'budgets' | 'snapshots'
const COLLECTIONS: Record<ListKey, CollectionName> = {
  groups: 'category_groups',
  categories: 'categories',
  transactions: 'transactions',
  budgets: 'budgets',
  snapshots: 'investment_snapshots',
}

let loading: Promise<void> | null = null
let unsubscribers: (() => Promise<void>)[] = []

export type NewTransaction = Pick<TransactionRecord, 'category' | 'date' | 'amount' | 'label' | 'note' | 'source'> & Partial<Pick<TransactionRecord, 'withdrawal' | 'unplanned'>>
export type NewCategory = Pick<CategoryRecord, 'group' | 'name' | 'color' | 'order'>
export type CategoryChanges = Partial<Pick<CategoryRecord, 'name' | 'color' | 'order' | 'archived' | 'goal'>>

/** Écritures de prévus, envoyées en un seul lot (tout ou rien). */
export interface BudgetWrites {
  create?: { category: string, month: string, amount: number }[]
  update?: { id: string, amount: number }[]
  delete?: string[]
}

export function useFinance() {
  const pb = usePocketBase()
  const state = useState<FinanceState>('finance', () => ({
    status: 'idle', error: '', groups: [], categories: [], transactions: [], budgets: [], snapshots: [], syncedAt: null,
  }))

  /** Applique un événement temps réel (ou le résultat d'une écriture locale) à une liste. */
  function apply<K extends ListKey>(key: K, action: 'create' | 'update' | 'delete', record: FinanceState[K][number]) {
    const list = state.value[key] as FinanceState[K][number][]
    const i = list.findIndex((r) => r.id === record.id)
    if (action === 'delete') {
      if (i >= 0) list.splice(i, 1)
    } else if (i >= 0) {
      list.splice(i, 1, record)
    } else {
      list.push(record)
    }
  }

  async function subscribeAll() {
    for (const key of Object.keys(COLLECTIONS) as ListKey[]) {
      const unsub = await pb.collection(COLLECTIONS[key]).subscribe('*', (e: RecordSubscription<Collections[CollectionName]>) => {
        apply(key, e.action as 'create' | 'update' | 'delete', e.record as never)
        state.value.syncedAt = Date.now()
      })
      unsubscribers.push(unsub)
    }
  }

  async function doLoad() {
    state.value.status = 'loading'
    state.value.error = ''
    try {
      const [groups, categories, transactions, budgets, snapshots] = await Promise.all([
        pb.collection('category_groups').getFullList({ sort: 'order' }),
        pb.collection('categories').getFullList({ sort: 'order' }),
        pb.collection('transactions').getFullList({ sort: '-date,-created', batch: 1000 }),
        pb.collection('budgets').getFullList({ batch: 1000 }),
        pb.collection('investment_snapshots').getFullList({ sort: 'date', batch: 1000 }),
      ])
      Object.assign(state.value, { groups, categories, transactions, budgets, snapshots, syncedAt: Date.now(), status: 'ready' })
      subscribeAll().catch((err) => console.error('Synchronisation en temps réel impossible', err))
    } catch (err) {
      state.value.status = 'error'
      state.value.error = 'Impossible de charger vos données. Vérifiez votre connexion, puis réessayez.'
      console.error(err)
    }
  }

  /** Charge les données (une seule fois, même si plusieurs écrans le demandent). */
  function load(force = false) {
    if (force || state.value.status === 'idle' || state.value.status === 'error') loading = doLoad()
    return loading ?? Promise.resolve()
  }

  /** À la déconnexion : oublie les données et les abonnements. */
  function reset() {
    for (const u of unsubscribers) u().catch(() => {})
    unsubscribers = []
    loading = null
    Object.assign(state.value, { status: 'idle', error: '', groups: [], categories: [], transactions: [], budgets: [], snapshots: [], syncedAt: null })
  }

  const userId = () => pb.authStore.record!.id

  type Batch = ReturnType<typeof pb.createBatch>
  /** Envoie des écritures par lots de 200 au plus (limite du serveur), dans l'ordre ; renvoie tous les résultats. */
  async function sendInChunks(ops: ((b: Batch) => void)[]) {
    const results: { status: number, body: unknown }[] = []
    for (let i = 0; i < ops.length; i += 200) {
      const batch = pb.createBatch()
      for (const op of ops.slice(i, i + 200)) op(batch)
      results.push(...await batch.send())
    }
    return results
  }

  async function createTransaction(data: NewTransaction, id?: string) {
    const rec = await pb.collection('transactions').create({ ...data, user: userId(), ...(id ? { id } : {}) })
    apply('transactions', 'create', rec)
    return rec
  }

  async function updateTransaction(id: string, data: Partial<NewTransaction>) {
    const rec = await pb.collection('transactions').update(id, data)
    apply('transactions', 'update', rec)
    return rec
  }

  /** Supprime des opérations et renvoie leur copie, pour pouvoir les restaurer (Annuler). */
  async function deleteTransactions(ids: string[]) {
    const removed = state.value.transactions.filter((t) => ids.includes(t.id)).map((t) => ({ ...t }))
    const batch = pb.createBatch()
    for (const id of ids) batch.collection('transactions').delete(id)
    await batch.send()
    for (const t of removed) apply('transactions', 'delete', t)
    return removed
  }

  /** Recrée des opérations supprimées, avec leur identifiant d'origine. */
  async function restoreTransactions(records: TransactionRecord[]) {
    const batch = pb.createBatch()
    for (const t of records) {
      batch.collection('transactions').create({
        id: t.id, user: userId(), category: t.category, date: t.date, amount: t.amount,
        label: t.label, note: t.note, source: t.source, withdrawal: t.withdrawal, unplanned: t.unplanned,
      })
    }
    const results = await batch.send()
    for (const r of results) apply('transactions', 'create', r.body as TransactionRecord)
  }

  /** Prévus : créations, modifications et suppressions en un seul lot. */
  async function writeBudgets(w: BudgetWrites) {
    const batch = pb.createBatch()
    for (const b of w.create ?? []) batch.collection('budgets').create({ ...b, user: userId() })
    for (const b of w.update ?? []) batch.collection('budgets').update(b.id, { amount: b.amount })
    for (const id of w.delete ?? []) batch.collection('budgets').delete(id)
    const results = await batch.send()
    const written = results.map((r) => r.body as BudgetRecord | null).filter((r): r is BudgetRecord => !!r && 'id' in r)
    for (const r of written) apply('budgets', 'update', r)
    for (const id of w.delete ?? []) {
      const b = state.value.budgets.find((x) => x.id === id)
      if (b) apply('budgets', 'delete', b)
    }
    return written
  }

  async function createCategory(data: NewCategory) {
    const rec = await pb.collection('categories').create({ ...data, archived: false, goal: 0, user: userId() })
    apply('categories', 'create', rec)
    return rec
  }

  /** Modifie une ou plusieurs lignes en un seul lot (renommage, couleur, ordre, archivage). */
  async function updateCategories(changes: { id: string, data: CategoryChanges }[]) {
    if (!changes.length) return []
    const batch = pb.createBatch()
    for (const c of changes) batch.collection('categories').update(c.id, c.data)
    const results = await batch.send()
    const recs = results.map((r) => r.body as CategoryRecord)
    for (const r of recs) apply('categories', 'update', r)
    return recs
  }

  /**
   * Relevé de valeur d'un support (page Épargne) : met à jour le relevé du même jour s'il existe,
   * sinon en crée un. L'objectif du support est modifié dans le même lot (tout ou rien).
   */
  async function saveValuation(input: { category: string, date: string, value: number, goal?: number }) {
    const existing = state.value.snapshots.find((s) => s.category === input.category && s.date.slice(0, 10) === input.date.slice(0, 10))
    const batch = pb.createBatch()
    if (existing) batch.collection('investment_snapshots').update(existing.id, { value: input.value })
    else batch.collection('investment_snapshots').create({ user: userId(), category: input.category, date: input.date, value: input.value })
    if (input.goal !== undefined) batch.collection('categories').update(input.category, { goal: input.goal })
    const [snap, cat] = await batch.send()
    apply('snapshots', existing ? 'update' : 'create', snap!.body as InvestmentSnapshotRecord)
    if (cat) apply('categories', 'update', cat.body as CategoryRecord)
  }

  /**
   * Import du fichier Excel : groupes, lignes, opérations remplacées, prévus, opérations de synthèse,
   * dans cet ordre. Envoyé par lots de 200 écritures au plus (limite du serveur) : chaque lot est
   * tout ou rien, et l'import est rejouable si un lot échoue en route.
   */
  async function runImport(plan: ImportPlan, onProgress?: (done: number, total: number) => void) {
    type Op = { key: ListKey, action: 'create' | 'update' | 'delete', id?: string, data?: Record<string, unknown> }
    const user = userId()
    const ops: Op[] = [
      ...plan.groups.map((g): Op => ({ key: 'groups', action: 'create', data: { ...g, user } })),
      ...plan.categories.map((c): Op => ({ key: 'categories', action: 'create', data: { ...c, archived: false, goal: 0, user } })),
      ...plan.transactions.delete.map((id): Op => ({ key: 'transactions', action: 'delete', id })),
      ...plan.budgets.update.map((b): Op => ({ key: 'budgets', action: 'update', id: b.id, data: { amount: b.amount } })),
      ...plan.budgets.create.map((b): Op => ({ key: 'budgets', action: 'create', data: { ...b, user } })),
      ...plan.transactions.create.map((t): Op => ({ key: 'transactions', action: 'create', data: { ...t, user } })),
    ]
    const SIZE = 200
    for (let i = 0; i < ops.length; i += SIZE) {
      const chunk = ops.slice(i, i + SIZE)
      const batch = pb.createBatch()
      for (const op of chunk) {
        const col = batch.collection(COLLECTIONS[op.key])
        if (op.action === 'create') col.create(op.data!)
        else if (op.action === 'update') col.update(op.id!, op.data!)
        else col.delete(op.id!)
      }
      const results = await batch.send()
      chunk.forEach((op, k) => {
        if (op.action === 'delete') {
          const rec = (state.value[op.key] as { id: string }[]).find((r) => r.id === op.id)
          if (rec) apply(op.key, 'delete', rec as never)
        } else {
          apply(op.key, op.action, results[k]!.body as never)
        }
      })
      onProgress?.(Math.min(i + SIZE, ops.length), ops.length)
    }
    state.value.syncedAt = Date.now()
  }

  async function updateGroup(id: string, data: Partial<Pick<CategoryGroupRecord, 'color' | 'name'>>) {
    const rec = await pb.collection('category_groups').update(id, data)
    apply('groups', 'update', rec)
    return rec
  }

  /**
   * Supprime une ligne avec ses opérations, ses prévus et ses relevés de valeur, en un seul lot
   * (tout ou rien). Renvoie leur copie pour pouvoir tout restaurer (Annuler).
   */
  async function deleteLine(id: string) {
    const category = state.value.categories.find((c) => c.id === id)
    if (!category) return null
    const removed = {
      category: { ...category },
      transactions: state.value.transactions.filter((t) => t.category === id).map((t) => ({ ...t })),
      budgets: state.value.budgets.filter((b) => b.category === id).map((b) => ({ ...b })),
      snapshots: state.value.snapshots.filter((s) => s.category === id).map((s) => ({ ...s })),
    }
    // Ce qui référence la ligne d'abord, la ligne en dernier ; par lots de 200 écritures (limite du serveur).
    await sendInChunks([
      ...removed.transactions.map((t) => (b: Batch) => b.collection('transactions').delete(t.id)),
      ...removed.budgets.map((x) => (b: Batch) => b.collection('budgets').delete(x.id)),
      ...removed.snapshots.map((x) => (b: Batch) => b.collection('investment_snapshots').delete(x.id)),
      (b: Batch) => b.collection('categories').delete(id),
    ])
    for (const t of removed.transactions) apply('transactions', 'delete', t)
    for (const b of removed.budgets) apply('budgets', 'delete', b)
    for (const s of removed.snapshots) apply('snapshots', 'delete', s)
    apply('categories', 'delete', category)
    return removed
  }

  /** Recrée une ligne supprimée et tout ce qui la référençait, avec les identifiants d'origine. */
  async function restoreLine(removed: NonNullable<Awaited<ReturnType<typeof deleteLine>>>) {
    const user = userId()
    const c = removed.category
    const results = await sendInChunks([
      (b: Batch) => b.collection('categories').create({ id: c.id, user, group: c.group, name: c.name, color: c.color, order: c.order, archived: c.archived, goal: c.goal }),
      ...removed.budgets.map((x) => (b: Batch) => b.collection('budgets').create({ id: x.id, user, category: x.category, month: x.month, amount: x.amount })),
      ...removed.snapshots.map((x) => (b: Batch) => b.collection('investment_snapshots').create({ id: x.id, user, category: x.category, date: x.date, value: x.value })),
      ...removed.transactions.map((t) => (b: Batch) => b.collection('transactions').create({
        id: t.id, user, category: t.category, date: t.date, amount: t.amount,
        label: t.label, note: t.note, source: t.source, withdrawal: t.withdrawal, unplanned: t.unplanned,
      })),
    ])
    const [cat, ...rest] = results.map((r) => r.body)
    apply('categories', 'create', cat as CategoryRecord)
    let k = 0
    for (const _ of removed.budgets) apply('budgets', 'create', rest[k++] as BudgetRecord)
    for (const _ of removed.snapshots) apply('snapshots', 'create', rest[k++] as InvestmentSnapshotRecord)
    for (const _ of removed.transactions) apply('transactions', 'create', rest[k++] as TransactionRecord)
  }

  async function deleteCategory(id: string) {
    await pb.collection('categories').delete(id)
    const c = state.value.categories.find((x) => x.id === id)
    if (c) apply('categories', 'delete', c)
  }

  return {
    state,
    load,
    reset,
    writeBudgets,
    createCategory,
    updateCategories,
    deleteCategory,
    updateGroup,
    deleteLine,
    restoreLine,
    saveValuation,
    runImport,
    createTransaction,
    updateTransaction,
    deleteTransactions,
    restoreTransactions,
  }
}
