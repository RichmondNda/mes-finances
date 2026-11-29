<script setup lang="ts">
// Dialog : role="alertdialog", le focus va sur « Annuler », Échap annule.
import { nextTick, ref, watch } from 'vue'
import type { ConfirmRequest } from '~/composables/useConfirm'

const props = defineProps<{ request: ConfirmRequest | null }>()
const emit = defineEmits<{ answer: [ok: boolean] }>()
const dialog = ref<HTMLDialogElement | null>(null)
const cancelBtn = ref<HTMLButtonElement | null>(null)

watch(() => props.request, async (r) => {
  await nextTick()
  if (!dialog.value) return
  if (r && !dialog.value.open) {
    dialog.value.showModal()
    cancelBtn.value?.focus()
  } else if (!r && dialog.value.open) {
    dialog.value.close()
  }
}, { immediate: true })

function onCancel(e: Event) {
  e.preventDefault()
  emit('answer', false)
}
</script>

<template>
  <dialog ref="dialog" class="confirm" role="alertdialog" aria-labelledby="confirm-title" aria-describedby="confirm-text" @cancel="onCancel">
    <div v-if="request" class="mf-dialog">
      <div class="mf-dialog__body">
        <h2 id="confirm-title" class="mf-dialog__title">{{ request.title }}</h2>
        <p id="confirm-text" class="mf-muted confirm__text">{{ request.text }}</p>
      </div>
      <div class="mf-dialog__foot">
        <button ref="cancelBtn" type="button" class="mf-btn mf-btn--secondary" @click="emit('answer', false)">{{ request.cancelLabel ?? 'Annuler' }}</button>
        <button type="button" class="mf-btn" :class="request.danger ? 'mf-btn--danger' : 'mf-btn--primary'" @click="emit('answer', true)">{{ request.confirmLabel }}</button>
      </div>
    </div>
  </dialog>
</template>

<style scoped>
.confirm { color: var(--ink); padding: 0; border: 0; background: transparent; width: min(100% - 2 * var(--space-4), 420px); max-width: none; }
.confirm::backdrop { background: var(--scrim); }
.confirm .mf-dialog__title, .confirm__text { margin: 0; }
</style>
