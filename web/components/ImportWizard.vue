<script setup lang="ts">
// ImportWizard (design-system/components/ImportWizard) : reprise du fichier Excel en trois étapes,
// Fichier, Correspondance, Vérification. Rien n'est écrit avant « Importer » ; « Retour » ne fait rien perdre.
import type { GroupKind } from '~/types/pocketbase'
import { monthLabelShort, todayKey } from '~/utils/dates'
import {
  assignGap, buildImportPlan, checkTotals, mappingSummary, parseSheet, planSize, proposeMapping, setSectionGroup,
  type Adjustment, type Cell, type GroupKey, type ImportMapping, type LineTarget, type ParsedSheet, type TotalGap,
} from '~/utils/import'
import { formatEur, isZeroAmount } from '~/utils/money'

const finance = useFinance()
const xlsx = useXlsx()
const { success, error: toastError } = useToast()
const data = finance.state

const KINDS: { value: GroupKind, label: string }[] = [
  { value: 'income', label: 'Revenus' },
  { value: 'fixed', label: 'Dépenses fixes' },
  { value: 'variable', label: 'Dépenses variables' },
  { value: 'saving', label: 'Épargne et investissements' },
]
const STEPS = ['Fichier', 'Correspondance', 'Vérification'] as const

const step = ref<1 | 2 | 3 | 4>(1)
const fileName = ref('')
const sheets = ref<string[]>([])
const sheet = ref('')
const reading = ref(false)
const fileError = ref('')
let rowsOf: ((name: string) => Cell[][]) | null = null

const parsed = shallowRef<ParsedSheet | null>(null)
const mapping = ref<ImportMapping>({ sections: [], kinds: [], lines: {} })
const adjustments = ref<Adjustment[]>([])
const importing = ref(false)
const progress = ref({ done: 0, total: 0 })
const result = ref<{ categories: number, budgets: number, transactions: number } | null>(null)

