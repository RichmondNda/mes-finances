<script setup lang="ts">
// Feuille Budget (maquette Budget.dc.html) : grille groupée prévu / réel / écart / consommé,
// prévu modifiable dans la cellule, formule de la cellule sélectionnée, « À surveiller »,
// recopie sur le mois suivant, gestion des lignes (ajout, modification, ordre, archivage, suppression)
// et couleur des groupes (bande à gauche, en-tête et total teintés).
//
// Clavier : flèches (cellule), Entrée, F2 ou double-clic (modifier le prévu ou le réel ; un chiffre tapé
// commence la saisie ; le réel tapé est le nouveau total, la différence devient une opération « Ajustement »),
// Entrée (valider et descendre), Tab (valider et passer à droite), Échap (annuler), Suppr (prévu à zéro),
// Alt + flèches (monter ou descendre la ligne), Maj + F10 ou touche Menu (menu de la ligne).
import CategoryDialog, { type CategoryDialogRequest } from '~/components/CategoryDialog.vue'
import GroupColorDialog, { type GroupColorRequest } from '~/components/GroupColorDialog.vue'
import ContextMenu, { type MenuItem } from '~/components/ContextMenu.vue'
import type { ChartColor } from '~/types/pocketbase'
import { groupColor, suggestColor } from '~/utils/categories'
import { addMonths, monthName } from '~/utils/dates'
import { kindByCategory, unplannedSummary } from '~/utils/budget'
import { formatEur, formatEurInput, parseEur } from '~/utils/money'
import { budgetSheet, watchList, type SheetRow } from '~/utils/sheet'
import { MAX_AMOUNT } from '~/utils/transactions'

definePageMeta({ sheet: 'Budget', month: 'future' })

const finance = useFinance()
const actions = useBudgetActions()
const { month, startDay } = useMonth()
const { setFormula, clearFormula } = useFormula()
const { error: toastError } = useToast()

const data = finance.state
const status = computed(() => data.value.status)
const sheet = computed(() => budgetSheet(data.value, month.value, startDay.value))
const nextMonth = computed(() => addMonths(month.value, 1))
const watch_ = computed(() => watchList(sheet.value, month.value, data.value.transactions, new Date(), startDay.value))
const unplanned = computed(() => unplannedSummary(
  data.value.transactions, kindByCategory(data.value.groups, data.value.categories), month.value, startDay.value))
const { openQuickAddFor } = useQuickAdd()

// Affichage : prévu et réel, prévu seul, écarts (lignes dont le réel s'écarte du prévu).
type View = 'both' | 'plan' | 'gaps'
const view = ref<View>('both')
const VIEWS = [
  { value: 'both' as View, label: 'Prévu et réel' },
  { value: 'plan' as View, label: 'Prévu seul' },
  { value: 'gaps' as View, label: 'Écarts' },
]
const showReal = computed(() => view.value !== 'plan')
const showConsumed = computed(() => view.value === 'both')
const columns = computed(() => 3 + (showReal.value ? 2 : 0) + (showConsumed.value ? 1 : 0))

/** Lignes affichées ; les numéros restent ceux de la feuille complète, comme un filtre de tableur. */
const rows = computed<SheetRow[]>(() => {
  if (view.value !== 'gaps') return sheet.value.rows
  const kept = sheet.value.rows.filter((r) => r.type !== 'line' || r.gap !== 0)
  return kept.filter((r, i) => r.type !== 'group' || kept[i + 1]?.type === 'line')
})

// Sélection : une cellule (ligne, colonne Prévu ou Réel), repérée par une clé stable.
type Col = 'plan' | 'real'
const rowKey = (r: SheetRow) => (r.type === 'line' ? `line:${r.categoryId}` : r.type === 'total' ? `total:${r.groupId}` : r.type === 'balance' ? 'balance' : `group:${r.groupId}`)
const selectable = computed(() => rows.value.filter((r) => r.type !== 'group'))
const cursor = ref<{ key: string, col: Col } | null>(null)
const current = computed(() => (cursor.value ? selectable.value.find((r) => rowKey(r) === cursor.value!.key) ?? null : null))
const col = computed<Col>(() => (showReal.value ? cursor.value?.col ?? 'real' : 'plan'))
const cellRefs = ref<Record<string, HTMLElement>>({})
const tableEl = ref<HTMLTableElement | null>(null)

/** Cellule qui reçoit le focus au clavier (Tab) quand rien n'est sélectionné. */
const tabStop = computed(() => (current.value ? `${rowKey(current.value)}|${col.value}` : selectable.value[0] ? `${rowKey(selectable.value[0])}|${showReal.value ? 'real' : 'plan'}` : ''))

