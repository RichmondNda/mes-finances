<script setup lang="ts">
// Opérations du mois : grille TransactionRow, comme un tableur.
// Clic : sélection (Maj : plage, Ctrl ou ⌘ : ajout) ; double-clic ou Entrée : modifier ;
// Suppr : supprimer (annulable ; confirmation au-delà d'une ligne) ; Ctrl D : dupliquer ;
// clic droit : menu contextuel. Sur un écran tactile, un appui ouvre l'édition.
import ContextMenu, { type MenuItem } from '~/components/ContextMenu.vue'
import type { TransactionRecord } from '~/types/pocketbase'
import { balanceEffect, kindByCategory, monthSummary } from '~/utils/budget'
import { monthName } from '~/utils/dates'
import { formatEur } from '~/utils/money'
import { describeRows, sensOf, shortDate, transactionsOfMonth } from '~/utils/transactions'

definePageMeta({ sheet: 'Opérations' })

const finance = useFinance()
const actions = useTransactionActions()
const { openEdit } = useTransactionEditor()
const { openQuickAdd } = useQuickAdd()
const { ask } = useConfirm()
const { month, label, startDay } = useMonth()
const { setFormula, clearFormula } = useFormula()

const data = finance.state
const rows = computed(() => transactionsOfMonth(data.value.transactions, month.value, startDay.value))
const kinds = computed(() => kindByCategory(data.value.groups, data.value.categories))
const categoryById = computed(() => new Map(data.value.categories.map((c) => [c.id, c])))

const selected = ref<Set<string>>(new Set())
const cursor = ref<string | null>(null)
const anchor = ref<string | null>(null)
const rowEls = ref<Record<string, HTMLTableRowElement>>({})

const isIn = (t: TransactionRecord) => sensOf(kinds.value[t.category] ?? 'variable') === 'in'
// Effet sur le solde disponible : un retrait d'épargne revient en « + », sans passer en couleur de revenu.
const signed = (t: TransactionRecord) => balanceEffect(kinds.value[t.category], t)
const rowNumber = (id: string) => rows.value.findIndex((r) => r.id === id) + 1

// Changement de mois : la sélection repart de zéro.
watch(month, () => select([]))
// Lignes supprimées (ici ou sur un autre appareil) : elles quittent la sélection.
watch(rows, (list) => {
  const ids = new Set(list.map((r) => r.id))
  const kept = [...selected.value].filter((id) => ids.has(id))
  if (kept.length !== selected.value.size) select(kept, cursor.value && ids.has(cursor.value) ? cursor.value : kept[0] ?? null)
})

function select(ids: string[], at: string | null = ids[0] ?? null) {
  selected.value = new Set(ids)
  cursor.value = at
  if (!ids.length) anchor.value = null
  updateFormula()
}

function focusRow(id: string | null) {
  if (id) nextTick(() => rowEls.value[id]?.focus())
}

function onRowClick(e: MouseEvent, t: TransactionRecord) {
  if ((e as PointerEvent).pointerType === 'touch') return openEdit(t.id)
  if (e.shiftKey && anchor.value) {
    const a = rowNumber(anchor.value) - 1
    const b = rowNumber(t.id) - 1
    select(rows.value.slice(Math.min(a, b), Math.max(a, b) + 1).map((r) => r.id), t.id)
  } else if (e.ctrlKey || e.metaKey) {
    const next = new Set(selected.value)
    if (next.has(t.id)) next.delete(t.id)
    else next.add(t.id)
    anchor.value = t.id
    select([...next], t.id)
  } else {
    anchor.value = t.id
    select([t.id], t.id)
  }
}

function move(delta: number, extend: boolean) {
  if (!rows.value.length) return
  const from = cursor.value ? rowNumber(cursor.value) - 1 : -1
  const to = Math.max(0, Math.min(rows.value.length - 1, from + delta))
  const id = rows.value[to]!.id
  if (extend && anchor.value) {
    const a = rowNumber(anchor.value) - 1
    select(rows.value.slice(Math.min(a, to), Math.max(a, to) + 1).map((r) => r.id), id)
  } else {
    anchor.value = id
    select([id], id)
  }
  focusRow(id)
}

async function removeSelection() {
  const ids = rows.value.filter((r) => selected.value.has(r.id)).map((r) => r.id)
  if (!ids.length) return
  if (ids.length > 1) {
    const total = rows.value.filter((r) => selected.value.has(r.id)).reduce((s, r) => s + signed(r), 0)
    const ok = await ask({
      title: `Supprimer ${ids.length} opérations ?`,
      text: `${describeRows(ids.map(rowNumber)).replace(/^l/, 'L')} (${formatEur(total, { signed: true })} au total) seront retirées de ${monthName(month.value)}. Le budget et le solde seront recalculés.`,
      confirmLabel: `Supprimer ${ids.length} opérations`,
      danger: true,
    })
    if (!ok) return
  }
  const next = rows.value[Math.min(rows.value.length - 1, rowNumber(ids.at(-1)!))]
  if (await actions.remove(ids)) {
    const keep = next && !ids.includes(next.id) ? next.id : null
    select(keep ? [keep] : [], keep)
    focusRow(keep)
  }
}

