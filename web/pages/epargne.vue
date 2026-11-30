<script setup lang="ts">
// Feuille Épargne (maquette Epargne.dc.html) : « Combien j'ai mis de côté ? »
// Cellules nommées, grille des supports (versé, valeur, plus-value, performance, mise à jour,
// objectif), courbe de la valeur et du versé cumulé, panneau de mise à jour d'une valeur.
//
// Clavier dans la grille : flèches (cellule Versé ou Valeur), Entrée ou F2 sur une valeur (la modifier
// dans le panneau), Ctrl + Début / Fin (première ou dernière ligne), Échap (désélectionner).
import ValuationPanel from '~/components/ValuationPanel.vue'
import type { FormulaPart } from '~/components/FormulaBar.vue'
import { monthName, monthNameShort, todayKey, toPbDate } from '~/utils/dates'
import { exportFileName, savingsSheet } from '~/utils/export'
import { formatEur, formatPct } from '~/utils/money'
import {
  goalsText, lastUpdateText, patrimonyCaption, patrimonyFormula, planCaption, savingsAria, savingsHeadline, savingsKpis,
  savingsSeries, savingsSummary, shortPeriod, supportFormula, updatedLabel, type SavingRow,
} from '~/utils/savings'

definePageMeta({ sheet: 'Épargne' })

const finance = useFinance()
const { month, startDay } = useMonth()
const { setFormula, clearFormula } = useFormula()
const { success, error: toastError } = useToast()
const xlsx = useXlsx()

const data = finance.state
const status = computed(() => data.value.status)
const ready = computed(() => status.value === 'ready')

const summary = computed(() => savingsSummary(data.value, month.value, startDay.value))
const kpis = computed(() => savingsKpis(data.value, month.value, startDay.value))
const series = computed(() => savingsSeries(data.value, month.value, startDay.value))
const empty = computed(() => ready.value && summary.value.rows.length === 0)
const caption = computed(() => patrimonyCaption(summary.value))

// Sélection : une cellule Versé (C) ou Valeur (D) d'un support ou du total ; sinon une cellule nommée.
type Col = 'paid' | 'value'
type Named = 'patrimony' | 'B2' | 'B3' | 'B4'
const COLS = ['paid', 'value'] as const
const TOTAL = 'total'
const cursor = ref<{ id: string, col: Col } | null>(null)
const named = ref<Named>('patrimony')
const keys = computed(() => [...summary.value.rows.map((r) => r.categoryId), TOTAL])
const cellRefs = ref<Record<string, HTMLElement>>({})

// Support du panneau de mise à jour : celui de la ligne sélectionnée, le premier par défaut.
const panelSupport = ref('')
watch(() => summary.value.rows, (rows) => {
  if (!rows.some((r) => r.categoryId === panelSupport.value)) panelSupport.value = rows[0]?.categoryId ?? ''
}, { immediate: true })
const panelRow = computed(() => summary.value.rows.find((r) => r.categoryId === panelSupport.value))
const panel = ref<InstanceType<typeof ValuationPanel> | null>(null)

function select(id: string, col: Col, focus = true) {
  cursor.value = { id, col }
  if (id !== TOTAL) panelSupport.value = id
  if (focus) nextTick(() => cellRefs.value[`${id}|${col}`]?.focus())
}
const isSel = (id: string, col: Col) => cursor.value?.id === id && cursor.value.col === col
const tabStop = computed(() => (cursor.value ? `${cursor.value.id}|${cursor.value.col}` : `${keys.value[0]}|value`))
watch(keys, (k) => { if (cursor.value && !k.includes(cursor.value.id)) cursor.value = null })

function editValue(id: string) {
  if (id === TOTAL) return
  panelSupport.value = id
  nextTick(() => panel.value?.focusValue())
}

