<script setup lang="ts">
// Feuille pas encore construite : titre de la feuille et état vide qui annonce l'étape.
// Provisoire, remplacé écran par écran (étapes 5 à 9).
defineProps<{ title: string, sub?: string, step: number, what: string }>()
</script>

<template>
  <div class="pagehead">
    <div class="placeholder__head">
      <h1 class="pagetitle">{{ title }}</h1>
      <span v-if="sub" class="pagesub">{{ sub }}</span>
    </div>
    <slot name="actions" />
  </div>
  <EmptyState :title="`${what} arrive à l'étape ${step}`" text="Cette feuille n'est pas encore construite. La navigation, le mois et les raccourcis fonctionnent déjà." />
</template>

<style scoped>
.placeholder__head { display: flex; flex-direction: column; gap: var(--space-1); }
</style>
