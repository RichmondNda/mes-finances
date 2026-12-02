<script setup lang="ts">
// Coque de l'application (maquettes/styles/app.css) : barre du haut, barre de formule,
// onglets de feuille sur bureau ; en-tête compact et BottomNav sur mobile.
import ShortcutsDialog from '~/components/ShortcutsDialog.vue'
import { shortcutFor } from '~/utils/shortcuts'
import { MOBILE_NAV, SHEETS } from '~/utils/navigation'
import { periodLabel } from '~/utils/history'

const route = useRoute()
const { label: monthLabel, shortLabel: monthShort, month, current: currentMonth, allowFuture, canNext, prev, next, goTo, query } = useMonth()
// Feuille sur une période (Historique) : le sélecteur affiche les 12 mois qui finissent au mois choisi.
const label = computed(() => (route.meta.period ? periodLabel(month.value) : monthLabel.value))
const shortLabel = computed(() => (route.meta.period ? periodLabel(month.value, true) : monthShort.value))
const { formula } = useFormula()
const { openQuickAdd } = useQuickAdd()
const { signOut } = useAuth()
const finance = useFinance()
const { toast, dismiss } = useToast()
const { undoLast } = useUndo()
const { request, answer } = useConfirm()

const showMonth = computed(() => route.meta.month !== false)
const currentSheet = computed(() => route.path.replace(/\/+$/, '') || '/')
const help = ref<InstanceType<typeof ShortcutsDialog> | null>(null)

useHead(() => ({ title: route.meta.sheet ? `${route.meta.sheet} · Mes Finances` : 'Mes Finances' }))

function onKeydown(e: KeyboardEvent) {
  if (document.querySelector('dialog[open], [role="menu"], .mf-monthpop')) return
  const action = shortcutFor(e)
  if (!action) return
  e.preventDefault()
  if (action === 'undo') undoLast()
  else if (action === 'new') openQuickAdd()
  else if (action === 'prevMonth' && showMonth.value) prev()
  else if (action === 'nextMonth' && showMonth.value) next()
  else if (action === 'help') help.value?.open()
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  finance.load()
})
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <div class="app shell">
    <!-- Bureau -->
    <header class="topbar shell-desktop">
      <span class="mark" aria-hidden="true">MF</span>
      <span class="appname">Mes Finances</span>
      <MonthPicker v-if="showMonth" :label="label" :month="month" :current="currentMonth" :allow-future="allowFuture" :next-disabled="!canNext" @prev="prev" @next="next" @select="goTo" />
      <span class="spacer" />
      <!-- Actions propres à la feuille (Budget : « Copier sur décembre »). -->
      <div id="topbar-actions" class="topbar-actions" />
      <NuxtLink class="mf-btn mf-btn--secondary linkbtn" to="/import">Importer</NuxtLink>
      <button type="button" class="mf-btn mf-btn--primary" @click="openQuickAdd">
        <AppIcon name="plus" />Ajouter une opération
      </button>
      <button type="button" class="mf-btn mf-btn--ghost" @click="signOut">
        <AppIcon name="logout" />Se déconnecter
      </button>
    </header>
    <div class="formularow shell-desktop">
      <FormulaBar :name="formula.name" :parts="formula.parts" />
    </div>

    <!-- Mobile -->
    <header class="phone-head shell-mobile">
      <span class="shell__brand"><span class="mark" aria-hidden="true">MF</span><span class="appname">Mes Finances</span></span>
      <MonthPicker v-if="showMonth" class="shell__month" :label="shortLabel" :month="month" :current="currentMonth" :allow-future="allowFuture" :next-disabled="!canNext" @prev="prev" @next="next" @select="goTo" />
    </header>

    <main class="content">
      <slot />
    </main>

    <SheetTabs class="foot shell-desktop" :items="SHEETS" :current="currentSheet" :query="query" />
    <BottomNav class="foot shell-mobile" :before="MOBILE_NAV.before" :after="MOBILE_NAV.after" :current="currentSheet" :query="query" @ajouter="openQuickAdd" />

    <ShortcutsDialog ref="help" />
    <TransactionDrawer />
    <ConfirmDialog :request="request" @answer="answer" />
    <AppToast :message="toast" @dismiss="dismiss" />
  </div>
</template>

<style scoped>
.shell { min-height: 100vh; min-height: 100dvh; }
.shell__brand { display: flex; align-items: center; gap: var(--space-2); }
.shell__brand .appname { margin: 0; }
/* En-tête mobile : le mois abrégé tient à côté de la marque sur 390 px. */
.shell__month :deep(.mf-month__label) { min-width: 0; }
</style>