function onKeydown(e: KeyboardEvent) {
  if (menu.value.open) return
  const one = cursor.value
  if (e.key === 'ArrowDown') move(1, e.shiftKey)
  else if (e.key === 'ArrowUp') move(-1, e.shiftKey)
  else if (e.key === 'Home') move(-rows.value.length, e.shiftKey)
  else if (e.key === 'End') move(rows.value.length, e.shiftKey)
  else if (e.key === 'Enter' && one) openEdit(one)
  else if (e.key === 'Delete' || e.key === 'Backspace') removeSelection()
  else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd' && one) actions.duplicate(one)
  else if (e.key === 'Escape' && selected.value.size) select([])
  else if (e.key === 'ContextMenu' && one) {
    const r = rowEls.value[one]!.getBoundingClientRect()
    openMenu(r.left + 48, r.bottom)
  } else return
  e.preventDefault()
  e.stopPropagation()
}

// Menu contextuel
const menu = ref({ open: false, x: 0, y: 0 })
const menuItems = computed<MenuItem[]>(() => {
  const n = selected.value.size
  const del: MenuItem = { id: 'delete', label: n > 1 ? `Supprimer ${n} opérations` : 'Supprimer', icon: 'trash', kbd: 'Suppr', danger: true }
  if (n > 1) return [del]
  return [
    { id: 'edit', label: 'Modifier', icon: 'edit', kbd: 'Entrée' },
    { id: 'duplicate', label: 'Dupliquer', icon: 'copy', kbd: 'Ctrl D' },
    { id: 'next-month', label: 'Déplacer au mois suivant', icon: 'calendar' },
    del,
  ]
})
const menuLabel = computed(() => (selected.value.size > 1 ? `${selected.value.size} lignes` : `Ligne ${cursor.value ? rowNumber(cursor.value) : ''}`))

function openMenu(x: number, y: number) {
  menu.value = { open: true, x, y }
}
function onContextMenu(e: MouseEvent, t: TransactionRecord) {
  e.preventDefault()
  if (!selected.value.has(t.id)) {
    anchor.value = t.id
    select([t.id], t.id)
  }
  openMenu(e.clientX, e.clientY)
}
function closeMenu() {
  menu.value.open = false
  focusRow(cursor.value)
}
async function onMenu(id: string) {
  const one = cursor.value
  closeMenu()
  if (id === 'delete') return removeSelection()
  if (!one) return
  if (id === 'edit') openEdit(one)
  else if (id === 'duplicate') actions.duplicate(one)
  else if (id === 'next-month') actions.moveToNextMonth(one)
}

// Barre de formule : la sélection, ou le solde du mois.
function updateFormula() {
  const sel = rows.value.filter((r) => selected.value.has(r.id))
  if (sel.length === 1) {
    const t = sel[0]!
    setFormula({
      name: `D${rowNumber(t.id)}`,
      parts: [`= ${formatEur(signed(t), { signed: true })} · ${t.withdrawal ? 'retrait · ' : ''}`, { term: categoryById.value.get(t.category)?.name ?? 'Catégorie supprimée' }, ` · ${t.label || 'sans libellé'} · ${shortDate(t.date)}${t.unplanned ? ' · imprévu' : ''}`],
    })
  } else if (sel.length > 1) {
    const total = sel.reduce((s, t) => s + signed(t), 0)
    setFormula({ name: `${sel.length} lignes`, parts: [`= SOMME(sélection) · ${sel.length} opérations = ${formatEur(total, { signed: true })}`] })
  } else {
    const s = monthSummary(data.value, month.value, startDay.value)
    const n = (c: number) => formatEur(c).replace(/ €$/, '')
    setFormula({ name: 'Solde', parts: ['= ', { term: 'Revenus' }, ` ${n(s.income)} − `, { term: 'Dépenses' }, ` ${n(s.expenses)} − `, { term: 'Épargne' }, ` ${n(s.saving)} = ${formatEur(s.balance)}`] })
  }
}
watch([rows, () => data.value.status], updateFormula, { immediate: true })
onBeforeUnmount(clearFormula)

const status = computed(() => data.value.status)
</script>