function select(key: string, c: Col, focus = true) {
  cursor.value = { key, col: c }
  if (focus) nextTick(() => cellRefs.value[`${key}|${c}`]?.focus())
}

// La ligne sélectionnée disparaît (archivée, autre mois, vue Écarts) : on oublie la sélection.
watch([selectable, month], () => {
  if (cursor.value && !current.value) cursor.value = null
})

// Édition du prévu ou du réel dans la cellule
const editing = ref<{ key: string, col: Col, categoryId: string, text: string, error: string } | null>(null)
const editInput = ref<HTMLInputElement | null>(null)

function startEdit(r: SheetRow, initial?: string, c: Col = 'plan') {
  if (r.type !== 'line') return
  const value = c === 'plan' ? r.plan : r.real
  editing.value = { key: rowKey(r), col: c, categoryId: r.categoryId, text: initial ?? (value ? formatEurInput(value) : ''), error: '' }
  nextTick(() => {
    editInput.value?.focus()
    if (initial === undefined) editInput.value?.select()
  })
}

function cancelEdit() {
  const e = editing.value
  editing.value = null
  if (e) select(e.key, e.col)
}

/** Valide la saisie ; renvoie false si le montant est invalide (la saisie reste affichée). */
async function commitEdit(): Promise<boolean> {
  const e = editing.value
  if (!e) return true
  const cents = e.text.trim() === '' ? 0 : parseEur(e.text)
  const line = sheet.value.rows.find((r) => r.type === 'line' && r.categoryId === e.categoryId) as Extract<SheetRow, { type: 'line' }> | undefined
  // Un réel négatif n'a de sens que pour l'épargne (plus de retraits que de versements).
  const negativeOk = e.col === 'real' && line?.kind === 'saving'
  if (cents === null || (cents < 0 && !negativeOk) || Math.abs(cents) > MAX_AMOUNT) {
    e.error = cents !== null && Math.abs(cents) > MAX_AMOUNT ? 'Ce montant est trop élevé.' : 'Ce montant n’est pas valide. Exemple : 120 ou 54,30.'
    toastError(e.error)
    editInput.value?.focus()
    return false
  }
  if (e.col === 'plan') {
    editing.value = null
    await actions.setPlan(e.categoryId, month.value, cents)
    return true
  }
  if (!line) return true
  const ok = await actions.setReal({ categoryId: e.categoryId, kind: line.kind, month: month.value, startDay: startDay.value, current: line.real, target: cents })
  // Baisse refusée (dépense ou revenu) : la notification l'explique, la cellule reprend sa valeur.
  if (editing.value === e) editing.value = null
  if (!ok) select(e.key, 'real')
  return ok
}

async function onEditKey(ev: KeyboardEvent) {
  ev.stopPropagation()
  if (ev.key === 'Escape') {
    ev.preventDefault()
    cancelEdit()
  } else if (ev.key === 'Enter' || ev.key === 'Tab') {
    ev.preventDefault()
    const key = editing.value!.key
    if (!(await commitEdit())) return
    if (ev.key === 'Enter') move(ev.shiftKey ? -1 : 1, key)
    else select(key, showReal.value && !ev.shiftKey ? 'real' : 'plan')
  }
}

function onEditBlur() {
  // Clic ailleurs : on valide si c'est possible, sinon la cellule reste en erreur.
  if (editing.value && !editing.value.error) commitEdit()
}

function move(delta: number, fromKey = cursor.value?.key) {
  const list = selectable.value
  if (!list.length) return
  const i = fromKey ? list.findIndex((r) => rowKey(r) === fromKey) : -1
  const next = list[Math.max(0, Math.min(list.length - 1, i < 0 ? 0 : i + delta))]!
  select(rowKey(next), col.value)
}

