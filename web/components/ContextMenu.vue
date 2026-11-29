<script setup lang="ts">
// ContextMenu : clic droit sur une ligne. Flèches haut et bas, Entrée valide, Échap ferme.
// L'action destructive vient en dernier, après un séparateur.
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import AppIcon, { type IconName } from './AppIcon.vue'

export interface MenuItem {
  id: string
  label: string
  icon: IconName
  kbd?: string
  danger?: boolean
}

const props = defineProps<{ open: boolean, x: number, y: number, label: string, items: MenuItem[] }>()
const emit = defineEmits<{ select: [id: string], close: [] }>()
const menu = ref<HTMLDivElement | null>(null)
const active = ref(0)
const pos = ref({ left: 0, top: 0 })

function focusItem(i: number) {
  active.value = i
  menu.value?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')[i]?.focus()
}

watch(() => props.open, async (open) => {
  if (!open) return
  await nextTick()
  const el = menu.value
  if (!el) return
  // Le menu reste dans la fenêtre.
  const { innerWidth: w, innerHeight: h } = window
  pos.value = { left: Math.min(props.x, w - el.offsetWidth - 8), top: Math.min(props.y, h - el.offsetHeight - 8) }
  focusItem(0)
  setTimeout(() => document.addEventListener('pointerdown', onOutside), 0)
}, { immediate: true })

function onOutside(e: PointerEvent) {
  if (menu.value && !menu.value.contains(e.target as Node)) emit('close')
}
watch(() => props.open, (open) => { if (!open) document.removeEventListener('pointerdown', onOutside) })
onBeforeUnmount(() => document.removeEventListener('pointerdown', onOutside))

function onKey(e: KeyboardEvent) {
  const n = props.items.length
  if (e.key === 'ArrowDown') focusItem((active.value + 1) % n)
  else if (e.key === 'ArrowUp') focusItem((active.value - 1 + n) % n)
  else if (e.key === 'Home') focusItem(0)
  else if (e.key === 'End') focusItem(n - 1)
  else if (e.key === 'Escape' || e.key === 'Tab') emit('close')
  else return
  e.preventDefault()
  e.stopPropagation()
}
</script>

<template>
  <div
    v-if="open"
    ref="menu"
    class="mf-menu context-menu"
    role="menu"
    :aria-label="label"
    :style="{ left: `${pos.left}px`, top: `${pos.top}px` }"
    @keydown="onKey"
    @contextmenu.prevent
  >
    <template v-for="(item, i) in items" :key="item.id">
      <div v-if="item.danger && i > 0" class="mf-menu__sep" role="separator" />
      <button
        type="button"
        class="mf-menu__item"
        :class="{ 'mf-menu__item--danger': item.danger }"
        role="menuitem"
        tabindex="-1"
        :data-active="active === i ? '' : undefined"
        @mouseenter="active = i"
        @focus="active = i"
        @click="emit('select', item.id)"
      >
        <AppIcon :name="item.icon" /><span>{{ item.label }}</span><kbd>{{ item.kbd }}</kbd>
      </button>
    </template>
  </div>
</template>

<style scoped>
.context-menu { position: fixed; z-index: 30; }
</style>