function onGridKey(ev: KeyboardEvent) {
  const c = cursor.value ?? { id: keys.value[0]!, col: 'value' as Col }
  const i = keys.value.indexOf(c.id)
  const move = (to: number) => select(keys.value[Math.max(0, Math.min(keys.value.length - 1, to))]!, c.col)
  if (ev.key === 'ArrowDown') move(i + 1)
  else if (ev.key === 'ArrowUp') move(i - 1)
  else if (ev.key === 'Home' && ev.ctrlKey) move(0)
  else if (ev.key === 'End' && ev.ctrlKey) move(keys.value.length - 1)
  else if (ev.key === 'ArrowLeft') select(c.id, 'paid')
  else if (ev.key === 'ArrowRight') select(c.id, 'value')
  else if ((ev.key === 'Enter' || ev.key === 'F2') && c.col === 'value' && c.id !== TOTAL) editValue(c.id)
  else if (ev.key === 'Escape' && cursor.value) cursor.value = null
  else return
  ev.preventDefault()
  ev.stopPropagation()
}

// Barre de formule
const eur2 = (c: number) => formatEur(c, { unit: false })
function updateFormula() {
  if (!ready.value) return clearFormula()
  const c = cursor.value
  if (c && c.id !== TOTAL) {
    const r = summary.value.rows.find((x) => x.categoryId === c.id)
    if (r) return setFormula(supportFormula(r, c.col, month.value, startDay.value))
  }
  if (c?.id === TOTAL) {
    const n = summary.value.rows.length
    const letter = c.col === 'paid' ? 'C' : 'D'
    const v = c.col === 'paid' ? summary.value.paid : summary.value.value
    return setFormula({ name: `${letter}${n + 2}`, parts: ['= ', { term: 'Total' }, ` SOMME(${letter}2:${letter}${n + 1}) = ${formatEur(v)}`] })
  }
  const k = kpis.value
  const rate = k.income12 > 0 ? ` · ${eur2(k.paid12)} / ${eur2(k.income12)} = ${formatPct(k.paid12 / k.income12)} des revenus` : ''
  const formulas: Record<Named, () => { name: string, parts: FormulaPart[] }> = {
    patrimony: () => patrimonyFormula(summary.value),
    B2: () => ({ name: 'B2', parts: ['= ', { term: 'Épargne' }, ` SOMME(${shortPeriod(k.firstMonth, month.value)}) = ${formatEur(k.paid12)}${rate}`] }),
    B3: () => ({ name: 'B3', parts: ['= ', { term: 'Épargne' }, ` SOMME(${monthName(month.value)}) = ${formatEur(k.paidMonth)} · prévu ${eur2(k.planMonth)}`] }),
    B4: () => ({ name: 'B4', parts: [`= B2 / ${k.months} = ${formatEur(k.average)}`] }),
  }
  setFormula(formulas[named.value]())
}
watch([cursor, named, summary, kpis, ready], updateFormula, { immediate: true })
onBeforeUnmount(clearFormula)

function selectNamed(n: Named) {
  named.value = n
  cursor.value = null
}

// Mise à jour d'une valeur : relevé à la date du jour.
const today = computed(() => todayKey())
const todayLabel = computed(() => `${today.value.slice(8, 10)}/${today.value.slice(5, 7)}/${today.value.slice(0, 4)}`)
const saving = ref(false)
async function onValuation(v: { category: string, value: number, goal: number }) {
  const r = summary.value.rows.find((x) => x.categoryId === v.category)
  if (!r || saving.value) return
  saving.value = true
  try {
    await finance.saveValuation({ category: v.category, date: toPbDate(today.value), value: v.value, goal: v.goal === r.goal ? undefined : v.goal })
    success(`Valeur de « ${r.name} » enregistrée : ${formatEur(v.value)} au ${todayLabel.value}.`)
  } catch (err) {
    console.error(err)
    toastError('La valeur n’a pas pu être enregistrée. Vérifiez votre connexion, puis réessayez.')
  } finally {
    saving.value = false
  }
}
const panelRef = computed(() => (panelRow.value ? `D${panelRow.value.n + 1}` : 'D2'))

// Export .xlsx de la grille
function exportXlsx() {
  const sheet = savingsSheet(summary.value, (r) => updatedLabel(r.valuedOn, month.value))
  xlsx.download(exportFileName('epargne', month.value, month.value), [sheet])
}