function onGridKey(ev: KeyboardEvent) {
  if (editing.value || menu.value.open) return
  const r = current.value
  const line = r?.type === 'line' ? r : null
  if (ev.altKey && (ev.key === 'ArrowUp' || ev.key === 'ArrowDown')) {
    if (line) actions.move(line.categoryId, ev.key === 'ArrowUp' ? -1 : 1).then(() => select(rowKey(line), col.value))
  } else if (ev.key === 'ArrowDown') move(1)
  else if (ev.key === 'ArrowUp') move(-1)
  else if (ev.key === 'Home' && ev.ctrlKey) move(-Infinity)
  else if (ev.key === 'End' && ev.ctrlKey) move(Infinity)
  else if (ev.key === 'ArrowLeft' && r) select(rowKey(r), 'plan')
  else if (ev.key === 'ArrowRight' && r && showReal.value) select(rowKey(r), 'real')
  else if ((ev.key === 'Enter' || ev.key === 'F2') && line) startEdit(line, undefined, col.value)
  else if ((ev.key === 'Delete' || ev.key === 'Backspace') && line && col.value === 'plan') actions.setPlan(line.categoryId, month.value, 0)
  else if ((ev.key === 'ContextMenu' || (ev.key === 'F10' && ev.shiftKey)) && line) {
    const rect = cellRefs.value[`${rowKey(line)}|${col.value}`]?.getBoundingClientRect()
    openMenu(line.categoryId, rect ? rect.left : 0, rect ? rect.bottom : 0)
  } else if (line && !ev.ctrlKey && !ev.metaKey && !ev.altKey && (/^[0-9,.]$/.test(ev.key) || (ev.key === '-' && col.value === 'real' && line.kind === 'saving'))) {
    startEdit(line, ev.key, col.value)
  } else return
  ev.preventDefault()
  ev.stopPropagation()
}

function onCellClick(r: SheetRow, c: Col, ev?: MouseEvent) {
  if (editing.value && editing.value.key === rowKey(r) && editing.value.col === c) return
  select(rowKey(r), c)
  // Écran tactile : un appui sur un réel ajoute directement une opération de la catégorie.
  if (c === 'real' && r.type === 'line' && (ev as PointerEvent | undefined)?.pointerType === 'touch') openQuickAddFor(r.categoryId)
}

// Barre de formule
const PLAN_COL = 'C'
const REAL_COL = 'D'
function updateFormula() {
  const r = current.value
  if (!r) {
    setFormula({ name: '', parts: ['Cliquez sur une cellule du budget pour afficher son calcul.'] })
    return
  }
  const c = col.value
  const letter = c === 'plan' ? PLAN_COL : REAL_COL
  const value = c === 'plan' ? r.plan : r.real
  const name = `${letter}${r.n}`
  const m = monthName(month.value)
  if (r.type === 'line') {
    if (c === 'plan') {
      setFormula({ name, parts: ['= ', { term: r.name }, ` prévu de ${m} = ${formatEur(value)}`] })
    } else {
      const ops = r.count === 0 ? 'aucune opération' : `${r.count} ${r.count > 1 ? 'opérations' : 'opération'}`
      setFormula({ name, parts: ['= ', { term: r.name }, ` SOMME(${r.name}, ${m}) · ${ops} = ${formatEur(value)}`] })
    }
  } else if (r.type === 'total') {
    const range = r.first <= r.last ? `${letter}${r.first}:${letter}${r.last}` : ''
    setFormula({ name, parts: ['= ', { term: r.name }, ` SOMME(${range}) = ${formatEur(value)}`] })
  } else if (r.type === 'balance') {
    const expr = r.parts.map((p, i) => `${i === 0 ? '' : ' − '}${letter}${p.n}`).join('')
    setFormula({ name, parts: ['= ', { term: r.name }, ` ${expr} = ${formatEur(value)}`] })
  }
}
watch([current, col, sheet], updateFormula, { immediate: true })
onBeforeUnmount(clearFormula)

// Cellules : classes du design system (CellStates, SheetGrid)
function realClass(r: SheetRow) {
  if (r.type === 'group') return ''
  const cls = ['mf-amt', 'mf-num']
  if (r.real === 0) cls.push('mf-zero')
  if (r.type === 'line') {
    if (r.consumption.state === 'over') cls.push('mf-cell--bad')
    else if (r.consumption.state === 'warn') cls.push('mf-cell--warn')
  }
  if (r.type === 'balance' && r.real !== 0) cls.push(r.real > 0 ? 'mf-cell--good' : 'mf-cell--bad')
  return cls
}
function gapClass(r: SheetRow) {
  if (r.type === 'group') return ''
  return ['mf-amt', 'mf-num', r.gap === 0 ? 'mf-zero' : r.type === 'line' && r.gap < 0 ? 'mf-cell--bad' : '']
}
const isSel = (r: SheetRow, c: Col) => !!current.value && rowKey(current.value) === rowKey(r) && col.value === c
const isEditing = (r: SheetRow, c: Col = 'plan') => editing.value?.key === rowKey(r) && editing.value.col === c
const signed = (v: number) => (v === 0 ? formatEur(0) : formatEur(v, { signed: true }))

