<script setup lang="ts">
// Import (étape 9) : reprise du fichier Excel « Budget mensuel » par l'assistant en trois étapes.
definePageMeta({ sheet: 'Import', month: false })

const finance = useFinance()
const status = computed(() => finance.state.value.status)
</script>

<template>
  <div class="pagehead">
    <div class="import__head">
      <h1 class="pagetitle">Importer un fichier Excel</h1>
      <span class="pagesub">Reprenez votre fichier « Budget mensuel » : un prévu par ligne et par mois, et pour les mois passés une opération de synthèse.</span>
    </div>
  </div>
  <section v-if="status !== 'ready'" class="mf-sheet import__loading" :aria-busy="status === 'loading' ? 'true' : undefined">
    <span v-if="status === 'loading'" class="mf-skel" />
    <p v-else-if="status === 'error'" class="mf-muted">{{ finance.state.value.error }}</p>
  </section>
  <ImportWizard v-else />
</template>

<style scoped>
.import__head { display: flex; flex-direction: column; gap: var(--space-1); }
.import__loading { padding: var(--space-4); }
</style>
