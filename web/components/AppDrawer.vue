<script setup lang="ts">
// Drawer : panneau latéral à droite sur ordinateur, plein écran depuis le bas sur mobile.
// <dialog> modal : focus piégé, fond voilé (scrim), focus rendu à l'élément d'origine à la fermeture.
// Échap (événement cancel) demande la fermeture : le parent décide (modifications non enregistrées).
import { nextTick, ref, watch } from 'vue'
import AppIcon from './AppIcon.vue'

const props = defineProps<{ open: boolean, title: string, reference?: string }>()
const emit = defineEmits<{ requestClose: [], opened: [] }>()
const dialog = ref<HTMLDialogElement | null>(null)

watch(() => props.open, async (open) => {
  await nextTick()
  if (!dialog.value) return
  if (open && !dialog.value.open) {
    dialog.value.showModal()
    emit('opened')
  }
  else if (!open && dialog.value.open) dialog.value.close()
}, { immediate: true })

function onCancel(e: Event) {
  e.preventDefault()
  emit('requestClose')
}

/** Un clic sur le voile (hors du panneau) demande aussi la fermeture. */
function onClick(e: MouseEvent) {
  if (e.target === dialog.value) emit('requestClose')
}
</script>

<template>
  <dialog ref="dialog" class="drawer" aria-labelledby="drawer-title" @cancel="onCancel" @click="onClick">
    <aside v-if="open" class="mf-drawer drawer__panel">
      <div class="mf-drawer__head">
        <h2 id="drawer-title" class="mf-drawer__title drawer__title">{{ title }}</h2>
        <span v-if="reference" class="mf-ref">{{ reference }}</span>
        <button type="button" class="mf-iconbtn" aria-label="Fermer" @click="emit('requestClose')"><AppIcon name="close" /></button>
      </div>
      <div class="mf-drawer__body drawer__body">
        <slot />
      </div>
      <div class="mf-drawer__foot">
        <slot name="foot" />
      </div>
    </aside>
  </dialog>
</template>

<style scoped>
.drawer {
  color: var(--ink); /* <dialog> prend sinon CanvasText, illisible en thème sombre. */
  position: fixed;
  inset: 0 0 0 auto;
  width: min(400px, 100%);
  max-width: none;
  height: 100%;
  max-height: none;
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
}
.drawer::backdrop { background: var(--scrim); }
.drawer__panel { width: 100%; height: 100%; box-sizing: border-box; }
.drawer__title { margin: 0; flex: 1; }
.drawer__body { flex: 1 1 auto; overflow-y: auto; }
.drawer[open] .drawer__panel { animation: drawer-in var(--duration-base) ease-out; }
@keyframes drawer-in { from { transform: translateX(100%); } to { transform: none; } }

@media (max-width: 767px) {
  .drawer { inset: 0; width: 100%; }
  .drawer[open] .drawer__panel { animation-name: drawer-up; border-left: 0; }
  @keyframes drawer-up { from { transform: translateY(100%); } to { transform: none; } }
}
@media (prefers-reduced-motion: reduce) {
  .drawer[open] .drawer__panel { animation: none; }
}
</style>