// KPI
const delta = computed(() => sheet.value.balance.real - sheet.value.balance.plan)

// Menu de ligne
const menu = ref({ open: false, x: 0, y: 0, categoryId: '' })
const menuLine = computed(() => sheet.value.rows.find((r) => r.type === 'line' && r.categoryId === menu.value.categoryId) as Extract<SheetRow, { type: 'line' }> | undefined)
const menuItems = computed<MenuItem[]>(() => {
  const l = menuLine.value
  const siblings = sheet.value.rows.filter((r) => r.type === 'line' && l && r.groupId === l.groupId)
  const i = siblings.findIndex((r) => r === l)
  const items: MenuItem[] = [
    { id: 'add', label: 'Ajouter une opération', icon: 'plus' },
    { id: 'rename', label: 'Renommer', icon: 'edit' },
    { id: 'color', label: 'Changer la couleur', icon: 'palette' },
  ]
  if (i > 0) items.push({ id: 'up', label: 'Monter', icon: 'arrow-up', kbd: 'Alt ↑' })
  if (i >= 0 && i < siblings.length - 1) items.push({ id: 'down', label: 'Descendre', icon: 'arrow-down', kbd: 'Alt ↓' })
  items.push(l?.archived
    ? { id: 'unarchive', label: 'Désarchiver', icon: 'archive' }
    : { id: 'archive', label: 'Archiver', icon: 'archive', danger: true })
  return items
})

function openMenu(categoryId: string, x: number, y: number) {
  menu.value = { open: true, x, y, categoryId }
}
function onRowContext(ev: MouseEvent, r: SheetRow) {
  if (r.type !== 'line') return
  ev.preventDefault()
  select(rowKey(r), col.value, false)
  openMenu(r.categoryId, ev.clientX, ev.clientY)
}
function closeMenu() {
  menu.value.open = false
  if (cursor.value) select(cursor.value.key, col.value)
}
async function onMenu(id: string) {
  const l = menuLine.value
  closeMenu()
  if (!l) return
  if (id === 'add') openQuickAddFor(l.categoryId)
  else if (id === 'rename' || id === 'color') openEditLine(l.categoryId)
  else if (id === 'up' || id === 'down') {
    await actions.move(l.categoryId, id === 'up' ? -1 : 1)
    select(rowKey(l), col.value)
  } else if (id === 'archive' || id === 'unarchive') actions.setArchived(l.categoryId, id === 'archive')
}

// Fenêtre « Ajouter une ligne » / « Modifier la ligne »
const lineDialog = ref<CategoryDialogRequest | null>(null)
const savingLine = ref(false)
let returnFocus: HTMLElement | null = null

function openAddLine(groupId: string, ev?: Event) {
  const g = data.value.groups.find((x) => x.id === groupId)
  if (!g) return
  returnFocus = (ev?.currentTarget as HTMLElement | undefined) ?? null
  lineDialog.value = { mode: 'add', groupId, groupName: g.name, month: month.value, color: suggestColor(data.value.categories, groupId) }
}
function openEditLine(categoryId: string) {
  const c = data.value.categories.find((x) => x.id === categoryId)
  const g = c && data.value.groups.find((x) => x.id === c.group)
  if (!c || !g) return
  returnFocus = null
  lineDialog.value = { mode: 'edit', groupId: g.id, groupName: g.name, month: month.value, id: c.id, name: c.name, color: c.color }
}
function closeLineDialog() {
  lineDialog.value = null
  nextTick(() => {
    if (returnFocus) returnFocus.focus()
    else if (cursor.value) select(cursor.value.key, col.value)
  })
}
async function onLineSubmit(v: { name: string, color: ChartColor, plan: number }) {
  const r = lineDialog.value
  if (!r || savingLine.value) return
  savingLine.value = true
  if (r.mode === 'add') {
    const cat = await actions.addLine({ groupId: r.groupId, name: v.name, color: v.color, plan: v.plan, month: month.value })
    savingLine.value = false
    if (!cat) return
    lineDialog.value = null
    returnFocus = null
    nextTick(() => select(`line:${cat.id}`, 'plan'))
  } else {
    const ok = await actions.editLine(r.id!, { name: v.name, color: v.color })
    savingLine.value = false
    if (ok) closeLineDialog()
  }
}

