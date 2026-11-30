<script setup lang="ts">
// « Mettre à jour une valeur » (maquette Epargne.dc.html) : relevé de valeur d'un support à la date
// du jour, et son objectif (facultatif). Le support suit la cellule sélectionnée dans la grille.
import { formatEurInput, parseEur } from '~/utils/money'
import type { SavingRow } from '~/utils/savings'
import { MAX_AMOUNT } from '~/utils/transactions'
import AmountInput from './AmountInput.vue'

const props = defineProps<{
  rows: SavingRow[]
  /** Référence de la cellule Valeur du support (« D3 »). */
  cellRef: string
  /** « 30/11/2026 » : date du relevé. */
  dateLabel: string
  saving?: boolean
}>()
const selected = defineModel<string>('selected', { required: true })
const emit = defineEmits<{ submit: [value: { category: string, value: number, goal: number }] }>()

const row = computed(() => props.rows.find((r) => r.categoryId === selected.value))
const valueText = ref('')
const goalText = ref('')
const errors = ref<{ value?: string, goal?: string }>({})
const amount = ref<InstanceType<typeof AmountInput> | null>(null)
const select = ref<HTMLSelectElement | null>(null)

/** Recharge les valeurs du support choisi (et efface la saisie en cours : Annuler). */
function reset() {
  valueText.value = row.value ? formatEurInput(row.value.value) : ''
  goalText.value = row.value && row.value.goal > 0 ? formatEurInput(row.value.goal) : ''
  errors.value = {}
}
watch(row, reset, { immediate: true })

function onSubmit() {
  const value = parseEur(valueText.value)
  const goal = goalText.value.trim() === '' ? 0 : parseEur(goalText.value)
  errors.value = {}
  if (!valueText.value.trim()) errors.value.value = 'Saisissez la valeur relevée.'
  else if (value === null || value < 0) errors.value.value = 'Cette valeur n’est pas valide. Exemple : 5 038,60.'
  else if (value > MAX_AMOUNT) errors.value.value = 'La valeur dépasse 1 000 000 €. Vérifiez la saisie.'
  if (goal === null || goal < 0) errors.value.goal = 'Cet objectif n’est pas valide. Exemple : 10 000.'
  else if (goal > MAX_AMOUNT) errors.value.goal = 'L’objectif dépasse 1 000 000 €. Vérifiez la saisie.'
  if (errors.value.value) return amount.value?.focus()
  if (errors.value.goal || !row.value) return
  emit('submit', { category: row.value.categoryId, value: value!, goal: goal! })
}

defineExpose({ focus: () => select.value?.focus(), focusValue: () => { amount.value?.focus(); amount.value?.select() } })
</script>

<template>
  <section class="mf-sheet" aria-labelledby="valuation-title">
    <div id="valuation-title" class="mf-sheet__title">
      <span>Mettre à jour une valeur</span>
      <span class="mf-ref">{{ cellRef }}</span>
    </div>
    <form v-if="rows.length" class="valuation" novalidate @submit.prevent="onSubmit">
      <div class="mf-field">
        <label class="mf-field__label" for="valuation-support">Support</label>
        <select id="valuation-support" ref="select" v-model="selected" class="mf-input">
          <option v-for="r in rows" :key="r.categoryId" :value="r.categoryId">{{ r.name }}</option>
        </select>
      </div>
      <AmountInput
        id="valuation-value"
        ref="amount"
        v-model="valueText"
        sens="eq"
        allow-zero
        :label="`Valeur au ${dateLabel}`"
        :error="errors.value"
        help="Relevé sur votre espace bancaire ou courtier. La plus-value se recalcule toute seule."
      />
      <div class="mf-field">
        <label class="mf-field__label" for="valuation-goal">Objectif en euros (facultatif)</label>
        <input
          id="valuation-goal"
          v-model="goalText"
          class="mf-input mf-num"
          :class="{ 'mf-input--error': errors.goal }"
          inputmode="decimal"
          autocomplete="off"
          placeholder="Aucun"
          :aria-invalid="errors.goal ? 'true' : undefined"
          :aria-describedby="errors.goal ? 'valuation-goal-error' : 'valuation-goal-help'"
        >
        <span v-if="errors.goal" id="valuation-goal-error" class="mf-field__help mf-field__help--error">{{ errors.goal }}</span>
        <span v-else id="valuation-goal-help" class="mf-field__help">Laissez vide pour ne pas suivre d’objectif.</span>
      </div>
      <div class="valuation__actions">
        <button type="button" class="mf-btn mf-btn--secondary" @click="reset">Annuler</button>
        <button type="submit" class="mf-btn mf-btn--primary" :class="{ 'mf-btn--loading': saving }" :aria-busy="saving ? 'true' : undefined" :disabled="saving">Enregistrer</button>
      </div>
    </form>
    <p v-else class="mf-muted valuation__empty">Ajoutez d’abord une ligne au groupe Épargne et investissements, dans le budget.</p>
  </section>
</template>

<style scoped>
.valuation { display: flex; flex-direction: column; gap: 14px; padding: var(--space-4); }
.valuation__actions { display: flex; gap: var(--space-2); justify-content: flex-end; }
.valuation__empty { margin: 0; padding: var(--space-4); font-size: 13px; }
</style>
