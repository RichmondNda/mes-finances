<script setup lang="ts">
// FormulaBar : comment le chiffre sélectionné est calculé. Lecture seule.
// Les termes nommés ({ term }) s'affichent en `brand`.
export type FormulaPart = string | { term: string }

defineProps<{
  /** Nom de la cellule (« Solde ») ou référence (« D3 »). */
  name: string
  parts: FormulaPart[]
}>()
</script>

<template>
  <div class="mf-formula" role="status" aria-label="Barre de formule">
    <span class="mf-formula__name">{{ name }}</span>
    <span class="mf-formula__fx" aria-hidden="true">fx</span>
    <span class="mf-formula__expr"><template v-for="(p, i) in parts" :key="i"><b v-if="typeof p === 'object'">{{ p.term }}</b><template v-else>{{ p }}</template></template></span>
  </div>
</template>
