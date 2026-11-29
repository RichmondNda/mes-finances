<script setup lang="ts">
// MonthPicker : trois cellules soudées, précédent, mois, suivant.
import AppIcon from './AppIcon.vue'

defineProps<{
  label: string
  /** Mois suivant interdit (au-delà du mois en cours, sauf sur Budget). */
  nextDisabled?: boolean
  prevDisabled?: boolean
}>()
defineEmits<{ prev: [], next: [] }>()
</script>

<template>
  <div class="mf-month">
    <button type="button" aria-label="Mois précédent" :disabled="prevDisabled" @click="$emit('prev')">
      <AppIcon name="chevron-left" />
    </button>
    <span class="mf-month__label" aria-live="polite">{{ label }}</span>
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
</template>

<style scoped>
/* État désactivé repris des maquettes (opacité 0,4). */
.mf-month button:disabled { opacity: 0.4; cursor: not-allowed; }
</style>
