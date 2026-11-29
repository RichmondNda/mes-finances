<script setup lang="ts">
// Page de démonstration de l'étape 1 : vérifie le chargement du design system
// (grille mf-grid, polices, thèmes clair et sombre). Données : maquette SheetGrid.
import { formatEur, isZeroAmount } from '~/utils/money'

definePageMeta({ public: true })

type Kind = 'fixed' | 'variable'
interface Row { name: string, color: string, kind: Kind, plan: number, real: number }

const rows: Row[] = [
  { name: 'Logement', color: 'chart-1', kind: 'fixed', plan: 77000, real: 77000 },
  { name: 'Alimentation', color: 'chart-2', kind: 'variable', plan: 25000, real: 16840 },
  { name: 'Transport', color: 'chart-3', kind: 'fixed', plan: 8640, real: 8640 },
  { name: 'Restaurants et sorties', color: 'chart-6', kind: 'variable', plan: 10000, real: 9200 },
  { name: 'Shopping', color: 'chart-5', kind: 'variable', plan: 12000, real: 13650 },
]

const pct = (plan: number, real: number) => (plan > 0 ? Math.round((real / plan) * 100) : 0)
const pctText = (p: number) => `${p} %`
// Provisoire : la règle définitive (consumption) arrive à l'étape 3 dans utils/budget.ts.
const stateClass = (r: Row) => {
  if (r.kind !== 'variable') return ''
  const p = (r.real / r.plan) * 100
  return p > 100 ? 'mf-cell--bad' : p >= 90 ? 'mf-cell--warn' : ''
}
const alerts = rows.filter((r) => stateClass(r) !== '').length

const totalPlan = rows.reduce((s, r) => s + r.plan, 0)
const totalReal = rows.reduce((s, r) => s + r.real, 0)
const selected = ref('Alimentation')

type Theme = 'system' | 'light' | 'dark'
const theme = ref<Theme>('system')
onMounted(() => {
  try {
    const t = localStorage.getItem('mf-theme')
    if (t === 'light' || t === 'dark') theme.value = t
  } catch {}
})
function setTheme(t: Theme) {
  theme.value = t
  try {
    if (t === 'system') localStorage.removeItem('mf-theme')
    else localStorage.setItem('mf-theme', t)
  } catch {}
  ;(window as unknown as { __mfApplyTheme?: () => void }).__mfApplyTheme?.()
}
const themes: { value: Theme, label: string }[] = [
  { value: 'light', label: 'Clair' },
  { value: 'dark', label: 'Sombre' },
  { value: 'system', label: 'Système' },
]
</script>

<template>
  <main class="content">
    <div class="pagehead">
      <div>
        <h1 class="pagetitle">Démonstration du design system</h1>
        <div class="pagesub">Étape 1 · grille, polices et thèmes</div>
      </div>
      <div role="group" aria-label="Thème" class="demo__themes">
        <button
          v-for="t in themes"
          :key="t.value"
          type="button"
          class="mf-btn"
          :class="theme === t.value ? 'mf-btn--primary' : 'mf-btn--secondary'"
          :aria-pressed="theme === t.value"
          @click="setTheme(t.value)"
        >
          {{ t.label }}
        </button>
      </div>
    </div>

    <div class="mf-sheet">
      <div class="mf-sheet__title">
        Dépenses · novembre 2026 <span class="mf-badge mf-badge--warning">{{ alerts }} alertes</span>
      </div>
      <div class="mf-scroll">
        <table class="mf-grid mf-grid--sticky">
          <thead>
            <tr>
              <th class="mf-rownum" />
              <th class="mf-sticky-col">Catégorie</th>
              <th class="mf-amt mf-active">Prévu</th>
              <th class="mf-amt mf-active">Réel</th>
              <th class="mf-amt">Écart</th>
              <th class="mf-amt" style="text-align: right">Consommé</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(r, i) in rows" :key="r.name" @click="selected = r.name">
              <td class="mf-rownum">{{ i + 1 }}</td>
              <td class="mf-sticky-col">
                <span class="mf-cat"><span class="mf-cat__dot" :style="{ background: `var(--${r.color})` }" />{{ r.name }}</span>
              </td>
              <td class="mf-amt mf-num">{{ formatEur(r.plan) }}</td>
              <td class="mf-amt mf-num" :class="{ 'mf-cell--selected': selected === r.name }">{{ formatEur(r.real) }}</td>
              <td class="mf-amt mf-num" :class="stateClass(r)">
                <span v-if="isZeroAmount(r.plan - r.real)" class="mf-zero">{{ formatEur(0) }}</span>
                <template v-else>{{ formatEur(r.plan - r.real, { signed: true }) }}</template>
              </td>
              <td class="mf-num" :class="stateClass(r)" style="text-align: right">{{ pctText(pct(r.plan, r.real)) }}</td>
            </tr>
            <tr class="mf-total">
              <td class="mf-rownum">{{ rows.length + 1 }}</td>
              <td class="mf-sticky-col">Total</td>
              <td class="mf-amt mf-num">{{ formatEur(totalPlan) }}</td>
              <td class="mf-amt mf-num">{{ formatEur(totalReal) }}</td>
              <td class="mf-amt mf-num">{{ formatEur(totalPlan - totalReal, { signed: true }) }}</td>
              <td class="mf-num" style="text-align: right">{{ pctText(pct(totalPlan, totalReal)) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <p class="mf-muted">
      Comptable : <span class="mf-num">{{ formatEur(-5430, { accounting: true }) }}</span> ·
      Négatif : <span class="mf-num">{{ formatEur(-5430) }}</span> ·
      Mono : <span class="mf-ref">C14</span>
    </p>
  </main>
</template>

<style scoped>
.demo__themes { display: flex; gap: var(--space-2); }
</style>
