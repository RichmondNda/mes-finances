import type { ChartColor } from '~/types/pocketbase'
import { moveChanges, nextOrder } from '~/utils/categories'
import { addMonths, monthName } from '~/utils/dates'
import { formatEur } from '~/utils/money'
import { copyPlanChanges } from '~/utils/sheet'

/**
 * Actions de la page Budget : prévu d'une ligne, recopie sur le mois suivant, gestion des lignes.
 * Chacune est annulable (Ctrl Z, ou le bouton « Annuler » de la notification).
 */
export function useBudgetActions() {
  const finance = useFinance()
  const { done, remember } = useUndo()
  const { error, success } = useToast()
  const { ask } = useConfirm()

  const data = finance.state
  const category = (id: string) => data.value.categories.find((c) => c.id === id)
  const groupName = (id: string) => data.value.groups.find((g) => g.id === id)?.name.toLowerCase() ?? ''

  function fail(err: unknown, what: string) {
    console.error(err)
    error(`${what} a échoué. Vérifiez votre connexion, puis réessayez.`)
  }

  /** Prévu d'une ligne pour un mois (modification dans la cellule, annulable sans notification). */
  async function setPlan(categoryId: string, month: string, amount: number) {
    const existing = data.value.budgets.find((b) => b.category === categoryId && b.month === month)
    if ((existing?.amount ?? 0) === amount) return true
    try {
      if (existing) {
        const previous = existing.amount
        await finance.writeBudgets({ update: [{ id: existing.id, amount }] })
        remember(async () => { await finance.writeBudgets({ update: [{ id: existing.id, amount: previous }] }) }, 'Prévu rétabli.')
      } else {
        const [rec] = await finance.writeBudgets({ create: [{ category: categoryId, month, amount }] })
        remember(async () => { await finance.writeBudgets({ delete: [rec!.id] }) }, 'Prévu rétabli.')
      }
      return true
    } catch (err) {
      fail(err, 'L’enregistrement du prévu')
      return false
    }
  }

  /** « Copier sur le mois suivant » : confirmation si des prévus déjà saisis vont changer. */
  async function copyToNext(month: string) {
    const to = addMonths(month, 1)
    const changes = copyPlanChanges(data.value.budgets, data.value.categories, month, to)
    const total = changes.creates.length + changes.updates.length
    if (total === 0) {
      const empty = !data.value.budgets.some((b) => b.month === month && b.amount > 0)
      success(empty ? `Aucun prévu à copier : le budget de ${monthName(month)} est vide.` : `Le budget de ${monthName(to)} est déjà identique.`)
      return
    }
    if (changes.replaced > 0) {
      const ok = await ask({
        title: `Remplacer le budget de ${monthName(to)} ?`,
        text: `${changes.replaced} ${changes.replaced > 1 ? 'prévus déjà saisis seront remplacés' : 'prévu déjà saisi sera remplacé'} par ceux de ${monthName(month)}.`,
        confirmLabel: 'Remplacer',
      })
      if (!ok) return
    }
    try {
      const created = await finance.writeBudgets({ create: changes.creates, update: changes.updates.map((u) => ({ id: u.id, amount: u.amount })) })
      const createdIds = created.filter((r) => changes.creates.some((c) => c.category === r.category && r.month === to)).map((r) => r.id)
      done(`Budget copié sur ${monthName(to)} : ${total} ${total > 1 ? 'lignes' : 'ligne'}`, async () => {
        await finance.writeBudgets({ delete: createdIds, update: changes.updates.map((u) => ({ id: u.id, amount: u.previous })) })
      }, 'Copie annulée.')
    } catch (err) {
      fail(err, 'La copie du budget')
    }
  }

  async function addLine(input: { groupId: string, name: string, color: ChartColor, plan: number, month: string }) {
    try {
      const cat = await finance.createCategory({
        group: input.groupId, name: input.name.trim(), color: input.color, order: nextOrder(data.value.categories, input.groupId),
      })
      let budgetId: string | null = null
      if (input.plan > 0) {
        const [b] = await finance.writeBudgets({ create: [{ category: cat.id, month: input.month, amount: input.plan }] })
        budgetId = b!.id
      }
      const plan = input.plan > 0 ? ` (prévu ${formatEur(input.plan)})` : ''
      done(`Ligne « ${cat.name} » ajoutée aux ${groupName(input.groupId)}${plan}`, async () => {
        // Les prévus d'abord : la ligne ne peut pas être supprimée tant qu'ils la référencent.
        const ids = data.value.budgets.filter((b) => b.category === cat.id).map((b) => b.id)
        if (budgetId && !ids.includes(budgetId)) ids.push(budgetId)
        if (ids.length) await finance.writeBudgets({ delete: ids })
        await finance.deleteCategory(cat.id)
      }, 'Ajout annulé.')
      return cat
    } catch (err) {
      fail(err, 'L’ajout de la ligne')
      return null
    }
  }

  async function editLine(id: string, next: { name: string, color: ChartColor }) {
    const c = category(id)
    if (!c) return false
    const before = { name: c.name, color: c.color }
    if (before.name === next.name.trim() && before.color === next.color) return true
    try {
      await finance.updateCategories([{ id, data: { name: next.name.trim(), color: next.color } }])
      done(`Ligne « ${next.name.trim()} » modifiée`, async () => { await finance.updateCategories([{ id, data: before }]) }, 'Modification annulée.')
      return true
    } catch (err) {
      fail(err, 'La modification de la ligne')
      return false
    }
  }

  async function move(id: string, delta: -1 | 1) {
    const changes = moveChanges(data.value.categories, id, delta)
    if (!changes.length) return
    const previous = changes.map((c) => ({ id: c.id, data: { order: category(c.id)!.order } }))
    try {
      await finance.updateCategories(changes.map((c) => ({ id: c.id, data: { order: c.order } })))
      remember(async () => { await finance.updateCategories(previous) }, 'Déplacement annulé.')
    } catch (err) {
      fail(err, 'Le déplacement de la ligne')
    }
  }

  async function setArchived(id: string, archived: boolean) {
    const c = category(id)
    if (!c) return
    try {
      await finance.updateCategories([{ id, data: { archived } }])
      const text = archived
        ? `« ${c.name} » archivée. Elle reste dans l’historique.`
        : `« ${c.name} » désarchivée : elle revient dans le budget.`
      done(text, async () => { await finance.updateCategories([{ id, data: { archived: !archived } }]) }, archived ? 'Archivage annulé.' : 'Désarchivage annulé.')
    } catch (err) {
      fail(err, archived ? 'L’archivage' : 'Le désarchivage')
    }
  }

  return { setPlan, copyToNext, addLine, editLine, move, setArchived }
}
