<script setup lang="ts">
// CategoryChip : choix d'une catégorie ; récentes d'abord, nom toujours écrit en entier.
import type { CategoryChoice } from '~/utils/transactions'

const props = defineProps<{ id: string, options: CategoryChoice[], error?: string }>()
const model = defineModel<string | null>({ required: true })
</script>

<template>
  <div class="mf-field">
    <span :id="`${props.id}-label`" class="mf-field__label">Catégorie</span>
    <div
      class="chips"
      role="group"
      :aria-labelledby="`${props.id}-label`"
      :aria-describedby="error ? `${props.id}-error` : undefined"
    >
      <button
        v-for="c in props.options"
        :key="c.id"
        type="button"
        class="mf-chip"
        :aria-pressed="model === c.id ? 'true' : 'false'"
        @click="model = c.id"
      >
        <span class="mf-chip__dot" :style="{ background: `var(--${c.color})` }" />{{ c.name }}
      </button>
    </div>
    <span v-if="error" :id="`${props.id}-error`" class="mf-field__help mf-field__help--error">{{ error }}</span>
  </div>
</template>

<style scoped>
.chips { display: flex; flex-wrap: wrap; gap: var(--space-2); }
@media (max-width: 767px) {
  /* Cibles tactiles de 44 px. */
  .chips .mf-chip { height: var(--control-height); }
}
</style>
