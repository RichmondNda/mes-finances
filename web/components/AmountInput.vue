<script setup lang="ts">
// AmountInput : le montant présenté comme une cellule en édition. Saisi positif ; le sens donne le signe.
// La virgule et le point sont acceptés ; à la sortie du champ, l'affichage se normalise en virgule.
import { ref } from 'vue'
import { formatEurInput, parseEur } from '~/utils/money'

const props = withDefaults(defineProps<{
  id: string
  /** Sens du montant ; « eq » : une valeur (relevé d'épargne), signe « = ». */
  sens: 'out' | 'in' | 'eq'
  error?: string
  label?: string
  help?: string
  /** Le zéro est-il un montant valide (valeur d'un support) ? */
  allowZero?: boolean
}>(), { label: 'Montant', help: '', error: '', allowZero: false })
const model = defineModel<string>({ required: true })
const input = ref<HTMLInputElement | null>(null)

function normalize() {
  const cents = parseEur(model.value)
  if (cents !== null && (cents > 0 || (props.allowZero && cents === 0))) model.value = formatEurInput(cents)
}

defineExpose({ focus: () => input.value?.focus(), select: () => input.value?.select() })
</script>

<template>
  <div class="mf-field">
    <label :for="props.id" class="mf-field__label">{{ label }}</label>
    <div class="mf-amount" :class="{ 'amount--error': error }">
      <span class="mf-amount__sign" :class="{ 'mf-amount__sign--in': sens !== 'out' }" aria-hidden="true">{{ sens === 'in' ? '+' : sens === 'eq' ? '=' : '−' }}</span>
      <input
        :id="props.id"
        ref="input"
        v-model="model"
        class="mf-amount__value mf-num"
        inputmode="decimal"
        autocomplete="off"
        enterkeyhint="done"
        placeholder="0,00"
        :aria-invalid="error ? 'true' : undefined"
        :aria-describedby="error ? `${props.id}-error` : help ? `${props.id}-help` : undefined"
        @blur="normalize"
      >
      <span class="mf-amount__unit">€</span>
    </div>
    <span v-if="error" :id="`${props.id}-error`" class="mf-field__help mf-field__help--error">{{ error }}</span>
    <span v-else-if="help" :id="`${props.id}-help`" class="mf-field__help">{{ help }}</span>
  </div>
</template>

<style scoped>
/* Erreur : le cadre de la cellule passe en `negative`, comme mf-cell--error. */
.amount--error { border-color: var(--negative); }
</style>
