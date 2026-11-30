<script setup lang="ts">
// Chart, barres verticales (design-system/components/Chart, maquette Historique.dc.html) : barres
// `c-real`, en `c-real--over` au-delà du repère, trait de moyenne en encre, étiquette du maximum.
import { barChart, PLOT } from '~/utils/chart'
import { formatEur } from '~/utils/money'

const props = withDefaults(defineProps<{
  /** Constat (« Mars et mai ont été les mois les plus dépensiers »). */
  title: string
  sub: string
  /** Ce que montre le graphique, pour les lecteurs d'écran. */
  description: string
  /** Valeurs en centimes. */
  values: number[]
  labels: string[]
  /** Moyenne en centimes (trait horizontal) ; null : pas de trait. */
  average?: number | null
  /** Au-delà : barre mise en évidence. */
  highAbove?: number
  loading?: boolean
}>(), { average: null, highAbove: Infinity, loading: false })

const chart = computed(() => barChart(props.values, props.average, props.highAbove))
const tick = (cents: number) => formatEur(cents, { whole: true, unit: false })
/** Étiquette du maximum, au-dessus de sa barre. */
const max = computed(() => chart.value.bars.reduce<(typeof chart.value.bars)[number] | null>((m, b) => (!m || b.value > m.value ? b : m), null))
</script>

<template>
  <section class="mf-sheet mf-chart" :aria-busy="loading ? 'true' : undefined">
    <template v-if="loading">
      <span class="mf-skel bars__skel-title" />
      <span class="mf-skel bars__skel-sub" />
      <span class="mf-skel bars__skel-plot" />
    </template>
    <template v-else>
      <span class="mf-chart__title">{{ title }}</span>
      <span class="mf-chart__sub">{{ sub }}</span>
      <svg :viewBox="`0 0 ${PLOT.width} ${PLOT.height}`" role="img" :aria-label="description">
        <template v-for="t in chart.ticks" :key="t.value">
          <line class="c-grid" :x1="PLOT.left" :x2="PLOT.right" :y1="t.y" :y2="t.y" />
          <text :x="PLOT.left - 8" :y="t.y + 4" text-anchor="end">{{ tick(t.value) }}</text>
        </template>
        <path v-if="chart.normal" class="c-real" :d="chart.normal" />
        <path v-if="chart.high" class="c-real c-real--over" :d="chart.high" />
        <line v-if="chart.averageY !== null" class="c-threshold bars__average" :x1="PLOT.left" :x2="PLOT.right" :y1="chart.averageY" :y2="chart.averageY" />
        <text v-if="max && max.value > 0" class="c-label" :x="max.cx" :y="Math.max(max.y - 6, 12)" text-anchor="middle">{{ formatEur(max.value, { whole: true }) }}</text>
        <text v-for="(b, i) in chart.bars" :key="i" :x="b.cx" :y="PLOT.axisY" text-anchor="middle">{{ labels[i] }}</text>
      </svg>
    </template>
  </section>
</template>

<style scoped>
.bars__skel-title { width: 60%; }
.bars__skel-sub { width: 40%; }
.bars__skel-plot { width: 100%; aspect-ratio: 640 / 220; height: auto; }
/* Trait de moyenne : pointillé du seuil, en encre (maquette : style="stroke: var(--ink)"). */
.mf-chart .bars__average { stroke: var(--ink); }
</style>
