<script setup lang="ts">
// Couleur d'un groupe du budget (Dialog) : 8 couleurs du design system en puces (CategoryChip),
// comme dans CategoryDialog. Le focus va sur la couleur actuelle ; Échap ou « Annuler » ferme.
import { nextTick, ref, watch } from 'vue'
import type { ChartColor } from '~/types/pocketbase'
import { CHART_COLORS } from '~/utils/categories'

export interface GroupColorRequest { groupId: string, groupName: string, color: ChartColor }

const props = defineProps<{ request: GroupColorRequest | null, saving?: boolean }>()
const emit = defineEmits<{ cancel: [], submit: [color: ChartColor] }>()

const dialog = ref<HTMLDialogElement | null>(null)
const chips = ref<HTMLElement | null>(null)
const color = ref<ChartColor>('chart-1')

watch(() => props.request, async (r) => {
  await nextTick()
  if (!dialog.value) return
  if (r) {
    color.value = r.color
    if (!dialog.value.open) dialog.value.showModal()
    await nextTick()
    chips.value?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus()
  } else if (dialog.value.open) {
    dialog.value.close()
  }
}, { immediate: true })

function onCancel(e: Event) {
  e.preventDefault()
  emit('cancel')
}
</script>

<template>
  <dialog ref="dialog" class="groupcolor" aria-labelledby="groupcolor-title" @cancel="onCancel">
    <form v-if="request" class="mf-dialog" @submit.prevent="emit('submit', color)">
      <div class="mf-dialog__body groupcolor__body">
        <h2 id="groupcolor-title" class="mf-dialog__title groupcolor__title">Couleur du groupe « {{ request.groupName }} »</h2>
        <p id="groupcolor-help" class="mf-muted groupcolor__help">Elle repère les lignes du groupe et teinte son en-tête et sa ligne de total.</p>
        <div ref="chips" class="groupcolor__colors" role="group" aria-labelledby="groupcolor-title" aria-describedby="groupcolor-help">
          <button
            v-for="c in CHART_COLORS"
            :key="c.value"
            type="button"
            class="mf-chip"
            :aria-pressed="color === c.value ? 'true' : 'false'"
            @click="color = c.value"
          >
            <span class="mf-chip__dot" :style="{ background: `var(--${c.value})` }" />{{ c.label }}
          </button>
        </div>
      </div>
      <div class="mf-dialog__foot">
        <button type="button" class="mf-btn mf-btn--secondary" @click="emit('cancel')">Annuler</button>
        <button type="submit" class="mf-btn mf-btn--primary" :class="{ 'mf-btn--loading': saving }" :aria-busy="saving ? 'true' : undefined">
          <span v-if="saving" class="mf-spinner" aria-hidden="true" />Enregistrer
        </button>
      </div>
    </form>
  </dialog>
</template>

<style scoped>
.groupcolor { color: var(--ink); padding: 0; border: 0; background: transparent; width: min(100% - 2 * var(--space-4), 480px); max-width: none; }
.groupcolor::backdrop { background: var(--scrim); }
.groupcolor__body { display: flex; flex-direction: column; gap: var(--space-3); }
.groupcolor__title, .groupcolor__help { margin: 0; }
.groupcolor__help { font-size: 13px; line-height: 18px; }
.groupcolor__colors { display: flex; flex-wrap: wrap; gap: var(--space-2); }
</style>
