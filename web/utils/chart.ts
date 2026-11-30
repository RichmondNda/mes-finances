/**
 * Géométrie des graphiques SVG maison (design-system/components/Chart) : fonctions pures.
 * Repère des maquettes : viewBox 640 × 220, zone de tracé de x = 44 à 624 et de y = 16 à 192.
 */

export const PLOT = { left: 44, right: 624, top: 16, bottom: 192, width: 640, height: 220, axisY: 214 } as const

export interface Tick {
  /** Valeur en centimes. */
  value: number
  y: number
}

/** Pas « rond » (1, 2, 2,5 ou 5 × 10ⁿ euros) qui découpe l'étendue en quatre intervalles environ. */
export function niceStep(rangeCents: number, intervals = 4): number {
  const raw = Math.max(rangeCents, 100) / intervals
  const pow = 10 ** Math.floor(Math.log10(raw))
  for (const m of [1, 2, 2.5, 5, 10]) {
    if (m * pow >= raw) return Math.max(100, m * pow)
  }
  return 10 * pow
}

export interface YScale {
  min: number
  max: number
  ticks: Tick[]
  y: (cents: number) => number
}

const round = (v: number) => Math.round(v * 10) / 10
const fmt = (v: number) => v.toFixed(1)

/**
 * Échelle verticale qui contient toutes les valeurs et les repères (seuil), en graduations rondes.
 * Zéro est inclus sauf demande contraire (patrimoine : l'axe part près de la plus petite valeur).
 */
export function yScale(values: number[], marks: number[] = [], includeZero = true): YScale {
  const all = [...(includeZero || !values.length ? [0] : []), ...values, ...marks]
  const lo = Math.min(...all)
  let hi = Math.max(...all)
  if (hi === lo) hi = lo + 10000
  const step = niceStep(hi - lo)
  const min = Math.floor(lo / step) * step
  const max = Math.ceil(hi / step) * step
  const y = (v: number) => round(PLOT.bottom - ((v - min) / (max - min)) * (PLOT.bottom - PLOT.top))
  const ticks: Tick[] = []
  for (let v = min; v <= max; v += step) ticks.push({ value: v, y: y(v) })
  return { min, max, ticks, y }
}

/** Abscisse du point i sur n, répartis sur toute la largeur (un point seul se place à droite). */
export function xAt(i: number, n: number): number {
  if (n <= 1) return PLOT.right
  return round(PLOT.left + (i * (PLOT.right - PLOT.left)) / (n - 1))
}

export interface LinePoint {
  x: number
  y: number
  value: number
  /** Sous le seuil : contour `warning` (c-dot--low). */
  low: boolean
}

export interface LineChart {
  ticks: Tick[]
  points: LinePoint[]
  line: string
  area: string
  dots: string
  lowDots: string
  /** Ordonnée de la ligne de seuil ; null sans seuil. */
  thresholdY: number | null
  /** Série de comparaison (versé cumulé), tracée en pointillés ; vide sans comparaison. */
  compareLine: string
}

export interface LineChartOptions {
  /** Série de comparaison, de même longueur. */
  compare?: number[]
  /** Faut-il inclure zéro dans l'échelle (oui par défaut) ? */
  includeZero?: boolean
}

/** Cercle de rayon 3,5 tracé en chemin (un seul `<path>` pour tous les points, comme la maquette). */
function dotPath(p: LinePoint): string {
  return `M${fmt(p.x - 3.5)} ${fmt(p.y)} a3.5 3.5 0 1 0 7 0 a3.5 3.5 0 1 0 -7 0`
}

/** Courbe d'une série (centimes) avec un seuil facultatif (seuil de confort). */
export function lineChart(values: number[], threshold: number | null = null, options: LineChartOptions = {}): LineChart {
  const hasThreshold = threshold !== null && threshold > 0
  const compare = options.compare ?? []
  const scale = yScale([...values, ...compare], hasThreshold ? [threshold] : [], options.includeZero ?? true)
  const points: LinePoint[] = values.map((value, i) => ({
    x: xAt(i, values.length),
    y: scale.y(value),
    value,
    low: hasThreshold && value < threshold,
  }))
  const path = (pts: { x: number, y: number }[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${fmt(p.x)} ${fmt(p.y)}`).join(' ')
  const line = path(points)
  const area = points.length
    ? `${line} L${fmt(points.at(-1)!.x)} ${PLOT.bottom} L${fmt(points[0]!.x)} ${PLOT.bottom} Z`
    : ''
  return {
    ticks: scale.ticks,
    points,
    line,
    area,
    dots: points.filter((p) => !p.low).map(dotPath).join(' '),
    lowDots: points.filter((p) => p.low).map(dotPath).join(' '),
    thresholdY: hasThreshold ? scale.y(threshold) : null,
    compareLine: path(compare.map((v, i) => ({ x: xAt(i, compare.length), y: scale.y(v) }))),
  }
}

export interface Bar {
  x: number
  y: number
  width: number
  value: number
  /** Au-delà du repère (moyenne + 15 %) : `c-real--over`. */
  high: boolean
  /** Centre de la barre, pour l'étiquette de l'axe. */
  cx: number
}

export interface BarChart {
  ticks: Tick[]
  bars: Bar[]
  normal: string
  high: string
  /** Ordonnée du trait de moyenne ; null sans moyenne. */
  averageY: number | null
}

/**
 * Barres verticales (dépenses mensuelles) : une case par valeur sur toute la largeur, barres de
 * 30 au plus, centrées. Les valeurs au-delà de `highAbove` sont mises en évidence.
 */
export function barChart(values: number[], average: number | null, highAbove = Infinity, slots = values.length): BarChart {
  const scale = yScale(values, average !== null ? [average] : [])
  const slot = (PLOT.right - PLOT.left) / Math.max(slots, 1)
  const width = Math.min(30, round(slot * 0.62))
  const offset = slots - values.length
  const bars: Bar[] = values.map((value, i) => {
    const cx = round(PLOT.left + slot * (i + offset) + slot / 2)
    return { x: round(cx - width / 2), y: scale.y(value), width, value, high: value > highAbove, cx }
  })
  const rect = (b: Bar) => `M${fmt(b.x)} ${fmt(b.y)} h${width} V${PLOT.bottom} h-${width} Z`
  return {
    ticks: scale.ticks,
    bars,
    normal: bars.filter((b) => !b.high && b.value > 0).map(rect).join(' '),
    high: bars.filter((b) => b.high && b.value > 0).map(rect).join(' '),
    averageY: average !== null ? scale.y(average) : null,
  }
}