// Fenêtre « Couleur du groupe »
const colorDialog = ref<GroupColorRequest | null>(null)
const savingColor = ref(false)
let colorReturn: HTMLElement | null = null
function openGroupColor(groupId: string, ev: Event) {
  const g = data.value.groups.find((x) => x.id === groupId)
  if (!g) return
  colorReturn = ev.currentTarget as HTMLElement
  colorDialog.value = { groupId, groupName: g.name, color: groupColor(g) }
}
function closeGroupColor() {
  colorDialog.value = null
  nextTick(() => colorReturn?.focus())
}
async function onGroupColor(color: ChartColor) {
  const r = colorDialog.value
  if (!r || savingColor.value) return
  savingColor.value = true
  const ok = await actions.setGroupColor(r.groupId, color)
  savingColor.value = false
  if (ok) closeGroupColor()
}

/** Couleur du groupe sur la ligne : bande à gauche, fond teinté de l'en-tête et du total. */
const tone = (r: SheetRow) => (r.type === 'balance' ? undefined : { '--tone': `var(--${r.tone})` })

/** Ligne « Ajouter une ligne » : après la dernière ligne de chaque groupe, avant son total. */
const addAfter = (r: SheetRow, i: number) => r.type === 'total' && view.value !== 'gaps' && rows.value[i] === r
</script>