<template>
  <div class="pagehead">
    <div class="ops__head">
      <h1 class="pagetitle">Opérations</h1>
      <span class="pagesub">{{ status === 'ready' ? `${rows.length} ${rows.length > 1 ? 'opérations' : 'opération'} · ${label}` : label }}</span>
    </div>
  </div>

  <section class="mf-sheet">
    <div class="mf-sheet__title">
      <span>Opérations · {{ monthName(month) }}</span>
      <span v-if="selected.size > 1" class="mf-badge mf-badge--brand">{{ selected.size }} lignes sélectionnées</span>
    </div>

    <div v-if="status === 'error'" class="mf-row ops__error" role="alert">
      <span class="mf-field__help mf-field__help--error">{{ data.error }}</span>
      <button type="button" class="mf-btn mf-btn--secondary" @click="finance.load(true)">Réessayer</button>
    </div>

    <EmptyState
      v-else-if="status === 'ready' && rows.length === 0"
      :title="`Aucune opération en ${monthName(month)}`"
      text="Ajoutez votre première dépense ou importez votre fichier Excel pour reprendre l'historique."
    >
      <button type="button" class="mf-btn mf-btn--primary" @click="openQuickAdd">Ajouter une opération</button>
      <NuxtLink to="/import" class="mf-btn mf-btn--secondary linkbtn">Importer un .xlsx</NuxtLink>
    </EmptyState>

    <div v-else class="mf-scroll">
      <table class="mf-grid mf-grid--sticky" role="grid" aria-multiselectable="true" :aria-label="`Opérations de ${monthName(month)}`" :aria-busy="status !== 'ready' ? 'true' : undefined">
        <thead>
          <tr>
            <th class="mf-rownum" scope="col"><span class="visually-hidden">Ligne</span></th>
            <th scope="col">Date</th>
            <th scope="col" class="mf-sticky-col">Libellé</th>
            <th scope="col">Catégorie</th>
            <th scope="col" class="mf-amt">Montant</th>
          </tr>
        </thead>
        <tbody v-if="status !== 'ready'">
          <tr v-for="i in 6" :key="i">
            <td class="mf-rownum">{{ i }}</td>
            <td><span class="mf-skel ops__skel--short" /></td>
            <td class="mf-sticky-col"><span class="mf-skel" /></td>
            <td><span class="mf-skel" /></td>
            <td class="mf-amt"><span class="mf-skel ops__skel--amount" /></td>
          </tr>
        </tbody>
        <tbody v-else @keydown="onKeydown">
          <tr
            v-for="(t, i) in rows"
            :key="t.id"
            :ref="(el) => { if (el) rowEls[t.id] = el as HTMLTableRowElement; else delete rowEls[t.id] }"
            :tabindex="(cursor ?? rows[0]?.id) === t.id ? 0 : -1"
            :aria-selected="selected.has(t.id) ? 'true' : 'false'"
            class="ops__row"
            @click="onRowClick($event, t)"
            @dblclick="openEdit(t.id)"
            @contextmenu="onContextMenu($event, t)"
          >
            <td class="mf-rownum" :class="{ 'mf-active': selected.has(t.id) }">{{ i + 1 }}</td>
            <td class="mf-num mf-muted">{{ shortDate(t.date) }}</td>
            <td class="mf-sticky-col">
              <span class="ops__label">{{ t.label || '—' }}<span v-if="t.withdrawal" class="mf-badge">Retrait</span><span v-if="t.unplanned" class="mf-badge mf-badge--warning">Imprévu</span></span>
            </td>
            <td>
              <span class="mf-cat">
                <span class="mf-cat__dot" :style="{ background: `var(--${categoryById.get(t.category)?.color ?? 'chart-8'})` }" />{{ categoryById.get(t.category)?.name ?? 'Catégorie supprimée' }}
              </span>
            </td>
            <td class="mf-amt mf-num" :class="{ 'mf-in': isIn(t), 'mf-cell--selected': cursor === t.id }">{{ formatEur(signed(t), { signed: true }) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>

  <ContextMenu :open="menu.open" :x="menu.x" :y="menu.y" :label="menuLabel" :items="menuItems" @select="onMenu" @close="closeMenu" />
</template>

<style scoped>
.ops__head { display: flex; flex-direction: column; gap: var(--space-1); }
.ops__error { justify-content: space-between; }
.ops__row { cursor: default; }
.ops__label { display: inline-flex; align-items: center; gap: var(--space-2); }
.ops__row:focus { outline: none; }
.ops__row:focus-visible td:first-child { outline: 2px solid var(--focus-ring); outline-offset: -2px; }
.ops__skel--short { width: var(--space-12); }
.ops__skel--amount { width: calc(2 * var(--space-12)); margin-left: auto; }
.visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
</style>
