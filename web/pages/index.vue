<script setup lang="ts">
// Feuille Accueil (maquettes Main.dc.html et Mobile-Accueil.dc.html) : « Où en suis-je ce mois-ci ? »
// Cellules nommées et leurs variations (un clic affiche le calcul dans la barre de formule),
// dépenses variables prévu / réel, dernières opérations, courbe du solde sur 12 mois, patrimoine.
import { kindByCategory, monthSummary, unplannedSummary } from '~/utils/budget'
import { monthLabel, monthName, monthNameShort } from '~/utils/dates'
import {
  balanceAria, balanceCaption, balanceHeadline, balanceSeries, balanceSubtitle, changeCaption, countsByKind,
  homeAlerts, homeBudget, homeFormula, operationsCount, previousMonth, recentOperations, remaining,
  remainingCaption, roundEur, savingCaption, savingsSummary, syncedLabel, type HomeCell, type KpiCaption,
  unplannedText,
} from '~/utils/home'
import { formatEur } from '~/utils/money'
import { budgetSheet } from '~/utils/sheet'
import { shortDate } from '~/utils/transactions'
import type { GroupKind } from '~/types/pocketbase'

definePageMeta({ sheet: 'Accueil' })

const finance = useFinance()
const { month, startDay, query } = useMonth()
const { user, signOut } = useAuth()
const { openQuickAdd } = useQuickAdd()
const { setFormula, clearFormula } = useFormula()

const data = finance.state
const status = computed(() => data.value.status)
const ready = computed(() => status.value === 'ready')
const empty = computed(() => ready.value && data.value.categories.length === 0)

const threshold = computed(() => user.value?.comfort_threshold ?? 10000)
const goal = computed(() => user.value?.saving_rate_goal ?? 30)

const cur = computed(() => monthSummary(data.value, month.value, startDay.value))
const prev = computed(() => monthSummary(data.value, previousMonth(month.value), startDay.value))
const sheet = computed(() => budgetSheet(data.value, month.value, startDay.value))
const hb = computed(() => homeBudget(sheet.value))
const alerts = computed(() => homeAlerts(hb.value))
// Imprévus du mois : « 2 imprévus · 170,00 € », à côté des alertes.
const unplanned = computed(() => unplannedText(unplannedSummary(
  data.value.transactions, kindByCategory(data.value.groups, data.value.categories), month.value, startDay.value)))
const left = computed(() => remaining(hb.value.variableTotal))
const recent = computed(() => recentOperations(data.value, month.value, startDay.value))
const savings = computed(() => savingsSummary(data.value, month.value, startDay.value))
const series = computed(() => balanceSeries(data.value, month.value, startDay.value))

type CaptionCell = 'income' | 'expenses' | 'saving' | 'remaining'
const captions = computed<Record<CaptionCell | 'balance' | 'balanceShort', KpiCaption>>(() => ({
  balance: balanceCaption(cur.value, prev.value),
  balanceShort: balanceCaption(cur.value, prev.value, true),
  income: changeCaption('income', cur.value, prev.value),
  expenses: changeCaption('expenses', cur.value, prev.value),
  saving: savingCaption(cur.value, goal.value),
  remaining: remainingCaption(hb.value.variableTotal),
}))
const toneClass = (c: KpiCaption) => (c.tone ? `mf-kpi__delta--${c.tone}` : '')

// Barre de formule : la cellule nommée sélectionnée (Solde par défaut, comme la maquette).
const selected = ref<HomeCell>('balance')
const groupNames = computed(() => {
  const out: Partial<Record<GroupKind, string>> = {}
  for (const g of [...data.value.groups].sort((a, b) => a.order - b.order)) out[g.kind] ??= g.name
  return out
})
function updateFormula() {
  if (!ready.value) return clearFormula()
  setFormula(homeFormula(selected.value, {
    summary: cur.value, budget: hb.value, groupNames: groupNames.value,
    counts: countsByKind(data.value, month.value, startDay.value),
  }))
}
watch([selected, cur, hb, ready], updateFormula, { immediate: true })
onBeforeUnmount(clearFormula)