// Cellules
const gainClass = (c: number) => ['mf-amt', 'mf-num', c > 0 ? 'mf-cell--good' : c < 0 ? 'mf-cell--bad' : 'mf-zero']
const signed = (c: number) => (c === 0 ? formatEur(0) : formatEur(c, { signed: true }))
const perfText = (p: number | null) => (p === null ? '' : formatPct(p, { signed: true }))
const perfClass = (p: number | null) => ['mf-amt', 'mf-num', { 'epargne--negative': p !== null && p < 0, 'mf-zero': p === 0 }]
const goalLabel = (r: SavingRow) => `Objectif ${r.name}`
</script>

<template>
  <Teleport to="#topbar-actions" defer>
    <button type="button" class="mf-btn mf-btn--secondary" :disabled="!ready || empty || xlsx.busy.value" @click="exportXlsx">Exporter en .xlsx</button>
    <button type="button" class="mf-btn mf-btn--primary" :disabled="!ready || empty" @click="panel?.focus()">Mettre à jour les valeurs</button>
  </Teleport>

  <EmptyState
    v-if="empty"
    title="Aucun support d’épargne"
    text="Ajoutez une ligne au groupe Épargne et investissements du budget (Livret A, PEA…), puis enregistrez-y vos versements."
  >
    <NuxtLink class="mf-btn mf-btn--primary linkbtn" to="/budget">Ouvrir le budget</NuxtLink>
  </EmptyState>

  <div v-else-if="status === 'error'" class="mf-sheet mf-row epargne__error" role="alert">
    <span class="mf-field__help mf-field__help--error">{{ data.error }}</span>
    <button type="button" class="mf-btn mf-btn--secondary" @click="finance.load(true)">Réessayer</button>
  </div>

  <template v-else>
    <div class="pagehead">
      <div class="epargne__head">
        <h1 class="pagetitle">Épargne et investissements</h1>
        <span class="pagesub">{{ ready ? lastUpdateText(summary) : 'Chargement…' }}</span>
      </div>
    </div>

    <div class="mf-kpis epargne__kpis" role="group" aria-label="Cellules de l’épargne">
      <button type="button" class="mf-kpi mf-kpi--hero epargne__kpi" :aria-pressed="!cursor && named === 'patrimony' ? 'true' : 'false'" @click="selectNamed('patrimony')">
        <span class="mf-kpi__head"><span class="mf-kpi__label">Patrimoine épargné</span><span class="mf-ref">Patrimoine</span></span>
        <template v-if="ready">
          <span class="mf-kpi__value mf-kpi__value--hero mf-num">{{ formatEur(summary.value) }}</span>
          <span class="mf-kpi__delta" :class="caption.tone ? `mf-kpi__delta--${caption.tone}` : ''"><b v-if="caption.strong" class="mf-num">{{ caption.strong }}</b> {{ caption.text }}</span>
        </template>
        <span v-else class="mf-skel" />
      </button>
      <button type="button" class="mf-kpi epargne__kpi" :aria-pressed="!cursor && named === 'B2' ? 'true' : 'false'" @click="selectNamed('B2')">
        <span class="mf-kpi__head"><span class="mf-kpi__label">Versé sur {{ kpis.months }} mois</span><span class="mf-ref">B2</span></span>
        <template v-if="ready">
          <span class="mf-kpi__value mf-num">{{ formatEur(kpis.paid12) }}</span>
          <span class="mf-kpi__delta">{{ kpis.income12 > 0 ? `${formatPct(kpis.paid12 / kpis.income12)} des revenus` : 'Aucun revenu sur la période' }}</span>
        </template>
        <span v-else class="mf-skel" />
      </button>
      <button type="button" class="mf-kpi epargne__kpi" :aria-pressed="!cursor && named === 'B3' ? 'true' : 'false'" @click="selectNamed('B3')">
        <span class="mf-kpi__head"><span class="mf-kpi__label">Versé en {{ monthName(month) }}</span><span class="mf-ref">B3</span></span>
        <template v-if="ready">
          <span class="mf-kpi__value mf-num">{{ formatEur(kpis.paidMonth) }}</span>
          <span class="mf-kpi__delta">{{ planCaption(kpis.paidMonth, kpis.planMonth) }}</span>
        </template>
        <span v-else class="mf-skel" />
      </button>
      <button type="button" class="mf-kpi epargne__kpi" :aria-pressed="!cursor && named === 'B4' ? 'true' : 'false'" @click="selectNamed('B4')">
        <span class="mf-kpi__head"><span class="mf-kpi__label">Moyenne mensuelle</span><span class="mf-ref">B4</span></span>
        <template v-if="ready">
          <span class="mf-kpi__value mf-num">{{ formatEur(kpis.average) }}</span>
          <span class="mf-kpi__delta">{{ shortPeriod(kpis.firstMonth, month) }}</span>
        </template>
        <span v-else class="mf-skel" />
      </button>
    </div>

    <section class="mf-sheet" aria-labelledby="supports-title">
      <div id="supports-title" class="mf-sheet__title">Supports</div>
      <div class="mf-scroll">
        <table class="mf-grid mf-grid--sticky" role="grid" aria-labelledby="supports-title" :aria-busy="ready ? undefined : 'true'" aria-colcount="8">
          <thead>
            <tr>
              <th class="mf-rownum" scope="col"><span class="visually-hidden">Ligne</span></th>
              <th class="mf-sticky-col" scope="col">Support</th>
              <th class="mf-amt" :class="{ 'mf-active': cursor?.col === 'paid' }" scope="col">Versé</th>
              <th class="mf-amt" :class="{ 'mf-active': !cursor || cursor.col === 'value' }" scope="col">Valeur</th>
              <th class="mf-amt" scope="col">Plus-value</th>
              <th class="mf-amt" scope="col">Perf.</th>
              <th scope="col">Mise à jour</th>
              <th class="epargne__goal" scope="col">Objectif</th>
            </tr>
          </thead>
          <tbody v-if="!ready">
            <tr v-for="i in 3" :key="i">
              <td class="mf-rownum">{{ i }}</td>
              <td v-for="j in 7" :key="j" :class="{ 'mf-sticky-col': j === 1 }"><span class="mf-skel" /></td>
            </tr>
          </tbody>
          <tbody v-else @keydown="onGridKey">
            <tr v-for="r in summary.rows" :key="r.categoryId">
              <td class="mf-rownum" :class="{ 'mf-active': cursor?.id === r.categoryId }">{{ r.n }}</td>
              <th scope="row" class="mf-sticky-col epargne__rowhead">
                <span class="mf-cat"><span class="mf-cat__dot" :style="{ background: `var(--${r.color})` }" />{{ r.name }}</span>
              </th>
              <td
                v-for="col in COLS"
                :key="col"
                :ref="(el) => { if (el) cellRefs[`${r.categoryId}|${col}`] = el as HTMLElement }"
                class="mf-amt mf-num"
                :class="{ 'mf-cell--selected': isSel(r.categoryId, col), 'mf-zero': r[col] === 0 }"
                :tabindex="tabStop === `${r.categoryId}|${col}` ? 0 : -1"
                :aria-selected="isSel(r.categoryId, col) ? 'true' : undefined"
                aria-readonly="true"
                @click="select(r.categoryId, col)"
                @dblclick="col === 'value' ? editValue(r.categoryId) : undefined"
                @focus="!isSel(r.categoryId, col) ? select(r.categoryId, col, false) : undefined"
              >{{ formatEur(r[col]) }}</td>
              <td :class="gainClass(r.gain)">{{ signed(r.gain) }}</td>
              <td :class="perfClass(r.perf)">{{ perfText(r.perf) }}</td>
              <td class="mf-num mf-muted">{{ updatedLabel(r.valuedOn, month) }}</td>
              <td>
                <div
                  v-if="r.goalPct !== null"
                  class="mf-databar"
                  role="progressbar"
                  :aria-label="goalLabel(r)"
                  :aria-valuenow="Math.min(r.goalPct, 100)"
                  aria-valuemin="0"
                  aria-valuemax="100"
                  :aria-valuetext="`${r.goalPct} %`"
                >
                  <div class="mf-databar__track"><div class="mf-databar__fill" :style="{ width: `${Math.min(r.goalPct, 100)}%` }" /></div>
                  <span>{{ r.goalPct }} %</span>
                </div>
                <span v-else class="mf-muted epargne__nogoal">Pas d’objectif</span>
              </td>
            </tr>
            <tr class="mf-total">
              <td class="mf-rownum" :class="{ 'mf-active': cursor?.id === TOTAL }">{{ summary.rows.length + 1 }}</td>
              <th scope="row" class="mf-sticky-col epargne__rowhead">Total</th>
              <td
                v-for="col in COLS"
                :key="col"
                :ref="(el) => { if (el) cellRefs[`${TOTAL}|${col}`] = el as HTMLElement }"
                class="mf-amt mf-num"
                :class="{ 'mf-cell--selected': isSel(TOTAL, col) }"
                :tabindex="tabStop === `${TOTAL}|${col}` ? 0 : -1"
                :aria-selected="isSel(TOTAL, col) ? 'true' : undefined"
                aria-readonly="true"
                @click="select(TOTAL, col)"
                @focus="!isSel(TOTAL, col) ? select(TOTAL, col, false) : undefined"
              >{{ formatEur(summary[col]) }}</td>
              <td class="mf-amt mf-num">{{ signed(summary.gain) }}</td>
              <td :class="perfClass(summary.perf)">{{ perfText(summary.perf) }}</td>
              <td />
              <td />
            </tr>
          </tbody>
        </table>
      </div>
      <div class="epargne__foot">
        <span v-if="ready">{{ goalsText(summary) }}</span>
        <span v-else class="mf-skel" />
      </div>
    </section>

    <div class="cols">
      <LineChart
        :loading="!ready"
        :title="ready ? savingsHeadline(series) : ''"
        sub=""
        :description="ready ? savingsAria(series) : ''"
        :values="series.map((p) => p.value)"
        :compare="series.map((p) => p.paid)"
        :labels="series.map((p) => monthNameShort(p.month))"
        :legend="{ value: 'Valeur', compare: 'Versé cumulé' }"
        :dots="false"
        :include-zero="false"
        :label-low="false"
      />
      <ValuationPanel
        v-if="ready"
        ref="panel"
        v-model:selected="panelSupport"
        :rows="summary.rows"
        :cell-ref="panelRef"
        :date-label="todayLabel"
        :saving="saving"
        @submit="onValuation"
      />
      <section v-else class="mf-sheet epargne__panelskel" aria-busy="true"><span class="mf-skel" /></section>
    </div>
  </template>