const currentMonth = computed(() => todayKey().slice(0, 7))
const monthText = (m: string) => monthLabelShort(m)
const span = (months: string[]) => (months.length ? `${monthText(months[0]!)} – ${monthText(months[months.length - 1]!)}` : '')
const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`

// --- Étape 1 : fichier --------------------------------------------------------------------

async function onFile(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  fileError.value = ''
  parsed.value = null
  if (!file) return
  fileName.value = file.name
  reading.value = true
  try {
    const book = await xlsx.read(file)
    rowsOf = book.rows
    sheets.value = book.sheets
    sheet.value = book.sheets[0] ?? ''
    parse()
  } catch (err) {
    console.error(err)
    fileError.value = 'Ce fichier n’a pas pu être lu. Choisissez un classeur Excel (.xlsx).'
  } finally {
    reading.value = false
  }
}

function parse() {
  if (!rowsOf || !sheet.value) return
  const p = parseSheet(rowsOf(sheet.value))
  if ('error' in p) {
    parsed.value = null
    fileError.value = p.error
    return
  }
  fileError.value = ''
  parsed.value = p
  mapping.value = proposeMapping(p, data.value.groups, data.value.categories)
  adjustments.value = []
}

const lineCount = computed(() => parsed.value?.sections.reduce((n, s) => n + s.lines.length, 0) ?? 0)

// --- Étape 2 : correspondance -------------------------------------------------------------

/** Groupes possibles pour une ligne : les groupes existants, puis les nouveaux groupes des sections. */
const targetGroups = computed(() => {
  const out: { key: GroupKey, name: string, isNew: boolean, categories: { id: string, name: string }[] }[] = []
  for (const g of [...data.value.groups].sort((a, b) => a.order - b.order)) {
    out.push({
      key: `g:${g.id}`, name: g.name, isNew: false,
      categories: data.value.categories.filter((c) => c.group === g.id && !c.archived).sort((a, b) => a.order - b.order),
    })
  }
  for (const [i, key] of mapping.value.sections.entries()) {
    if (key === `s:${i}`) out.push({ key, name: parsed.value!.sections[i]!.name, isNew: true, categories: [] })
  }
  return out
})

const selectValue = (e: Event) => (e.target as HTMLSelectElement).value

function setSection(index: number, key: GroupKey) {
  mapping.value = setSectionGroup(mapping.value, parsed.value!, index, key)
}
function setKind(index: number, kind: GroupKind) {
  const kinds = [...mapping.value.kinds]
  kinds[index] = kind
  mapping.value = { ...mapping.value, kinds }
}
function setLine(row: number, target: LineTarget) {
  mapping.value = { ...mapping.value, lines: { ...mapping.value.lines, [row]: target } }
}

const summary = computed(() => (parsed.value ? mappingSummary(parsed.value, mapping.value) : null))
const preview = computed(() => parsed.value?.months.slice(0, 2) ?? [])

// --- Étape 3 : vérification ---------------------------------------------------------------

const check = computed(() => (parsed.value ? checkTotals(parsed.value, mapping.value, adjustments.value) : null))
/** Ligne choisie pour ranger chaque écart (clé : ligne du total|mois). */
const gapTarget = ref<Record<string, number>>({})
const gapKey = (g: TotalGap) => `${g.row}|${g.month}`
const sectionLines = (g: TotalGap) => parsed.value?.sections[g.section]?.lines ?? []

function fixGap(g: TotalGap) {
  const row = gapTarget.value[gapKey(g)] ?? sectionLines(g)[0]?.row
  if (!row) return
  const next = assignGap(mapping.value, adjustments.value, g, row)
  mapping.value = next.mapping
  adjustments.value = next.adjustments
}

const plan = computed(() => (parsed.value && step.value === 3
  ? buildImportPlan(parsed.value, mapping.value, adjustments.value, data.value, currentMonth.value)
  : null))

async function runImport() {
  if (!plan.value || importing.value) return
  const p = plan.value
  importing.value = true
  progress.value = { done: 0, total: planSize(p) }
  try {
    await finance.runImport(p, (done, total) => { progress.value = { done, total } })
    result.value = { categories: p.categories.length, budgets: p.budgets.create.length + p.budgets.update.length, transactions: p.transactions.create.length }
    step.value = 4
    nextTick(() => heading.value?.focus())
    success('Import terminé.')
  } catch (err) {
    console.error(err)
    toastError('L’import s’est interrompu. Vérifiez votre connexion, puis relancez-le : il reprendra sans doublon.')
  } finally {
    importing.value = false
  }
}

const heading = ref<HTMLElement | null>(null)
function go(n: 1 | 2 | 3) {
  step.value = n
  nextTick(() => heading.value?.focus())
}

function restart() {
  parsed.value = null
  fileName.value = ''
  sheets.value = []
  result.value = null
  go(1)
}
</script>

<template>
  <section class="mf-sheet" aria-labelledby="import-title">
    <div v-if="step < 4" class="mf-steps">
      <template v-for="(label, i) in STEPS" :key="label">
        <span v-if="i" class="mf-step__sep" />
        <span class="mf-step" :class="{ 'mf-step--done': i + 1 < step, 'mf-step--current': i + 1 === step }" :aria-current="i + 1 === step ? 'step' : undefined"><b>{{ i + 1 }}</b>{{ label }}</span>
      </template>
    </div>

    <h2 id="import-title" ref="heading" class="mf-sheet__title import__title" tabindex="-1">
      <span v-if="step === 1">Choisir le fichier</span>
      <span v-else-if="step === 2">Associer chaque ligne du fichier</span>
      <span v-else-if="step === 3">Vérifier les totaux</span>
      <span v-else>Import terminé</span>
    </h2>

    <!-- 1. Fichier -->
    <div v-if="step === 1" class="import__body">
      <div class="mf-field">
        <label class="mf-field__label" for="import-file">Classeur Excel (.xlsx)</label>
        <input
          id="import-file" class="mf-input import__file" type="file" accept=".xlsx,.xlsm,.xls,.ods"
          :aria-invalid="fileError ? 'true' : undefined" :aria-describedby="fileError ? 'import-file-error' : 'import-file-help'" @change="onFile"
        >
        <span v-if="fileError" id="import-file-error" class="mf-field__help mf-field__help--error">{{ fileError }}</span>
        <span v-else id="import-file-help" class="mf-field__help">Le fichier est lu dans votre navigateur. Rien n’est enregistré avant la dernière étape.</span>
      </div>
      <div v-if="sheets.length > 1" class="mf-field">
        <label class="mf-field__label" for="import-sheet">Feuille</label>
        <select id="import-sheet" v-model="sheet" class="mf-input" @change="parse">
          <option v-for="s in sheets" :key="s" :value="s">{{ s }}</option>
        </select>
      </div>
      <p v-if="reading" class="mf-muted import__note" role="status">Lecture du fichier…</p>
      <div v-if="parsed" class="import__found" role="status">
        <p class="import__note">
          <strong>{{ fileName }}</strong> : {{ parsed.months.length }} mois ({{ span(parsed.months) }}),
          {{ plural(parsed.sections.length, 'section', 'sections') }}, {{ plural(lineCount, 'ligne', 'lignes') }}.
        </p>
        <p v-if="parsed.ignored.length" class="mf-muted import__note">
          Lignes hors section, non importées : {{ parsed.ignored.map((r) => `${r.label} (ligne ${r.row})`).join(', ') }}.
        </p>
        <ul v-if="parsed.problems.length" class="import__problems">
          <li v-for="p in parsed.problems" :key="p.row + p.message"><span class="mf-badge mf-badge--warning">Ligne {{ p.row }}</span> {{ p.message }}</li>
        </ul>
      </div>
    </div>

    <!-- 2. Correspondance -->
    <div v-else-if="step === 2 && parsed" class="mf-scroll">
      <table class="mf-grid import__grid">
        <thead>
          <tr>
            <th class="mf-rownum" scope="col"><span class="visually-hidden">Ligne</span></th>
            <th scope="col">Ligne du fichier</th>
            <th scope="col">Catégorie Mes Finances</th>
            <th v-for="m in preview" :key="m" scope="col" class="mf-amt">{{ monthText(m) }}</th>
          </tr>
        </thead>
        <tbody v-for="s in parsed.sections" :key="s.row">
          <tr class="mf-group">
            <td class="mf-rownum">{{ s.row }}</td>
            <td :colspan="2 + preview.length">
              <span class="import__section">
                <span>{{ s.name }}</span>
                <label class="visually-hidden" :for="`import-group-${s.index}`">Groupe de la section {{ s.name }}</label>
                <select :id="`import-group-${s.index}`" class="mf-input" :value="mapping.sections[s.index]" @change="setSection(s.index, selectValue($event) as GroupKey)">
                  <option :value="`s:${s.index}`">Nouveau groupe « {{ s.name }} »</option>
                  <option v-for="g in data.groups" :key="g.id" :value="`g:${g.id}`">Groupe existant « {{ g.name }} »</option>
                </select>
                <template v-if="mapping.sections[s.index] === `s:${s.index}`">
                  <label class="visually-hidden" :for="`import-kind-${s.index}`">Type du groupe {{ s.name }}</label>
                  <select :id="`import-kind-${s.index}`" class="mf-input" :value="mapping.kinds[s.index]" @change="setKind(s.index, selectValue($event) as GroupKind)">
                    <option v-for="k in KINDS" :key="k.value" :value="k.value">{{ k.label }}</option>
                  </select>
                </template>
              </span>
            </td>
          </tr>
          <tr v-for="l in s.lines" :key="l.row">
            <td class="mf-rownum">{{ l.row }}</td>
            <td :class="{ 'mf-muted': l.empty }">{{ l.label }}</td>
            <td class="import__cell" :class="{ 'mf-cell--warn': mapping.lines[l.row] === 'skip' && !l.empty }">
              <label class="visually-hidden" :for="`import-line-${l.row}`">Catégorie pour la ligne {{ l.row }}, {{ l.label }}</label>
              <select :id="`import-line-${l.row}`" class="mf-input import__select" :value="mapping.lines[l.row]" @change="setLine(l.row, selectValue($event) as LineTarget)">
                <option value="skip">{{ l.empty ? 'Ligne vide : ne pas importer' : 'Ne pas importer' }}</option>
                <optgroup v-for="g in targetGroups" :key="g.key" :label="g.isNew ? `${g.name} (nouveau groupe)` : g.name">
                  <option v-for="c in g.categories" :key="c.id" :value="`cat:${c.id}`">{{ c.name }}</option>
                  <option :value="`new:${g.key}`">Nouvelle ligne « {{ l.label }} »</option>
                </optgroup>
              </select>
            </td>
            <td v-for="m in preview" :key="m" class="mf-amt mf-num">
              <span :class="{ 'mf-zero': isZeroAmount(l.amounts[m]) }">{{ formatEur(l.amounts[m]) }}</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- 3. Vérification -->
    <div v-else-if="step === 3 && parsed && check && plan" class="import__body">
      <p v-if="!check.gaps.length" class="import__note">
        <span class="mf-badge mf-badge--positive">Totaux retrouvés</span>
        Les {{ check.compared }} totaux du fichier sont retrouvés au centime près.
      </p>
      <template v-else>
        <p class="import__note">
          <span class="mf-badge mf-badge--negative">{{ plural(check.gaps.length, 'écart', 'écarts') }}</span>
          {{ check.compared - check.gaps.length }} totaux sur {{ check.compared }} sont retrouvés. Rangez chaque écart sur une ligne, ou importez quand même.
        </p>
        <div class="mf-scroll">
          <table class="mf-grid">
            <thead>
              <tr>
                <th class="mf-rownum" scope="col"><span class="visually-hidden">Ligne</span></th>
                <th scope="col">Total du fichier</th>
                <th scope="col">Mois</th>
                <th scope="col" class="mf-amt">Fichier</th>
                <th scope="col" class="mf-amt">Importé</th>
                <th scope="col" class="mf-amt">Écart</th>
                <th scope="col">Cause</th>
                <th scope="col">Ranger l’écart sur</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="g in check.gaps" :key="gapKey(g)">
                <td class="mf-rownum">{{ g.row }}</td>
                <td>{{ g.label }}</td>
                <td>{{ monthText(g.month) }}</td>
                <td class="mf-amt mf-num">{{ formatEur(g.expected) }}</td>
                <td class="mf-amt mf-num"><span :class="{ 'mf-zero': isZeroAmount(g.imported) }">{{ formatEur(g.imported) }}</span></td>
                <td class="mf-amt mf-num mf-cell--bad">{{ formatEur(g.gap, { signed: true }) }}</td>
                <td>
                  <template v-if="g.causes.length">{{ g.causes.map((c) => `Ligne ${c.row} « ${c.label} » non importée`).join(', ') }}</template>
                  <template v-else>Aucune ligne du fichier : total saisi à la main.</template>
                </td>
                <td>
                  <span class="import__fix">
                    <label class="visually-hidden" :for="`import-gap-${gapKey(g)}`">Ligne qui reçoit l’écart de {{ g.label }}, {{ monthText(g.month) }}</label>
                    <select :id="`import-gap-${gapKey(g)}`" v-model.number="gapTarget[gapKey(g)]" class="mf-input">
                      <option v-for="l in sectionLines(g)" :key="l.row" :value="l.row">{{ l.label }}</option>
                    </select>
                    <button type="button" class="mf-btn mf-btn--secondary" @click="fixGap(g)">Ranger</button>
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>

      <ul class="import__plan">
        <li v-if="plan.groups.length || plan.categories.length">
          À créer : {{ plural(plan.groups.length, 'groupe', 'groupes') }} et {{ plural(plan.categories.length, 'ligne', 'lignes') }} du budget.
        </li>
        <li>{{ plural(plan.budgets.create.length + plan.budgets.update.length, 'prévu', 'prévus') }} ({{ span(parsed.months) }}).</li>
        <li v-if="plan.realMonths.length">
          {{ plural(plan.transactions.create.length, 'opération de synthèse', 'opérations de synthèse') }} pour les mois passés
          ({{ span(plan.realMonths) }}), une par ligne et par mois, datée du dernier jour du mois.
        </li>
        <li v-if="plan.planMonths.length">
          Mois en cours et à venir ({{ span(plan.planMonths) }}) : prévu seulement, modifiable ensuite dans la feuille Budget.
        </li>
        <li v-if="plan.transactions.delete.length">
          {{ plural(plan.transactions.delete.length, 'opération d’un import précédent est remplacée', 'opérations d’un import précédent sont remplacées') }}.
        </li>
      </ul>
      <p v-if="importing" class="import__note" role="status">Import en cours : {{ progress.done }} écritures sur {{ progress.total }}.</p>
    </div>

    <!-- Terminé -->
    <div v-else-if="step === 4 && result" class="import__body">
      <p class="import__note">
        <span class="mf-badge mf-badge--positive">Terminé</span>
        {{ plural(result.categories, 'ligne créée', 'lignes créées') }}, {{ plural(result.budgets, 'prévu enregistré', 'prévus enregistrés') }},
        {{ plural(result.transactions, 'opération de synthèse', 'opérations de synthèse') }}.
      </p>
      <div class="import__actions import__actions--start">
        <NuxtLink to="/budget" class="mf-btn mf-btn--primary">Ouvrir le budget</NuxtLink>
        <button type="button" class="mf-btn mf-btn--secondary" @click="restart">Importer un autre fichier</button>
      </div>
    </div>

    <div v-if="step < 4" class="mf-summary">
      <template v-if="step === 2 && summary">
        <span class="mf-badge mf-badge--positive">{{ plural(summary.matched, 'ligne reconnue', 'lignes reconnues') }}</span>
        <span class="mf-badge mf-badge--brand">{{ plural(summary.created, 'nouvelle ligne', 'nouvelles lignes') }}</span>
        <span class="mf-badge">{{ plural(summary.skipped, 'non importée', 'non importées') }}</span>
        <span v-if="summary.skippedWithAmounts" class="mf-badge mf-badge--warning">{{ plural(summary.skippedWithAmounts, 'ligne avec montants écartée', 'lignes avec montants écartées') }}</span>
      </template>
      <span class="import__actions">
        <button v-if="step > 1" type="button" class="mf-btn mf-btn--secondary" :disabled="importing" @click="go((step - 1) as 1 | 2)">Retour</button>
        <button v-if="step < 3" type="button" class="mf-btn mf-btn--primary" :disabled="!parsed || reading" @click="go((step + 1) as 2 | 3)">Continuer</button>
        <button
          v-else type="button" class="mf-btn mf-btn--primary" :class="{ 'mf-btn--loading': importing }"
          :aria-busy="importing ? 'true' : undefined" :disabled="importing || !plan || !planSize(plan)" @click="runImport"
        >Importer</button>
      </span>
    </div>
  </section>
</template>

<style scoped>
.import__body { display: flex; flex-direction: column; gap: var(--space-4); padding: var(--space-4); }
.import__note { margin: 0; display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-2); }
.import__file { padding-top: var(--space-2); }
.import__plan { margin: 0; padding-left: var(--space-6); display: flex; flex-direction: column; gap: var(--space-1); }
.import__problems { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: var(--space-1); }
.import__section { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-3); }
.import__fix { display: flex; gap: var(--space-2); align-items: center; }
.import__actions { display: flex; gap: var(--space-2); margin-left: auto; }
.import__actions--start { margin-left: 0; }
/* Listes dans la grille : elles occupent la cellule, comme `mf-select` du guide (texte et chevron, sans cadre). */
.mf-grid select.mf-input { height: calc(var(--cell-height) - var(--space-2)); font: inherit; }
.import__select { width: 100%; min-width: 18rem; border-color: transparent; background: transparent; padding: 0; }
.import__select:hover { border-color: var(--grid); }
.import__cell { padding: 0 var(--space-2); }
.visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.import__title:focus { outline: none; }
.import__title:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: -2px; }
</style>