// « Synchronisé il y a 2 min » : rafraîchi toutes les 30 s.
const now = ref(Date.now())
let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => { timer = setInterval(() => { now.value = Date.now() }, 30_000) })
onBeforeUnmount(() => clearInterval(timer))
const sub = computed(() => `${syncedLabel(data.value.syncedAt, now.value)} · ${operationsCount(recent.value.count).replace(/^Aucune/, 'aucune')}`)

const KPIS: { cell: CaptionCell, label: string, ref: string }[] = [
  { cell: 'income', label: 'Revenus', ref: 'B2' },
  { cell: 'expenses', label: 'Dépenses', ref: 'B3' },
  { cell: 'saving', label: 'Épargne et investissements', ref: 'B4' },
  { cell: 'remaining', label: 'Reste à dépenser', ref: 'B5' },
]
const kpiValue = (cell: CaptionCell) => {
  const s = cur.value
  return cell === 'income' ? s.income : cell === 'expenses' ? s.expenses : cell === 'saving' ? s.saving : left.value.amount
}

// Cellules du design system
const barClass = (state: string) => ({ 'mf-databar--warn': state === 'warn', 'mf-databar--over': state === 'over' })
const realClass = (r: { real: number, consumption: { state: string } }) => [
  'mf-amt', 'mf-num',
  { 'mf-zero': r.real === 0, 'mf-cell--bad': r.consumption.state === 'over', 'mf-cell--warn': r.consumption.state === 'warn' },
]
const totalPct = computed(() => hb.value.variableTotal?.pct ?? null)
const signedEur = (c: number) => (c === 0 ? formatEur(0) : formatEur(c, { signed: true }))
const gainClass = (c: number) => ['mf-amt', 'mf-num', c > 0 ? 'mf-cell--good' : c < 0 ? 'mf-cell--bad' : 'mf-zero']
const link = (path: string) => ({ path, query: query.value })
</script>

