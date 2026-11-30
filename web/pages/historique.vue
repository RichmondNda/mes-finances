<script setup lang="ts">
// Feuille Historique (maquette Historique.dc.html) : « Comment évoluent mes finances ? »
// Grille des 12 mois qui finissent au mois choisi (revenus, dépenses, épargne, taux, solde), total et
// moyenne, mises en forme conditionnelles, format des négatifs, dépenses en barres, faits de l'année.
//
// Clavier dans la grille : flèches, Début / Fin (début ou fin de ligne), Ctrl + Début / Fin
// (première ou dernière cellule), Échap (désélectionner).
import { exportFileName, historySheet } from '~/utils/export'
import {
  cellText, expensesAria, expensesHeadline, expensesSubtitle, historyFormula, historySummary, historyTable,
  legendTexts, monthHeaders, yearFacts, type CellState, type HistoryRow,
} from '~/utils/history'
import { monthNameShort } from '~/utils/dates'

definePageMeta({ sheet: 'Historique', period: true })

const finance = useFinance()
const { user } = useAuth()
const { month, startDay } = useMonth()
const { setFormula, clearFormula } = useFormula()
const xlsx = useXlsx()

const data = finance.state
const status = computed(() => data.value.status)
const ready = computed(() => status.value === 'ready')
const threshold = computed(() => user.value?.comfort_threshold ?? 10000)
const goal = computed(() => user.value?.saving_rate_goal ?? 30)

const table = computed(() => historyTable(data.value, month.value, threshold.value, startDay.value))
const headers = computed(() => monthHeaders(table.value.months))
const empty = computed(() => ready.value && table.value.tracked.length === 0)
const legend = computed(() => legendTexts(table.value, threshold.value))
const facts = computed(() => yearFacts(table.value, threshold.value, goal.value))
const expenses = computed(() => table.value.rows.find((r) => r.key === 'expenses')!)

// Format des négatifs : signe moins (par défaut) ou parenthèses (comptable). Préférence de l'appareil.
type Negatives = 'sign' | 'accounting'
const negatives = ref<Negatives>('sign')
onMounted(() => {
  try { if (localStorage.getItem('mf-negatives') === 'accounting') negatives.value = 'accounting' } catch { /* stockage indisponible */ }
})
watch(negatives, (v) => { try { localStorage.setItem('mf-negatives', v) } catch { /* idem */ } })
const accounting = computed(() => negatives.value === 'accounting')

// Sélection : ligne × colonne (0 à 11 : mois ; 12 : total ; 13 : moyenne).
const TOTAL = 12
const AVERAGE = 13
const LAST = AVERAGE
const cursor = ref<{ row: number, col: number } | null>(null)
const cellRefs = ref<Record<string, HTMLElement>>({})
const colKey = (c: number) => (c === TOTAL ? 'total' : c === AVERAGE ? 'average' : c) as number | 'total' | 'average'

function select(row: number, col: number, focus = true) {
  cursor.value = { row, col }
  if (focus) nextTick(() => cellRefs.value[`${row}|${col}`]?.focus())
}
const isSel = (row: number, col: number) => cursor.value?.row === row && cursor.value.col === col
const tabStop = computed(() => (cursor.value ? `${cursor.value.row}|${cursor.value.col}` : `4|${TOTAL}`))

function onGridKey(ev: KeyboardEvent) {
  const c = cursor.value ?? { row: 4, col: TOTAL }
  const rows = table.value.rows.length
  const clamp = (v: number, max: number) => Math.max(0, Math.min(max, v))
  if (ev.key === 'ArrowDown') select(clamp(c.row + 1, rows - 1), c.col)
  else if (ev.key === 'ArrowUp') select(clamp(c.row - 1, rows - 1), c.col)
  else if (ev.key === 'ArrowRight') select(c.row, clamp(c.col + 1, LAST))
  else if (ev.key === 'ArrowLeft') select(c.row, clamp(c.col - 1, LAST))
  else if (ev.key === 'Home') select(ev.ctrlKey ? 0 : c.row, 0)
  else if (ev.key === 'End') select(ev.ctrlKey ? rows - 1 : c.row, LAST)
  else if (ev.key === 'Escape' && cursor.value) cursor.value = null
  else return
  ev.preventDefault()
  ev.stopPropagation()
}

