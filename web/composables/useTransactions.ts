import type { TransactionRecord } from '~/types/pocketbase'
import { balanceEffect, kindByCategory } from '~/utils/budget'
import { dateDay, monthName, monthOfDate, toPbDate } from '~/utils/dates'
import { formatEur } from '~/utils/money'
import { sameDayNextMonth, transactionsOfMonth } from '~/utils/transactions'

/** Panneau d'édition (Drawer) : création sur bureau, modification partout. */
export interface EditorState {
  open: boolean
  mode: 'create' | 'edit'
  id: string | null
  /** Création : catégorie déjà choisie (saisie depuis une cellule Réel du budget). */
  category: string | null
}

export function useTransactionEditor() {
  const editor = useState<EditorState>('tx-editor', () => ({ open: false, mode: 'create', id: null, category: null }))
  return {
    editor,
    openCreate: (category: string | null = null) => { editor.value = { open: true, mode: 'create', id: null, category } },
    openEdit: (id: string) => { editor.value = { open: true, mode: 'edit', id, category: null } },
    close: () => { editor.value = { ...editor.value, open: false } },
  }
}

export interface DraftPayload {
  category: string
  day: string
  amount: number
  label: string
  /** Retrait d'un support d'épargne. */
  withdrawal: boolean
  unplanned: boolean
}

/**
 * Actions sur les opérations, chacune confirmée par une notification qui propose « Annuler »
 * (et annulable par Ctrl Z).
 */
export function useTransactionActions() {
  const finance = useFinance()
  const { done } = useUndo()
  const { error } = useToast()
  const { startDay } = useMonth()

  const kinds = computed(() => kindByCategory(finance.state.value.groups, finance.state.value.categories))
  const categoryName = (id: string) => finance.state.value.categories.find((c) => c.id === id)?.name ?? 'Catégorie supprimée'

  /** « −54,30 € · Alimentation » */
  function describe(t: Pick<TransactionRecord, 'amount' | 'category'> & Partial<Pick<TransactionRecord, 'withdrawal'>>) {
    const signed = balanceEffect(kinds.value[t.category], t)
    return `${formatEur(signed, { signed: true })} · ${t.withdrawal ? 'Retrait · ' : ''}${categoryName(t.category)}`
  }

  /** Numéro de ligne d'une opération dans la grille de son mois. */
  function rowOf(id: string) {
    const t = finance.state.value.transactions.find((x) => x.id === id)
    if (!t) return 0
    return transactionsOfMonth(finance.state.value.transactions, monthOfDate(t.date, startDay.value), startDay.value).findIndex((x) => x.id === id) + 1
  }

  function fail(err: unknown, what: string) {
    console.error(err)
    error(`${what} a échoué. Vérifiez votre connexion, puis réessayez. Votre saisie est conservée.`)
  }

  async function create(p: DraftPayload) {
    try {
      const rec = await finance.createTransaction({ category: p.category, date: toPbDate(p.day), amount: p.amount, label: p.label.trim(), note: '', source: 'manual', withdrawal: p.withdrawal, unplanned: p.unplanned })
      done(`Ajouté en ligne ${rowOf(rec.id)} : ${describe(rec)}`, async () => { await finance.deleteTransactions([rec.id]) }, 'Ajout annulé.')
      return rec
    } catch (err) {
      fail(err, 'L’enregistrement')
      return null
    }
  }

  async function update(id: string, p: DraftPayload) {
    const before = finance.state.value.transactions.find((t) => t.id === id)
    if (!before) return null
    const previous = { category: before.category, date: before.date, amount: before.amount, label: before.label, withdrawal: before.withdrawal, unplanned: before.unplanned }
    try {
      const rec = await finance.updateTransaction(id, { category: p.category, date: toPbDate(p.day), amount: p.amount, label: p.label.trim(), withdrawal: p.withdrawal, unplanned: p.unplanned })
      done(`Modifié en ligne ${rowOf(id)} : ${describe(rec)}`, async () => { await finance.updateTransaction(id, previous) }, 'Modification annulée.')
      return rec
    } catch (err) {
      fail(err, 'La modification')
      return null
    }
  }

  async function remove(ids: string[]) {
    try {
      const removed = await finance.deleteTransactions(ids)
      const text = removed.length === 1 ? `Supprimé : ${describe(removed[0]!)}` : `${removed.length} opérations supprimées`
      done(text, () => finance.restoreTransactions(removed), removed.length === 1 ? 'Suppression annulée.' : 'Opérations restaurées.')
      return true
    } catch (err) {
      fail(err, 'La suppression')
      return false
    }
  }

  async function duplicate(id: string) {
    const t = finance.state.value.transactions.find((x) => x.id === id)
    if (!t) return null
    try {
      const rec = await finance.createTransaction({ category: t.category, date: t.date, amount: t.amount, label: t.label, note: t.note, source: 'manual', withdrawal: t.withdrawal, unplanned: t.unplanned })
      done(`Dupliqué en ligne ${rowOf(rec.id)} : ${describe(rec)}`, async () => { await finance.deleteTransactions([rec.id]) }, 'Duplication annulée.')
      return rec
    } catch (err) {
      fail(err, 'La duplication')
      return null
    }
  }

  async function moveToNextMonth(id: string) {
    const t = finance.state.value.transactions.find((x) => x.id === id)
    if (!t) return null
    const date = toPbDate(sameDayNextMonth(dateDay(t.date)))
    try {
      const rec = await finance.updateTransaction(id, { date })
      done(`Déplacé en ${monthName(monthOfDate(date, startDay.value))} : ${describe(rec)}`, async () => { await finance.updateTransaction(id, { date: t.date }) }, 'Déplacement annulé.')
      return rec
    } catch (err) {
      fail(err, 'Le déplacement')
      return null
    }
  }

  return { create, update, remove, duplicate, moveToNextMonth, describe, rowOf }
}