</template>

<style scoped>
.epargne__head { display: flex; flex-direction: column; gap: 2px; }
.epargne__error { justify-content: space-between; padding: var(--space-3) var(--space-4); }
/* La cellule principale occupe toute la ligne (mf-kpi--hero) ; les trois autres se partagent la suivante. */
.epargne__kpis { grid-template-columns: repeat(3, minmax(0, 1fr)); }
@media (max-width: 599px) { .epargne__kpis { grid-template-columns: minmax(0, 1fr); } }
/* Cellule nommée cliquable : un vrai bouton qui garde l'apparence de KpiCard. */
.epargne__kpi { border: 0; border-radius: 0; margin: 0; font: inherit; color: inherit; text-align: left; cursor: pointer; }
.epargne__kpi .mf-kpi__head { display: flex; }
.epargne__kpi:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: -2px; }
.epargne__kpi[aria-pressed="true"] .mf-ref { color: var(--brand); }
.epargne__rowhead { font-weight: inherit; text-align: left; }
.epargne__goal { width: 24%; min-width: 160px; }
.epargne__nogoal { font-size: 12px; }
.epargne__foot { display: flex; flex-wrap: wrap; gap: var(--space-4); padding: 10px var(--space-4); border-top: 1px solid var(--grid); background: var(--surface-header); font-size: 12px; color: var(--ink-muted); }
.epargne__panelskel { padding: var(--space-4); }
.epargne--negative { color: var(--negative); }
/* Défilement horizontal : le numéro de ligne reste à gauche, la colonne Support juste après lui. */
.mf-grid--sticky .mf-rownum { min-width: var(--rownum-width); z-index: 2; }
.mf-grid--sticky .mf-sticky-col { left: var(--rownum-width); }
[role="grid"] td[tabindex]:focus { outline: none; }
[role="grid"] td[tabindex]:focus-visible:not(.mf-cell--selected) { outline: 2px solid var(--focus-ring); outline-offset: -2px; }
.visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
</style>
