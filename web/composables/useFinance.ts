import type { RecordSubscription } from 'pocketbase'
import type {
  BudgetRecord, CategoryGroupRecord, CategoryRecord, CollectionName, Collections, TransactionRecord,
} from '~/types/pocketbase'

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
}

type ListKey = 'groups' | 'categories' | 'transactions' | 'budgets'
const COLLECTIONS: Record<ListKey, CollectionName> = {
  groups: 'category_groups',
  categories: 'categories',
  transactions: 'transactions',
  budgets: 'budgets',
}

let loading: Promise<void> | null = null
let unsubscribers: (() => Promise<void>)[] = []

export type NewTransaction = Pick<TransactionRecord, 'category' | 'date' | 'amount' | 'label' | 'note' | 'source'>

export function useFinance() {
  const pb = usePocketBase()
  const state = useState<FinanceState>('finance', () => ({
    status: 'idle', error: '', groups: [], categories: [], transactions: [], budgets: [],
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
      })
      unsubscribers.push(unsub)
    }
  }

  async function doLoad() {
    state.value.status = 'loading'
    state.value.error = ''
    try {
      const [groups, categories, transactions, budgets] = await Promise.all([
        pb.collection('category_groups').getFullList({ sort: 'order' }),
        pb.collection('categories').getFullList({ sort: 'order' }),
        pb.collection('transactions').getFullList({ sort: '-date,-created', batch: 1000 }),
        pb.collection('budgets').getFullList({ batch: 1000 }),
      ])
      Object.assign(state.value, { groups, categories, transactions, budgets, status: 'ready' })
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
    Object.assign(state.value, { status: 'idle', error: '', groups: [], categories: [], transactions: [], budgets: [] })
  }

  const userId = () => pb.authStore.record!.id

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
        label: t.label, note: t.note, source: t.source,
      })
    }
    const results = await batch.send()
    for (const r of results) apply('transactions', 'create', r.body as TransactionRecord)
  }

  return {
    state,
    load,
    reset,
    createTransaction,
    updateTransaction,
    deleteTransactions,
    restoreTransactions,
  }
}
