<script setup lang="ts">
// Toast : une seule notification à la fois, en bas de l'écran.
import AppIcon from './AppIcon.vue'
import type { ToastMessage } from '~/composables/useToast'

defineProps<{ message: ToastMessage | null }>()
defineEmits<{ dismiss: [] }>()
</script>

<template>
  <div class="toast-region">
    <div
      v-if="message"
      :key="message.id"
      class="mf-toast"
      :class="message.kind === 'positive' ? 'mf-toast--positive' : 'mf-toast--negative'"
      :role="message.kind === 'positive' ? 'status' : 'alert'"
    >
      <span class="mf-toast__icon"><AppIcon :name="message.kind === 'positive' ? 'check-circle' : 'alert'" /></span>
      <span class="mf-toast__text">{{ message.text }}</span>
      <button v-if="message.action" type="button" class="mf-btn mf-btn--ghost" @click="message.action.run()">{{ message.action.label }}</button>
      <button v-if="message.kind === 'negative'" type="button" class="mf-iconbtn" aria-label="Fermer la notification" @click="$emit('dismiss')">
        <AppIcon name="close" />
      </button>
    </div>
  </div>
</template>

<style scoped>
/* Au-dessus des onglets (bureau) et de la BottomNav (mobile). */
.toast-region {
  position: fixed;
  left: var(--space-4);
  right: var(--space-4);
  bottom: calc(var(--space-12) + var(--space-4) + env(safe-area-inset-bottom, 0px));
  z-index: 40;
  display: flex;
  justify-content: center;
  pointer-events: none;
}
.toast-region .mf-toast { pointer-events: auto; width: 100%; box-sizing: border-box; }
</style>
