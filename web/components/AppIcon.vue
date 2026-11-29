<script setup lang="ts">
// Icônes au trait, style Lucide (grille 24, trait 1,75), reprises du design system.
// Décoratives : une icône accompagne toujours un mot, ou son bouton porte un aria-label.
import { computed } from 'vue'

const PATHS = {
  home: ['M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z'],
  budget: ['M21 12A9 9 0 1 1 12 3v9z', 'M15 3.5A9 9 0 0 1 20.5 9H15z'],
  operations: ['M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01'],
  saving: ['m22 7-8.5 8.5-5-5L2 17', 'M16 7h6v6'],
  history: [
    'M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0 0 4h14a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2',
    'M3 5v14a2 2 0 0 0 2 2h14a1 1 0 0 0 1-1v-4',
  ],
  plus: ['M12 5v14M5 12h14'],
  'chevron-left': ['m15 18-6-6 6-6'],
  'chevron-right': ['m9 18 6-6-6-6'],
  logout: ['M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4', 'm16 17 5-5-5-5', 'M21 12H9'],
} as const

export type IconName = keyof typeof PATHS

const props = withDefaults(defineProps<{ name: IconName, strokeWidth?: number }>(), { strokeWidth: 1.75 })
const paths = computed(() => PATHS[props.name])
</script>

<template>
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" :stroke-width="strokeWidth" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path v-for="d in paths" :key="d" :d="d" />
  </svg>
</template>