<template>
  <Teleport to="#topbar-actions" defer>
    <button type="button" class="mf-btn mf-btn--secondary" :disabled="status !== 'ready'" @click="actions.copyToNext(month)">
      Copier sur {{ monthName(nextMonth) }}
    </button>
  </Teleport>

  <div class="pagehead">
    <div class="budget__head">
      <h1 class="pagetitle">Budget · {{ monthName(month) }} {{ month.slice(0, 4) }}</h1>
      <span class="pagesub">Cliquez sur une ligne pour voir son calcul dans la barre de formule.</span>
    </div>
    <AppTabs v-model="view" :options="VIEWS" label="Affichage" />
  </div>

  <div class="budget__layout">
    <div class="budget__main">
      <section class="mf-sheet">
        <div v-if="status === 'error'" class="mf-row budget__error" role="alert">
          <span class="mf-field__help mf-field__help--error">{{ data.error }}</span>
          <button type="button" class="mf-btn mf-btn--secondary" @click="finance.load(true)">Réessayer</button>
        </div>
        <div v-else class="mf-scroll">
          <table
            ref="tableEl"
            class="mf-grid mf-grid--sticky"
            role="grid"
            :aria-label="`Budget de ${monthName(month)}`"
            :aria-busy="status !== 'ready' ? 'true' : undefined"
            :aria-colcount="columns"
          >
            <thead>
              <tr>
                <th class="mf-rownum" scope="col"><span class="visually-hidden">Ligne</span></th>
                <th class="mf-sticky-col" scope="col">Poste</th>
                <th class="mf-amt" :class="{ 'mf-active': current && col === 'plan' }" scope="col">Prévu</th>
                <template v-if="showReal">
                  <th class="mf-amt" :class="{ 'mf-active': current && col === 'real' }" scope="col">Réel</th>
                  <th class="mf-amt" scope="col">Écart</th>
                </template>
                <th v-if="showConsumed" class="budget__consumed" scope="col">Consommé</th>
              </tr>
            </thead>

            <tbody v-if="status !== 'ready'">
              <tr v-for="i in 8" :key="i">
                <td class="mf-rownum">{{ i }}</td>
                <td class="mf-sticky-col"><span class="mf-skel" /></td>
                <td v-for="j in columns - 2" :key="j"><span class="mf-skel" /></td>
              </tr>
            </tbody>

            <tbody v-else @keydown="onGridKey">
              <template v-for="(r, i) in rows" :key="rowKey(r)">
                <tr v-if="addAfter(r, i)" class="budget__addrow">
                  <td class="mf-rownum" />
                  <td class="mf-sticky-col" :colspan="columns - 1">
                    <button type="button" class="mf-btn mf-btn--ghost" @click="openAddLine(r.type === 'total' ? r.groupId : '', $event)">
                      <AppIcon name="plus" />Ajouter une ligne
                    </button>
                  </td>
                </tr>

                <tr v-if="r.type === 'group'" class="mf-group mf-tone" :style="tone(r)">
                  <td class="mf-rownum">{{ r.n }}</td>
                  <td class="mf-sticky-col budget__groupname" role="rowheader" :colspan="columns - 2">{{ r.name }}</td>
                  <td class="budget__groupaction">
                    <button
                      type="button"
                      class="mf-btn mf-btn--ghost budget__groupcolor"
                      :aria-label="`Couleur du groupe ${r.name}`"
                      title="Couleur du groupe"
                      @click="openGroupColor(r.groupId, $event)"
                    >
                      <AppIcon name="palette" />
                    </button>
                  </td>
                </tr>

                <tr v-else :class="{ 'mf-total': r.type !== 'line', 'mf-tone': r.type !== 'balance' }" :style="tone(r)" @contextmenu="onRowContext($event, r)">
                  <td class="mf-rownum" :class="{ 'mf-active': current && rowKey(current) === rowKey(r) }">{{ r.n }}</td>
                  <td class="mf-sticky-col" role="rowheader">
                    <span v-if="r.type === 'line'" class="mf-cat">
                      <span class="mf-cat__dot" :style="{ background: `var(--${r.color})` }" />{{ r.name }}
                      <span v-if="r.archived" class="mf-badge">Archivée</span>
                    </span>
                    <template v-else>{{ r.name }}</template>
                  </td>

                  <td
                    :ref="(el) => { if (el) cellRefs[`${rowKey(r)}|plan`] = el as HTMLElement }"
                    class="mf-amt mf-num"
                    :class="{
                      'mf-zero': r.plan === 0 && !isEditing(r),
                      'mf-cell--selected': isSel(r, 'plan') && !isEditing(r),
                      'mf-cell--editing': isEditing(r) && !editing?.error,
                      'mf-cell--error': isEditing(r) && !!editing?.error,
                    }"
                    :tabindex="tabStop === `${rowKey(r)}|plan` ? 0 : -1"
                    :aria-selected="isSel(r, 'plan') ? 'true' : undefined"
                    :aria-readonly="r.type !== 'line' ? 'true' : undefined"
                    :title="isEditing(r) && editing?.error ? editing.error : undefined"
                    @click="onCellClick(r, 'plan')"
                    @dblclick="startEdit(r)"
                    @focus="cursor?.key !== rowKey(r) || col !== 'plan' ? select(rowKey(r), 'plan', false) : undefined"
                  >
                    <input
                      v-if="isEditing(r) && editing"
                      :ref="(el) => { editInput = el as HTMLInputElement | null }"
                      v-model="editing.text"
                      class="budget__cellinput mf-num"
                      size="1"
                      inputmode="decimal"
                      autocomplete="off"
                      :aria-label="`Prévu de ${r.name}, ${monthName(month)}`"
                      :aria-invalid="editing.error ? 'true' : undefined"
                      @input="editing.error = ''"
                      @keydown="onEditKey"
                      @blur="onEditBlur"
                    >
                    <template v-else>{{ formatEur(r.plan) }}</template>
                  </td>

                  <template v-if="showReal">
                    <td
                      :ref="(el) => { if (el) cellRefs[`${rowKey(r)}|real`] = el as HTMLElement }"
                      :class="isEditing(r, 'real')
                        ? ['mf-amt', 'mf-num', editing?.error ? 'mf-cell--error' : 'mf-cell--editing']
                        : [realClass(r), { 'mf-cell--selected': isSel(r, 'real') }]"
                      :tabindex="tabStop === `${rowKey(r)}|real` ? 0 : -1"
                      :aria-selected="isSel(r, 'real') ? 'true' : undefined"
                      :aria-readonly="r.type !== 'line' ? 'true' : undefined"
                      :title="isEditing(r, 'real') && editing?.error ? editing.error : r.type === 'line' ? 'Tapez le nouveau réel : la différence devient une opération « Ajustement »' : undefined"
                      @click="onCellClick(r, 'real', $event)"
                      @dblclick="startEdit(r, undefined, 'real')"
                      @focus="cursor?.key !== rowKey(r) || col !== 'real' ? select(rowKey(r), 'real', false) : undefined"
                    >
                      <input
                        v-if="isEditing(r, 'real') && editing"
                        :ref="(el) => { editInput = el as HTMLInputElement | null }"
                        v-model="editing.text"
                        class="budget__cellinput mf-num"
                        size="1"
                        inputmode="decimal"
                        autocomplete="off"
                        :aria-label="`Réel de ${r.name}, ${monthName(month)} : nouveau total`"
                        :aria-invalid="editing.error ? 'true' : undefined"
                        @input="editing.error = ''"
                        @keydown="onEditKey"
                        @blur="onEditBlur"
                      >
                      <template v-else>{{ formatEur(r.real) }}</template>
                    </td>
                    <td :class="gapClass(r)">{{ signed(r.gap) }}</td>
                  </template>

                  <td v-if="showConsumed" class="budget__consumed">
                    <template v-if="r.type === 'line' && r.kind !== 'income'">
                      <div
                        v-if="r.consumption.pct !== null"
                        class="mf-databar"
                        :class="{ 'mf-databar--warn': r.consumption.state === 'warn', 'mf-databar--over': r.consumption.state === 'over' }"
                        role="progressbar"
                        :aria-label="`${r.name}, consommé`"
                        :aria-valuenow="r.consumption.pct"
                        aria-valuemin="0"
                        aria-valuemax="100"
                        :aria-valuetext="`${r.consumption.pct} %`"
                      >
                        <div class="mf-databar__track"><div class="mf-databar__fill" :style="{ width: `${Math.max(0, Math.min(r.consumption.pct, 100))}%` }" /></div>
                        <span>{{ r.consumption.pct }} %</span>
                      </div>
                      <span v-else-if="r.real > 0 && r.kind === 'variable'" class="mf-badge mf-badge--negative">Sans prévu</span>
                    </template>
                    <span v-else-if="r.type === 'total' && r.pct !== null" class="mf-num budget__pct">{{ r.pct }} %</span>
                  </td>
                </tr>
              </template>
            </tbody>
          </table>
        </div>
      </section>

      <section v-if="status === 'ready' && sheet.archived.length" class="mf-sheet" aria-labelledby="archived-title">
        <div id="archived-title" class="mf-sheet__title">
          <span>Lignes archivées</span><span class="mf-badge">{{ sheet.archived.length }}</span>
        </div>
        <ul class="budget__archived">
          <li v-for="c in sheet.archived" :key="c.id" class="budget__archivedrow">
            <span class="mf-cat"><span class="mf-cat__dot" :style="{ background: `var(--${c.color})` }" />{{ c.name }}</span>
            <span class="mf-muted budget__archivedgroup">{{ data.groups.find((g) => g.id === c.group)?.name }}</span>
            <button type="button" class="mf-btn mf-btn--secondary" @click="actions.setArchived(c.id, false)">Désarchiver</button>
            <button type="button" class="mf-btn mf-btn--danger" :aria-label="`Supprimer la ligne ${c.name}`" @click="actions.deleteArchived(c.id)">Supprimer</button>
          </li>
        </ul>
      </section>
    </div>

    <aside class="budget__aside" aria-label="Synthèse du budget">
      <div class="mf-kpis budget__kpis">
        <div class="mf-kpi">
          <div class="mf-kpi__head"><span class="mf-kpi__label">Solde prévu</span><span class="mf-ref">{{ PLAN_COL }}{{ sheet.balance.n }}</span></div>
          <span v-if="status === 'ready'" class="mf-kpi__value mf-num">{{ formatEur(sheet.balance.plan) }}</span>
          <span v-else class="mf-skel" />
        </div>
        <div class="mf-kpi">
          <div class="mf-kpi__head"><span class="mf-kpi__label">Solde réel</span><span class="mf-ref">{{ REAL_COL }}{{ sheet.balance.n }}</span></div>
          <template v-if="status === 'ready'">
            <span class="mf-kpi__value mf-num" :class="{ 'kpi--positive': sheet.balance.real > 0, 'kpi--negative': sheet.balance.real < 0 }">{{ formatEur(sheet.balance.real) }}</span>
            <span class="mf-kpi__delta" :class="{ 'mf-kpi__delta--up': delta > 0, 'mf-kpi__delta--down': delta < 0 }"><b>{{ signed(delta) }}</b> vs prévu</span>
          </template>
          <span v-else class="mf-skel" />
        </div>
        <div class="mf-kpi budget__kpi--wide">
          <div class="mf-kpi__head"><span class="mf-kpi__label">Imprévus</span></div>
          <template v-if="status === 'ready'">
            <span class="mf-kpi__value mf-num" :class="{ 'mf-zero': unplanned.total === 0 }">{{ formatEur(unplanned.total) }}</span>
            <span class="mf-kpi__delta">{{ unplanned.count === 0 ? 'Aucune opération marquée « imprévu »' : `${unplanned.count} ${unplanned.count > 1 ? 'opérations marquées' : 'opération marquée'} « imprévu »` }}</span>
          </template>
          <span v-else class="mf-skel" />
        </div>
      </div>

      <section class="mf-sheet" aria-labelledby="watch-title">
        <div id="watch-title" class="mf-sheet__title">À surveiller</div>
        <ul v-if="watch_.length" class="budget__watch">
          <li v-for="w in watch_" :key="w.categoryId" class="budget__watchrow">
            <span class="mf-badge" :class="w.state === 'over' ? 'mf-badge--negative' : 'mf-badge--warning'">{{ w.pct === null ? 'Hors budget' : `${w.pct} %` }}</span>
            <span class="budget__watchtext"><b>{{ w.name }}</b>{{ w.text.startsWith('il') ? ' : ' : ' ' }}{{ w.text }}</span>
          </li>
        </ul>
        <p v-else class="mf-muted budget__watchempty">{{ status === 'ready' ? 'Aucune dépense variable n’atteint 90 % de son prévu.' : 'Chargement…' }}</p>
      </section>

      <section class="mf-sheet budget__prepare">
        <span class="budget__preparetitle">Préparer {{ monthName(nextMonth) }}</span>
        <span class="mf-muted budget__preparetext">Recopiez ce budget sur {{ monthName(nextMonth) }}, puis ajustez les lignes qui changent : cadeaux, déplacements.</span>
        <button type="button" class="mf-btn mf-btn--secondary budget__preparebtn" :disabled="status !== 'ready'" @click="actions.copyToNext(month)">
          Copier sur {{ monthName(nextMonth) }}
        </button>
      </section>
    </aside>
  </div>

  <ContextMenu
    :open="menu.open"
    :x="menu.x"
    :y="menu.y"
    :label="menuLine ? `Ligne ${menuLine.n} · ${menuLine.name}` : 'Ligne'"
    :items="menuItems"
    @select="onMenu"
    @close="closeMenu"
  />
  <GroupColorDialog :request="colorDialog" :saving="savingColor" @cancel="closeGroupColor" @submit="onGroupColor" />
  <CategoryDialog :request="lineDialog" :categories="data.categories" :saving="savingLine" @cancel="closeLineDialog" @submit="onLineSubmit" />
