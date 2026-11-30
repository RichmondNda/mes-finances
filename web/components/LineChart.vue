<script setup lang="ts">
// Chart, courbe d'une série dans le temps (design-system/components/Chart) : une série en `brand`,
// aire teintée, seuil pointillé `warning` étiqueté, quadrillage horizontal, points sous le seuil
// en contour `warning`. Étiquettes : le dernier point (maquette Main.dc.html) et le plus bas.
import { lineChart, PLOT } from '~/utils/chart'
import { formatEur } from '~/utils/money'

const props = withDefaults(defineProps<{
  /** Constat (« Le solde remonte depuis septembre… »), pas le sujet. */
  title: string
  /** Mesure et période. */
  sub: string
  /** Ce que montre le graphique, pour les lecteurs d'écran. */
  description: string
  /** Valeurs en centimes, de la plus ancienne à la plus récente. */
  values: number[]
  /** Étiquette de l'axe horizontal de chaque valeur (« déc. »). */
  labels: string[]
  /** Seuil en centimes ; null ou 0 : pas de seuil. */
  threshold?: number | null
  /** Texte du seuil (« Seuil de confort 100 € »). */
  thresholdLabel?: string
  loading?: boolean
  /** Série de comparaison (versé cumulé), en pointillés `border-strong`. */
  compare?: number[]
  /** Légende (deux codes visuels ou plus) : libellés de la série et de la comparaison. */
  legend?: { value: string, compare: string }
  /** Points sur la courbe (Accueil) ; sans points pour le patrimoine (maquette Épargne). */
  dots?: boolean
  /** L'échelle part-elle de zéro ? */
  includeZero?: boolean
  /** Étiqueter le point le plus bas (en plus du dernier). */
  labelLow?: boolean
}>(), { threshold: null, thresholdLabel: '', loading: false, compare: undefined, legend: undefined, dots: true, includeZero: true, labelLow: true })

const chart = computed(() => lineChart(props.values, props.threshold ?? null, { compare: props.compare, includeZero: props.includeZero }))
const whole = (cents: number) => formatEur(cents, { whole: true })
const tick = (cents: number) => formatEur(cents, { whole: true, unit: false })

/** Points étiquetés : le dernier, et le plus bas s'il est ailleurs. */
const labelled = computed(() => {
  const pts = chart.value.points
  if (!pts.length) return []
  const lastI = pts.length - 1
  let lowI = 0
  pts.forEach((p, i) => { if (p.value < pts[lowI]!.value) lowI = i })
  const last = pts[lastI]!
  const out: (typeof last & { anchor: 'end' | 'middle', dx: number, dy: number })[] = [
    { ...last, anchor: 'end', dx: -6, dy: last.y < 30 ? 20 : -12 },
  ]
  if (props.labelLow && lowI !== lastI && pts.length > 2) {
    const p = pts[lowI]!
    out.push({ ...p, anchor: 'middle', dx: 0, dy: p.y < 30 ? 20 : -10 })
  }
  return out
})
</script>

<template>
  <section class="mf-sheet mf-chart" :aria-busy="loading ? 'true' : undefined">
    <template v-if="loading">
      <span class="mf-skel chart__skel-title" />
      <span class="mf-skel chart__skel-sub" />
      <span class="mf-skel chart__skel-plot" />
    </template>
    <template v-else>
      <span class="mf-chart__title">{{ title }}</span>
      <span v-if="sub" class="mf-chart__sub">{{ sub }}</span>
      <div v-if="legend" class="mf-legend">
        <span><i class="chart__key-value" />{{ legend.value }}</span>
        <span><i class="chart__key-compare" />{{ legend.compare }}</span>
      </div>
      <svg :viewBox="`0 0 ${PLOT.width} ${PLOT.height}`" role="img" :aria-label="description">
        <template v-for="t in chart.ticks" :key="t.value">
          <line v-if="t.y !== chart.thresholdY" class="c-grid" :x1="PLOT.left" :x2="PLOT.right" :y1="t.y" :y2="t.y" />
          <text :x="PLOT.left - 8" :y="t.y + 4" text-anchor="end">{{ tick(t.value) }}</text>
        </template>
        <template v-if="chart.thresholdY !== null">
          <line class="c-threshold" :x1="PLOT.left" :x2="PLOT.right" :y1="chart.thresholdY" :y2="chart.thresholdY" />
          <text class="c-warn" :x="PLOT.left + 111" :y="chart.thresholdY - 6">{{ thresholdLabel }}</text>
        </template>
        <path v-if="chart.compareLine" class="c-plan" :d="chart.compareLine" />
        <path class="c-area" :d="chart.area" />
        <path class="c-line" :d="chart.line" />
        <template v-if="dots">
          <path v-if="chart.dots" class="c-dot" :d="chart.dots" />
          <path v-if="chart.lowDots" class="c-dot c-dot--low" :d="chart.lowDots" />
        </template>
        <text
          v-for="p in labelled"
          :key="`l${p.x}`"
          class="c-label"
          :x="p.x + p.dx"
          :y="p.y + p.dy"
          :text-anchor="p.anchor"
        >{{ whole(p.value) }}</text>
        <text v-for="(p, i) in chart.points" :key="`x${i}`" :x="p.x" :y="PLOT.axisY" text-anchor="middle">{{ labels[i] }}</text>
      </svg>
    </template>
  </section>
</template>

<style scoped>
.chart__skel-title { width: 60%; }
.chart__skel-sub { width: 40%; }
.chart__skel-plot { width: 100%; aspect-ratio: 640 / 220; height: auto; }
/* Légende de la maquette Épargne : aplat `brand` (valeur), contour pointillé `border-strong` (versé). */
.chart__key-value { background: var(--brand); }
.chart__key-compare { border: 1.25px dashed var(--border-strong); }
</style>