// Barre de formule : la cellule sélectionnée, sinon le total du solde (colonne active de la maquette).
watch([cursor, table, ready], () => {
  if (!ready.value || empty.value) return clearFormula()
  const c = cursor.value ?? { row: 4, col: TOTAL }
  setFormula(historyFormula(table.value, table.value.rows[c.row]!, colKey(c.col)))
}, { immediate: true })
onBeforeUnmount(clearFormula)

const stateClass = (s: CellState) => (s ? `mf-cell--${s}` : '')
const text = (r: HistoryRow, v: number | null) => cellText(r.key, v, accounting.value)
const zero = (v: number | null) => v === 0

function exportXlsx() {
  const t = table.value
  xlsx.download(exportFileName('historique', t.months[0]!, t.months.at(-1)!), [historySheet(t, accounting.value)])
}
</script>

<template>
  <Teleport to="#topbar-actions" defer>
    <button type="button" class="mf-btn mf-btn--secondary" :disabled="!ready || empty || xlsx.busy.value" @click="exportXlsx">Exporter en .xlsx</button>
  </Teleport>

  <div v-if="status === 'error'" class="mf-sheet mf-row historique__error" role="alert">
    <span class="mf-field__help mf-field__help--error">{{ data.error }}</span>
    <button type="button" class="mf-btn mf-btn--secondary" @click="finance.load(true)">Réessayer</button>
  </div>

  <EmptyState
    v-else-if="empty"
    title="Aucune opération sur ces douze mois"
    text="L’historique se remplit au fil des opérations saisies ou importées. Commencez par le mois en cours."
  >
    <NuxtLink class="mf-btn mf-btn--primary linkbtn" to="/operations">Ouvrir les opérations</NuxtLink>
  </EmptyState>

  <template v-else>
    <div class="pagehead">
      <div class="historique__head">
        <h1 class="pagetitle">Historique sur 12 mois</h1>
        <span class="pagesub">{{ ready ? historySummary(table) : 'Chargement…' }}</span>
      </div>
      <div class="historique__negatives">
        <span class="pagesub" aria-hidden="true">Négatifs</span>
        <AppTabs
          v-model="negatives"
          label="Format des négatifs"
          :options="[{ value: 'sign', label: '−54,30 €' }, { value: 'accounting', label: '(54,30 €)' }]"
        />
      </div>
    </div>

    <section class="mf-sheet">
      <div class="mf-scroll">
        <table class="mf-grid mf-grid--sticky" role="grid" aria-label="Historique sur 12 mois" :aria-busy="ready ? undefined : 'true'">
          <thead>
            <tr>
              <th class="mf-rownum" scope="col"><span class="visually-hidden">Ligne</span></th>
              <th class="mf-sticky-col historique__name" scope="col">Ligne</th>
              <th v-for="(h, i) in headers" :key="i" class="mf-amt" :class="{ 'mf-active': cursor?.col === i }" scope="col">{{ h }}</th>
              <th class="mf-amt" :class="{ 'mf-active': !cursor || cursor.col === TOTAL }" scope="col">Total</th>
              <th class="mf-amt" :class="{ 'mf-active': cursor?.col === AVERAGE }" scope="col">Moyenne</th>
            </tr>
          </thead>
          <tbody v-if="!ready">
            <tr v-for="i in 5" :key="i">
              <td class="mf-rownum">{{ i }}</td>
              <td v-for="j in 15" :key="j" :class="{ 'mf-sticky-col': j === 1 }"><span class="mf-skel" /></td>
            </tr>
          </tbody>
          <tbody v-else @keydown="onGridKey">
            <tr v-for="(r, ri) in table.rows" :key="r.key" :class="{ 'mf-total': r.key === 'balance' }">
              <td class="mf-rownum" :class="{ 'mf-active': cursor?.row === ri }">{{ r.n }}</td>
              <th scope="row" class="mf-sticky-col historique__rowhead">{{ r.name }}</th>
              <td
                v-for="(c, ci) in r.cells"
                :key="c.month"
                :ref="(el) => { if (el) cellRefs[`${ri}|${ci}`] = el as HTMLElement }"
                class="mf-amt mf-num"
                :class="[stateClass(c.state), { 'mf-cell--selected': isSel(ri, ci), 'mf-zero': zero(c.value) }]"
                :tabindex="tabStop === `${ri}|${ci}` ? 0 : -1"
                :aria-selected="isSel(ri, ci) ? 'true' : undefined"
                aria-readonly="true"
                @click="select(ri, ci)"
                @focus="!isSel(ri, ci) ? select(ri, ci, false) : undefined"
              >{{ text(r, c.value) }}</td>
              <td
                :ref="(el) => { if (el) cellRefs[`${ri}|${TOTAL}`] = el as HTMLElement }"
                class="mf-amt mf-num historique__total"
                :class="{ 'mf-cell--selected': isSel(ri, TOTAL) }"
                :tabindex="tabStop === `${ri}|${TOTAL}` ? 0 : -1"
                :aria-selected="isSel(ri, TOTAL) ? 'true' : undefined"
                aria-readonly="true"
                @click="select(ri, TOTAL)"
                @focus="!isSel(ri, TOTAL) ? select(ri, TOTAL, false) : undefined"
              >{{ text(r, r.total) }}</td>
              <td
                :ref="(el) => { if (el) cellRefs[`${ri}|${AVERAGE}`] = el as HTMLElement }"
                class="mf-amt mf-num mf-muted"
                :class="{ 'mf-cell--selected': isSel(ri, AVERAGE) }"
                :tabindex="tabStop === `${ri}|${AVERAGE}` ? 0 : -1"
                :aria-selected="isSel(ri, AVERAGE) ? 'true' : undefined"
                aria-readonly="true"
                @click="select(ri, AVERAGE)"
                @focus="!isSel(ri, AVERAGE) ? select(ri, AVERAGE, false) : undefined"
              >{{ text(r, r.average) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-if="ready" class="historique__legend">
        <span><span class="mf-badge mf-badge--warning">{{ legend.low }}</span> solde sous le seuil de confort</span>
        <span><span class="mf-badge mf-badge--positive">{{ legend.good }}</span> mois confortable</span>
        <span><span class="mf-badge mf-badge--negative">{{ legend.high }}</span> dépenses au-dessus de la moyenne + 15 %</span>
      </div>
    </section>

    <div class="cols">
      <BarChart
        :loading="!ready"
        :title="ready ? expensesHeadline(table) : ''"
        :sub="ready ? expensesSubtitle(table) : ''"
        :description="ready ? expensesAria(table) : ''"
        :values="expenses.cells.map((c) => c.value ?? 0)"
        :labels="table.months.map((m) => monthNameShort(m))"
        :average="expenses.average"
        :high-above="table.highExpenses"
      />
      <section class="mf-sheet" aria-labelledby="facts-title">
        <div id="facts-title" class="mf-sheet__title">Ce que montre l’année</div>
        <table v-if="ready" class="mf-grid" aria-labelledby="facts-title">
          <tbody>
            <tr v-for="f in facts" :key="f.label" :class="{ 'mf-total': f.total }">
              <th scope="row" class="historique__rowhead">{{ f.label }}</th>
              <td class="mf-amt mf-num" :class="stateClass(f.state)">{{ f.text }}</td>
            </tr>
          </tbody>
        </table>
        <div v-else class="historique__factskel" aria-busy="true"><span v-for="i in 6" :key="i" class="mf-skel" /></div>
      </section>
    </div>
  </template>
</template>

<style scoped>
.historique__head { display: flex; flex-direction: column; gap: 2px; }
.historique__negatives { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.historique__error { justify-content: space-between; padding: var(--space-3) var(--space-4); }
.historique__name { min-width: 190px; }
.historique__rowhead { font-weight: inherit; text-align: left; }
.historique__total { font-weight: 600; }
.historique__legend { display: flex; flex-wrap: wrap; gap: var(--space-4); padding: 10px var(--space-4); border-top: 1px solid var(--grid); background: var(--surface-header); font-size: 12px; color: var(--ink-muted); }
.historique__factskel { display: flex; flex-direction: column; gap: var(--space-3); padding: var(--space-4); }
/* Défilement horizontal : le numéro de ligne reste à gauche, la colonne Ligne juste après lui. */
.mf-grid--sticky .mf-rownum { min-width: var(--rownum-width); z-index: 2; }
.mf-grid--sticky .mf-sticky-col { left: var(--rownum-width); }
[role="grid"] td[tabindex]:focus { outline: none; }
[role="grid"] td[tabindex]:focus-visible:not(.mf-cell--selected) { outline: 2px solid var(--focus-ring); outline-offset: -2px; }
.visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
</style>