<template>
  <EmptyState
    v-if="empty"
    title="Aucune donnée pour l’instant"
    text="Reprenez votre fichier Excel pour retrouver votre historique, ou ajoutez une première opération."
  >
    <NuxtLink class="mf-btn mf-btn--primary linkbtn" to="/import">Importer un fichier Excel</NuxtLink>
    <button type="button" class="mf-btn mf-btn--secondary" @click="openQuickAdd">Ajouter une opération</button>
  </EmptyState>

  <div v-else-if="status === 'error'" class="mf-sheet mf-row home__error" role="alert">
    <span class="mf-field__help mf-field__help--error">{{ data.error }}</span>
    <button type="button" class="mf-btn mf-btn--secondary" @click="finance.load(true)">Réessayer</button>
  </div>

  <template v-else>
    <!-- Bureau -->
    <div class="pagehead shell-desktop">
      <div class="home__head">
        <h1 class="pagetitle">{{ monthLabel(month) }}</h1>
        <span class="pagesub">{{ ready ? sub : 'Chargement…' }}</span>
      </div>
      <div v-if="ready && (alerts.length || unplanned)" class="home__alerts">
        <span v-for="a in alerts" :key="a.categoryId" class="mf-badge" :class="a.state === 'over' ? 'mf-badge--negative' : 'mf-badge--warning'">{{ a.text }}</span>
        <NuxtLink v-if="unplanned" to="/operations" class="mf-badge mf-badge--warning home__unplanned">{{ unplanned }}</NuxtLink>
      </div>
    </div>

    <div class="mf-kpis home__kpis shell-desktop" role="group" aria-label="Cellules du mois">
      <button
        type="button"
        class="mf-kpi mf-kpi--hero home__kpi"
        :aria-pressed="selected === 'balance' ? 'true' : 'false'"
        @click="selected = 'balance'"
      >
        <span class="mf-kpi__head"><span class="mf-kpi__label">Solde disponible · {{ monthName(month) }}</span><span class="mf-ref">Solde</span></span>
        <template v-if="ready">
          <span class="mf-kpi__value mf-kpi__value--hero mf-num">{{ formatEur(cur.balance) }}</span>
          <span class="mf-kpi__delta" :class="toneClass(captions.balance)"><b v-if="captions.balance.strong" class="mf-num">{{ captions.balance.strong }}</b> {{ captions.balance.text }}</span>
        </template>
        <span v-else class="mf-skel" />
      </button>
      <button
        v-for="k in KPIS"
        :key="k.cell"
        type="button"
        class="mf-kpi home__kpi"
        :aria-pressed="selected === k.cell ? 'true' : 'false'"
        @click="selected = k.cell"
      >
        <span class="mf-kpi__head"><span class="mf-kpi__label">{{ k.label }}</span><span class="mf-ref">{{ k.ref }}</span></span>
        <template v-if="ready">
          <span class="mf-kpi__value mf-num">{{ formatEur(kpiValue(k.cell)) }}</span>
          <span class="mf-kpi__delta" :class="toneClass(captions[k.cell])"><b v-if="captions[k.cell].strong">{{ captions[k.cell].strong }}</b> {{ captions[k.cell].text }}</span>
        </template>
        <span v-else class="mf-skel" />
      </button>
    </div>

    <div class="cols shell-desktop">
      <div class="stack">
        <section class="mf-sheet" aria-labelledby="variables-title">
          <div id="variables-title" class="mf-sheet__title">
            <span>Dépenses variables · prévu et réel</span>
            <span v-if="alerts.length" class="mf-badge mf-badge--warning">{{ alerts.length }} {{ alerts.length > 1 ? 'alertes' : 'alerte' }}</span>
          </div>
          <div class="mf-scroll">
            <table class="mf-grid" :aria-busy="ready ? undefined : 'true'">
              <thead>
                <tr>
                  <th class="mf-rownum" scope="col"><span class="visually-hidden">Ligne</span></th>
                  <th scope="col">Catégorie</th>
                  <th class="mf-amt" scope="col">Prévu</th>
                  <th class="mf-amt mf-active" scope="col">Réel</th>
                  <th class="home__consumed" scope="col">Consommé</th>
                </tr>
              </thead>
              <tbody v-if="!ready">
                <tr v-for="i in 4" :key="i"><td class="mf-rownum">{{ i }}</td><td v-for="j in 4" :key="j"><span class="mf-skel" /></td></tr>
              </tbody>
              <tbody v-else>
                <tr v-if="!hb.variables.length">
                  <td class="mf-rownum">1</td>
                  <td colspan="4" class="mf-muted">Aucune dépense variable dans le budget.</td>
                </tr>
                <tr v-for="r in hb.variables" :key="r.categoryId">
                  <td class="mf-rownum">{{ r.local }}</td>
                  <th scope="row" class="home__rowhead">
                    <span class="mf-cat"><span class="mf-cat__dot" :style="{ background: `var(--${r.color})` }" />{{ r.name }}
                      <span v-if="r.archived" class="mf-badge">Archivée</span></span>
                  </th>
                  <td class="mf-amt mf-num" :class="{ 'mf-zero': r.plan === 0 }">{{ formatEur(r.plan) }}</td>
                  <td :class="realClass(r)">{{ formatEur(r.real) }}</td>
                  <td>
                    <div
                      v-if="r.consumption.pct !== null"
                      class="mf-databar"
                      :class="barClass(r.consumption.state)"
                      role="progressbar"
                      :aria-label="r.name"
                      :aria-valuenow="r.consumption.pct"
                      aria-valuemin="0"
                      aria-valuemax="100"
                      :aria-valuetext="`${r.consumption.pct} %`"
                    >
                      <div class="mf-databar__track"><div class="mf-databar__fill" :style="{ width: `${Math.min(r.consumption.pct, 100)}%` }" /></div>
                      <span :class="{ 'mf-zero': r.consumption.pct === 0 }">{{ r.consumption.pct }} %</span>
                    </div>
                    <span v-else-if="r.real > 0" class="mf-badge mf-badge--negative">Sans prévu</span>
                  </td>
                </tr>
                <tr v-if="hb.variableTotal" class="mf-total">
                  <td class="mf-rownum">{{ hb.variables.length + 1 }}</td>
                  <th scope="row" class="home__rowhead">Total variables</th>
                  <td class="mf-amt mf-num">{{ formatEur(hb.variableTotal.plan) }}</td>
                  <td class="mf-amt mf-num">{{ formatEur(hb.variableTotal.real) }}</td>
                  <td>
                    <div
                      v-if="totalPct !== null"
                      class="mf-databar"
                      role="progressbar"
                      aria-label="Total variables"
                      :aria-valuenow="totalPct"
                      aria-valuemin="0"
                      aria-valuemax="100"
                      :aria-valuetext="`${totalPct} %`"
                    >
                      <div class="mf-databar__track"><div class="mf-databar__fill" :style="{ width: `${Math.min(totalPct, 100)}%` }" /></div>
                      <span>{{ totalPct }} %</span>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <div class="home__foot">
            <span v-if="ready">Dépenses fixes : <b class="mf-num">{{ formatEur(hb.fixedTotal?.real ?? 0) }}</b> <span class="mf-muted">sur {{ formatEur(hb.fixedTotal?.plan ?? 0) }} prévus</span></span>
            <span v-else class="mf-skel" />
            <NuxtLink class="mf-btn mf-btn--ghost linkbtn" :to="link('/budget')">Ouvrir le budget</NuxtLink>
          </div>
        </section>

        <section class="mf-sheet" aria-labelledby="recent-title">
          <div id="recent-title" class="mf-sheet__title">
            <span>Dernières opérations</span>
            <NuxtLink v-if="recent.count" class="mf-btn mf-btn--ghost linkbtn home__titlebtn" :to="link('/operations')">Voir les {{ recent.count }}</NuxtLink>
          </div>
          <div class="mf-scroll">
            <table class="mf-grid">
              <thead>
                <tr>
                  <th class="mf-rownum" scope="col"><span class="visually-hidden">Ligne</span></th>
                  <th scope="col">Date</th>
                  <th scope="col">Libellé</th>
                  <th scope="col">Catégorie</th>
                  <th class="mf-amt" scope="col">Montant</th>
                </tr>
              </thead>
              <tbody v-if="!ready">
                <tr v-for="i in 5" :key="i"><td class="mf-rownum">{{ i }}</td><td v-for="j in 4" :key="j"><span class="mf-skel" /></td></tr>
              </tbody>
              <tbody v-else>
                <tr v-if="!recent.items.length">
                  <td class="mf-rownum">1</td>
                  <td colspan="4" class="mf-muted">Aucune opération en {{ monthName(month) }}.</td>
                </tr>
                <tr v-for="o in recent.items" :key="o.id">
                  <td class="mf-rownum">{{ o.n }}</td>
                  <td class="mf-num mf-muted">{{ shortDate(o.day) }}</td>
                  <td>{{ o.label }}</td>
                  <td><span class="mf-cat"><span class="mf-cat__dot" :style="{ background: `var(--${o.color})` }" />{{ o.categoryName }}</span></td>
                  <td class="mf-amt mf-num" :class="{ 'mf-in': o.amount > 0 }">{{ formatEur(o.amount, { signed: true }) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <div class="stack">
        <LineChart
          :loading="!ready"
          :title="ready ? balanceHeadline(series, threshold) : ''"
          :sub="ready ? balanceSubtitle(series) : ''"
          :description="ready ? balanceAria(series, threshold) : ''"
          :values="series.map((s) => s.balance)"
          :labels="series.map((s) => monthNameShort(s.month))"
          :threshold="threshold"
          :threshold-label="`Seuil de confort ${roundEur(threshold)}`"
        />

        <section class="mf-sheet" aria-labelledby="savings-title">
          <div id="savings-title" class="mf-sheet__title">
            <span>Patrimoine épargné</span>
            <NuxtLink class="mf-btn mf-btn--ghost linkbtn home__titlebtn" :to="link('/epargne')">Détail</NuxtLink>
          </div>
          <table class="mf-grid">
            <thead>
              <tr>
                <th scope="col">Support</th>
                <th class="mf-amt" scope="col">Versé</th>
                <th class="mf-amt" scope="col">Valeur</th>
                <th class="mf-amt" scope="col">Plus-value</th>
              </tr>
            </thead>
            <tbody v-if="!ready">
              <tr v-for="i in 3" :key="i"><td v-for="j in 4" :key="j"><span class="mf-skel" /></td></tr>
            </tbody>
            <tbody v-else>
              <tr v-if="!savings.rows.length">
                <td colspan="4" class="mf-muted">Aucun support d’épargne dans le budget.</td>
              </tr>
              <tr v-for="r in savings.rows" :key="r.categoryId">
                <th scope="row" class="home__rowhead"><span class="mf-cat"><span class="mf-cat__dot" :style="{ background: `var(--${r.color})` }" />{{ r.name }}</span></th>
                <td class="mf-amt mf-num" :class="{ 'mf-zero': r.paid === 0 }">{{ formatEur(r.paid) }}</td>
                <td class="mf-amt mf-num" :class="{ 'mf-zero': r.value === 0 }">{{ formatEur(r.value) }}</td>
                <td :class="gainClass(r.gain)">{{ signedEur(r.gain) }}</td>
              </tr>
              <tr v-if="savings.rows.length" class="mf-total">
                <th scope="row" class="home__rowhead">Total</th>
                <td class="mf-amt mf-num">{{ formatEur(savings.paid) }}</td>
                <td class="mf-amt mf-num">{{ formatEur(savings.value) }}</td>
                <td class="mf-amt mf-num">{{ signedEur(savings.gain) }}</td>
              </tr>
            </tbody>
          </table>
        </section>
      </div>
    </div>

    <!-- Mobile -->
    <h1 class="visually-hidden shell-mobile">Accueil · {{ monthLabel(month) }}</h1>
    <div v-if="ready && unplanned" class="home__alerts shell-mobile">
      <NuxtLink to="/operations" class="mf-badge mf-badge--warning home__unplanned">{{ unplanned }}</NuxtLink>
    </div>
    <div class="mf-kpis home__mkpis shell-mobile">
      <div class="mf-kpi mf-kpi--hero">
        <div class="mf-kpi__head"><span class="mf-kpi__label">Solde disponible</span><span class="mf-ref">Solde</span></div>
        <template v-if="ready">
          <span class="mf-kpi__value mf-kpi__value--hero mf-num">{{ formatEur(cur.balance) }}</span>
          <span class="mf-kpi__delta" :class="toneClass(captions.balanceShort)"><b v-if="captions.balanceShort.strong" class="mf-num">{{ captions.balanceShort.strong }}</b> {{ captions.balanceShort.text }}</span>
        </template>
        <span v-else class="mf-skel" />
      </div>
      <div v-for="k in KPIS.slice(0, 3)" :key="k.cell" class="mf-kpi home__mkpi">
        <span class="mf-kpi__label">{{ k.cell === 'saving' ? 'Épargne' : k.label }}</span>
        <span v-if="ready" class="mf-num home__mkpivalue">{{ formatEur(kpiValue(k.cell)) }}</span>
        <span v-else class="mf-skel" />
      </div>
    </div>

    <section class="mf-sheet shell-mobile" aria-labelledby="m-variables-title">
      <div id="m-variables-title" class="mf-sheet__title home__mtitle">
        <span>Variables</span>
        <span v-if="ready" class="mf-num mf-muted home__mreste">{{ left.amount < 0 ? `dépassé de ${formatEur(-left.amount)}` : `reste ${formatEur(left.amount)}` }}</span>
      </div>
      <table class="mf-grid home__mgrid">
        <tbody v-if="!ready">
          <tr v-for="i in 4" :key="i"><td><span class="mf-skel" /></td><td><span class="mf-skel" /></td></tr>
        </tbody>
        <tbody v-else>
          <tr v-if="!hb.variables.length"><td colspan="2" class="mf-muted">Aucune dépense variable dans le budget.</td></tr>
          <tr v-for="r in hb.variables" :key="r.categoryId">
            <th scope="row" class="home__rowhead home__mname">{{ r.name }}</th>
            <td class="home__mbar">
              <div
                v-if="r.consumption.pct !== null"
                class="mf-databar"
                :class="barClass(r.consumption.state)"
                role="progressbar"
                :aria-label="r.name"
                :aria-valuenow="r.consumption.pct"
                aria-valuemin="0"
                aria-valuemax="100"
                :aria-valuetext="`${r.consumption.pct} %`"
              >
                <div class="mf-databar__track"><div class="mf-databar__fill" :style="{ width: `${Math.min(r.consumption.pct, 100)}%` }" /></div>
                <span :class="{ 'mf-zero': r.consumption.pct === 0 }">{{ r.consumption.pct }} %</span>
              </div>
              <span v-else-if="r.real > 0" class="mf-badge mf-badge--negative">Sans prévu</span>
            </td>
          </tr>
        </tbody>
      </table>
    </section>

    <section class="mf-sheet shell-mobile" aria-labelledby="m-recent-title">
      <div id="m-recent-title" class="mf-sheet__title home__mtitle">
        <span>Dernières opérations</span>
        <NuxtLink class="mf-btn mf-btn--ghost linkbtn home__titlebtn" :to="link('/operations')">Tout voir</NuxtLink>
      </div>
      <table class="mf-grid home__mgrid">
        <tbody v-if="!ready">
          <tr v-for="i in 3" :key="i"><td><span class="mf-skel" /></td><td><span class="mf-skel" /></td></tr>
        </tbody>
        <tbody v-else>
          <tr v-if="!recent.items.length"><td colspan="2" class="mf-muted">Aucune opération en {{ monthName(month) }}.</td></tr>
          <tr v-for="o in recent.items.slice(0, 3)" :key="o.id">
            <td class="home__mop">
              <span class="home__mlabel">{{ o.label }}</span>
              <span class="mf-cat home__mmeta"><span class="mf-cat__dot" :style="{ background: `var(--${o.color})` }" />{{ o.categoryName }} · {{ shortDate(o.day) }}</span>
            </td>
            <td class="mf-amt mf-num" :class="{ 'mf-in': o.amount > 0 }">{{ formatEur(o.amount, { signed: true }) }}</td>
          </tr>
        </tbody>
      </table>
    </section>
  </template>

  <!-- Mobile : la barre du haut n'a pas la place ; la déconnexion se trouve en bas de l'Accueil. -->
  <div class="shell-mobile home__signout">
    <button type="button" class="mf-btn mf-btn--ghost" @click="signOut">
      <AppIcon name="logout" />Se déconnecter
    </button>
  </div>
</template>

<style scoped>
.home__head { display: flex; flex-direction: column; gap: 2px; }
.home__alerts { display: flex; gap: var(--space-2); flex-wrap: wrap; }
.home__unplanned { text-decoration: none; }
.home__unplanned:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 1px; }
/* Quatre cellules sous le solde : en auto-fit, le solde (1 / -1) garderait des colonnes vides à droite. */
.home__kpis { grid-template-columns: repeat(4, minmax(0, 1fr)); }
@media (max-width: 1023px) { .home__kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.home__error { justify-content: space-between; padding: var(--space-3) var(--space-4); }
/* Cellule nommée cliquable : un vrai bouton qui garde l'apparence de KpiCard. */
.home__kpi { border: 0; border-radius: 0; margin: 0; font: inherit; color: inherit; text-align: left; cursor: pointer; }
.home__kpi .mf-kpi__head { display: flex; }
.home__kpi:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: -2px; }
.home__kpi[aria-pressed="true"] .mf-ref { color: var(--brand); }
.home__rowhead { font-weight: inherit; text-align: left; background: inherit; }
.home__consumed { width: 34%; }
.home__foot { display: flex; justify-content: space-between; align-items: center; gap: var(--space-3); padding: 10px var(--space-4); border-top: 1px solid var(--grid); background: var(--surface-header); font-size: 13px; }
.home__titlebtn { height: 28px; }
.home__signout { display: flex; flex-direction: column; align-items: center; gap: var(--space-3); }
/* Mobile (Mobile-Accueil.dc.html) */
.home__mkpis { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.home__mkpi { padding: 10px var(--space-3); }
.home__mkpivalue { font: 600 15px/22px var(--font-sans); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.home__mtitle { padding: 10px var(--space-3); }
/* Cible tactile de 44 px (verifier-ecran) sans agrandir la barre de titre de la maquette (28 px visibles). */
.home__mtitle .home__titlebtn { padding: 0 6px; height: var(--control-height); margin: calc((28px - var(--control-height)) / 2) 0; }
.home__mreste { font: 400 12px/16px var(--font-sans); }
.home__mgrid td, .home__mgrid th { padding: 0 var(--space-3); }
.home__mname { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 0; width: 50%; }
.home__mbar { width: 50%; }
.home__mop { height: 48px; }
.home__mlabel { display: block; }
.home__mmeta { font-size: 12px; color: var(--ink-muted); }
.visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
</style>