</template>

<style scoped>
.budget__head { display: flex; flex-direction: column; gap: var(--space-1); }
.budget__layout { display: flex; flex-wrap: wrap; gap: var(--space-6); align-items: flex-start; }
.budget__main { flex: 999 1 640px; min-width: 0; display: flex; flex-direction: column; gap: var(--space-4); }
.budget__aside { flex: 1 1 300px; min-width: 0; display: flex; flex-direction: column; gap: var(--space-4); }
.budget__kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.budget__kpi--wide { grid-column: 1 / -1; }
.budget__consumed { width: 26%; }
.budget__pct { display: block; text-align: right; }
.budget__groupaction { padding-top: 0; padding-bottom: 0; text-align: right; }
.mf-grid .budget__groupname { border-right: 0; }
.budget__groupcolor { height: 28px; padding: 0 var(--space-2); }
.budget__groupcolor :deep(svg) { width: 16px; height: 16px; }
.budget__error { justify-content: space-between; }
.budget__cellinput {
  width: 100%;
  min-width: 0;
  padding: 0;
  border: 0;
  outline: none;
  background: transparent;
  color: var(--ink);
  font: inherit;
  text-align: right;
}
.budget__addrow td { padding-top: 0; padding-bottom: 0; }
.budget__addrow .mf-btn { margin-left: calc(-1 * var(--space-2)); }
.budget__watch, .budget__archived { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; }
.budget__watchrow { display: flex; gap: var(--space-3); align-items: flex-start; padding: var(--space-3) var(--space-4); border-bottom: 1px solid var(--grid); }
.budget__watchrow:last-child { border-bottom: 0; }
.budget__watchrow .mf-badge { flex: none; white-space: nowrap; }
.budget__watchtext, .budget__preparetext, .budget__watchempty { font-size: 13px; line-height: 18px; }
.budget__watchempty { margin: 0; padding: var(--space-3) var(--space-4); }
.budget__archivedrow { display: flex; gap: var(--space-3); align-items: center; padding: var(--space-2) var(--space-4); border-bottom: 1px solid var(--grid); }
.budget__archivedrow:last-child { border-bottom: 0; }
.budget__archivedgroup { flex: 1; font-size: 13px; }
.budget__prepare { padding: var(--space-4); display: flex; flex-direction: column; gap: var(--space-2); }
.budget__preparetitle { font: 600 15px/22px var(--font-sans); }
.budget__preparebtn { align-self: flex-start; }
.kpi--positive { color: var(--positive); }
.kpi--negative { color: var(--negative); }
[role="grid"] td[tabindex]:focus { outline: none; }
[role="grid"] td[tabindex]:focus-visible:not(.mf-cell--selected) { outline: 2px solid var(--focus-ring); outline-offset: -2px; }
.visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
</style>
