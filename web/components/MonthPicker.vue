<script setup lang="ts">
// MonthPicker : trois cellules soudées, précédent, mois, suivant.
// Avec `month`, le libellé ouvre un panneau : l'année et ses 12 mois, pour aller à n'importe quel mois
// en deux clics (design-system/components/MonthPicker/README.md, « Choisir un mois directement »).
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { monthGrid } from '~/utils/dates'
import AppIcon from './AppIcon.vue'

const props = defineProps<{
  label: string
  /** Mois suivant interdit (au-delà du mois en cours, sauf sur Budget). */
  nextDisabled?: boolean
  prevDisabled?: boolean
  /** Mois affiché (« AAAA-MM ») : active le choix direct. */
  month?: string
  /** Mois en cours. */
  current?: string
  /** Mois futurs permis (écran Budget). */
  allowFuture?: boolean
}>()
const emit = defineEmits<{ prev: [], next: [], select: [month: string] }>()

const root = ref<HTMLElement | null>(null)
const labelBtn = ref<HTMLButtonElement | null>(null)
const grid = ref<HTMLElement | null>(null)
const open = ref(false)
const year = ref(0)
const popId = `monthpop-${Math.random().toString(36).slice(2, 8)}`

const currentMonth = computed(() => props.current ?? props.month ?? '')
const cells = computed(() => monthGrid(year.value, { selected: props.month ?? '', current: currentMonth.value, allowFuture: !!props.allowFuture }))
const nextYearDisabled = computed(() => !props.allowFuture && year.value >= Number(currentMonth.value.slice(0, 4)))

function focusMonth(index: number) {
  nextTick(() => grid.value?.querySelectorAll<HTMLButtonElement>('.mf-monthpop__month')[index]?.focus())
}

/** Mois qui reçoit le focus à l'ouverture : le mois affiché, sinon le mois en cours, sinon le premier permis. */
function initialIndex() {
  const list = cells.value
  const i = list.findIndex((c) => c.selected)
  if (i >= 0) return i
  const j = list.findIndex((c) => c.current)
  return j >= 0 ? j : Math.max(0, list.findIndex((c) => !c.disabled))
}

function show() {
  year.value = Number(props.month!.slice(0, 4))
  open.value = true
  focusMonth(initialIndex())
}

function close(returnFocus = true) {
  open.value = false
  if (returnFocus) nextTick(() => labelBtn.value?.focus())
}

function changeYear(delta: number, keepIndex?: number) {
  if (delta > 0 && nextYearDisabled.value) return
  year.value += delta
  if (keepIndex !== undefined) {
    const enabled = cells.value[keepIndex]?.disabled ? cells.value.findLastIndex((c) => !c.disabled) : keepIndex
    focusMonth(Math.max(0, enabled))
  }
}

function choose(key: string) {
  emit('select', key)
  close()
}

function onGridKey(ev: KeyboardEvent, index: number) {
  const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 }
  if (ev.key in moves) {
    const to = index + moves[ev.key]!
    if (to >= 0 && to < 12 && !cells.value[to]!.disabled) focusMonth(to)
  } else if (ev.key === 'PageUp') changeYear(-1, index)
  else if (ev.key === 'PageDown') changeYear(1, index)
  else if (ev.key === 'Home') focusMonth(0)
  else if (ev.key === 'End') focusMonth(Math.max(0, cells.value.findLastIndex((c) => !c.disabled)))
  else if (ev.key === 'Escape') close()
  else return
  ev.preventDefault()
  ev.stopPropagation()
}

function onPanelKey(ev: KeyboardEvent) {
  if (ev.key !== 'Escape') return
  ev.preventDefault()
  ev.stopPropagation()
  close()
}

// Clic en dehors : le panneau se ferme sans changer de mois.
function onOutside(ev: PointerEvent) {
  if (root.value && !root.value.contains(ev.target as Node)) close(false)
}
watch(open, (o) => {
  if (o) document.addEventListener('pointerdown', onOutside)
  else document.removeEventListener('pointerdown', onOutside)
})
onBeforeUnmount(() => document.removeEventListener('pointerdown', onOutside))
</script>

<template>
  <div ref="root" class="monthpicker">
    <div class="mf-month">
      <button type="button" aria-label="Mois précédent" :disabled="prevDisabled" @click="$emit('prev')">
        <AppIcon name="chevron-left" />
      </button>
      <button
        v-if="month"
        ref="labelBtn"
        type="button"
        class="mf-month__label mf-month__label--button"
        aria-haspopup="dialog"
        :aria-expanded="open ? 'true' : 'false'"
        :aria-controls="open ? popId : undefined"
        title="Choisir le mois"
        @click="open ? close() : show()"
      >
        <span aria-live="polite">{{ label }}</span>
        <AppIcon name="chevron-down" />
      </button>
      <span v-else class="mf-month__label" aria-live="polite">{{ label }}</span>
      <button
        type="button"
        aria-label="Mois suivant"
        :disabled="nextDisabled"
        :title="nextDisabled ? 'Ce mois n’a pas encore commencé' : undefined"
        @click="$emit('next')"
      >
        <AppIcon name="chevron-right" />
      </button>
    </div>

    <div v-if="open" :id="popId" class="mf-monthpop monthpicker__pop" role="dialog" aria-label="Choisir le mois" @keydown="onPanelKey">
      <div class="mf-monthpop__year">
        <button type="button" aria-label="Année précédente" @click="changeYear(-1)"><AppIcon name="chevron-left" /></button>
        <span aria-live="polite">{{ year }}</span>
        <button type="button" aria-label="Année suivante" :disabled="nextYearDisabled" @click="changeYear(1)"><AppIcon name="chevron-right" /></button>
      </div>
      <div ref="grid" class="mf-monthpop__grid">
        <button
          v-for="(c, i) in cells"
          :key="c.key"
          type="button"
          class="mf-monthpop__month"
          :class="{ 'mf-monthpop__month--current': c.current }"
          :aria-label="c.label"
          :aria-current="c.selected ? 'true' : undefined"
          :disabled="c.disabled"
          :title="c.disabled ? 'Ce mois n’a pas encore commencé' : undefined"
          @click="choose(c.key)"
          @keydown="onGridKey($event, i)"
        >
          {{ c.short }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* État désactivé repris des maquettes (opacité 0,4). */
.mf-month button:disabled { opacity: 0.4; cursor: not-allowed; }
.monthpicker { position: relative; display: inline-flex; }
.monthpicker__pop { position: absolute; top: calc(100% + var(--space-1)); left: 50%; transform: translateX(-50%); z-index: 30; }
.mf-month__label--button :deep(svg) { width: 14px; height: 14px; color: var(--ink-muted); }
@media (max-width: 767px) {
  .monthpicker__pop { left: auto; right: 0; transform: none; }
  .monthpicker__pop .mf-monthpop__month, .monthpicker__pop .mf-monthpop__year, .monthpicker__pop .mf-monthpop__year button { height: 44px; }
}
</style>
