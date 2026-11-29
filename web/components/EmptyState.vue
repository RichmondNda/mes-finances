<script setup lang="ts">
// EmptyState : une feuille sans données ; le titre nomme ce qui manque, le texte propose le chemin le plus court.
defineProps<{ title: string, text: string }>()
</script>

<template>
  <div class="mf-empty">
    <div class="mf-empty__card">
      <span class="mf-empty__title">{{ title }}</span>
      <span class="mf-empty__text">{{ text }}</span>
      <div v-if="$slots.default" class="mf-row empty__actions">
        <slot />
      </div>
    </div>
  </div>
</template>

<style scoped>
.empty__actions { justify-content: center; padding: var(--space-2) 0 0; }
</style>
