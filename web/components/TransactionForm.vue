<script setup lang="ts">
// Formulaire d'une opération (saisie rapide et modification) : sens, montant en premier,
// catégorie (récentes d'abord), date (aujourd'hui par défaut), libellé facultatif,
// marque « imprévu », et aperçu en direct de l'effet sur le budget de la catégorie.
import { computed, reactive, ref, watch } from 'vue'
import AmountInput from './AmountInput.vue'
import AppTabs from './AppTabs.vue'
import CategoryChips from './CategoryChips.vue'
import type { BudgetRecord, CategoryGroupRecord, CategoryRecord, TransactionRecord } from '~/types/pocketbase'
import { kindByCategory, planByCategory, realByCategory } from '~/utils/budget'
import { monthName, monthOfDate } from '~/utils/dates'
import { parseEur } from '~/utils/money'
import { categoriesForSens, kindAccepts, previewText, validateDraft, type DraftErrors, type Sens } from '~/utils/transactions'
import type { DraftPayload } from '~/composables/useTransactions'

export interface FormInitial {
  sens: Sens
  amountText: string
  category: string | null
  day: string
  label: string
  /** Opération marquée « imprévu ». */
  unplanned: boolean
}

const props = defineProps<{
  id: string
  initial: FormInitial
  groups: CategoryGroupRecord[]
  categories: CategoryRecord[]
  transactions: TransactionRecord[]
  budgets: BudgetRecord[]
  startDay: number
  /** Opération modifiée : exclue du réel pour l'aperçu. */
  editingId?: string | null
  /** Mise en page mobile (plein écran) : champs plus grands. */
  large?: boolean
}>()
const emit = defineEmits<{ submit: [payload: DraftPayload, sens: Sens] }>()

const form = reactive<FormInitial>({ ...props.initial })
const errors = ref<DraftErrors>({})
const amountInput = ref<InstanceType<typeof AmountInput> | null>(null)

const SENS_OPTIONS = [
  { value: 'out' as Sens, label: 'Dépense' },
  { value: 'in' as Sens, label: 'Revenu' },
  { value: 'withdraw' as Sens, label: 'Retrait' },
]
// Signe affiché devant le montant : un retrait revient sur le solde disponible.
const amountSens = computed(() => (form.sens === 'out' ? 'out' : 'in'))

const others = computed(() => props.transactions.filter((t) => t.id !== props.editingId))
const options = computed(() => {
  const list = categoriesForSens(props.groups, props.categories, others.value, form.sens)
  // En modification, la catégorie d'origine reste proposée même archivée.
  if (form.category && !list.some((c) => c.id === form.category)) {
    const c = props.categories.find((x) => x.id === form.category)
    const kind = c ? kindByCategory(props.groups, [c])[c.id] : undefined
    if (c && kind && kindAccepts(kind, form.sens)) list.unshift({ id: c.id, name: c.name, color: c.color, kind })
  }
  return list
})

// Changer de sens : la catégorie choisie doit appartenir au nouveau sens.
watch(() => form.sens, () => {
  if (!options.value.some((c) => c.id === form.category)) form.category = options.value[0]?.id ?? null
})
// Une catégorie par défaut (la plus récente) dès que les données sont là.
// Ce choix automatique fait partie de l'état de départ : il ne rend pas le formulaire « modifié ».
const autoCategory = ref<string | null>(null)
watch(options, (list) => {
  if (!form.category && list.length) form.category = autoCategory.value = list[0]!.id
}, { immediate: true })

const amount = computed(() => parseEur(form.amountText))
const selected = computed(() => options.value.find((c) => c.id === form.category) ?? null)
const month = computed(() => (/^\d{4}-\d{2}-\d{2}$/.test(form.day) ? monthOfDate(form.day, props.startDay) : null))
const preview = computed(() => {
  if (!selected.value || !month.value) return ''
  const real = realByCategory(others.value, month.value, props.startDay)[selected.value.id] ?? 0
  const plan = planByCategory(props.budgets, month.value)[selected.value.id] ?? 0
  const a = amount.value !== null && amount.value > 0 ? amount.value : null
  return previewText({ kind: selected.value.kind, plan, real, amount: a !== null && form.sens === 'withdraw' ? -a : a })
})

const dirty = computed(() => (Object.keys(props.initial) as (keyof FormInitial)[]).some((k) =>
  k === 'category' ? form.category !== (props.initial.category ?? autoCategory.value) : form[k] !== props.initial[k]))

/** Vérifie et envoie ; en cas d'erreur, le focus va au premier champ à corriger. */
function submit() {
  errors.value = validateDraft({ amount: amount.value, category: form.category, day: form.day, label: form.label }, form.amountText)
  if (errors.value.amount) return amountInput.value?.focus()
  if (errors.value.category || errors.value.day) return
  emit('submit', {
    category: form.category!, day: form.day, amount: amount.value!, label: form.label,
    withdrawal: form.sens === 'withdraw', unplanned: form.unplanned,
  }, form.sens)
}

function reset(next: FormInitial) {
  Object.assign(form, next)
  errors.value = {}
}

defineExpose({ submit, dirty, reset, focusAmount: () => amountInput.value?.focus(), month, day: computed(() => form.day) })
</script>

<template>
  <form class="txform" :class="{ 'txform--large': large }" novalidate @submit.prevent="submit">
    <AppTabs v-model="form.sens" class="txform__sens" :options="SENS_OPTIONS" label="Sens de l'opération" />

    <AmountInput :id="`${id}-amount`" ref="amountInput" v-model="form.amountText" :sens="amountSens" :error="errors.amount" />

    <CategoryChips :id="`${id}-category`" v-model="form.category" :options="options" :error="errors.category" />

    <div class="txform__pair">
      <div class="mf-field">
        <label class="mf-field__label" :for="`${id}-day`">Date</label>
        <input
          :id="`${id}-day`"
          v-model="form.day"
          class="mf-input"
          :class="{ 'mf-input--error': errors.day }"
          type="date"
          required
          :aria-invalid="errors.day ? 'true' : undefined"
          :aria-describedby="errors.day ? `${id}-day-error` : undefined"
        >
        <span v-if="errors.day" :id="`${id}-day-error`" class="mf-field__help mf-field__help--error">{{ errors.day }}</span>
      </div>
      <div class="mf-field">
        <label class="mf-field__label" :for="`${id}-label`">Libellé</label>
        <input :id="`${id}-label`" v-model="form.label" class="mf-input" type="text" placeholder="Facultatif" maxlength="200" autocomplete="off">
      </div>
    </div>

    <div class="txform__flag">
      <button
        :id="`${id}-unplanned`"
        type="button"
        class="mf-chip"
        :aria-pressed="form.unplanned ? 'true' : 'false'"
        :aria-describedby="`${id}-unplanned-help`"
        @click="form.unplanned = !form.unplanned"
      >
        Imprévu
      </button>
      <span :id="`${id}-unplanned-help`" class="mf-field__help">Marque une opération que vous n’aviez pas prévue.</span>
    </div>

    <div v-if="preview" class="txform__preview" aria-live="polite">
      <span class="mf-muted">Après cette opération<template v-if="month"> · {{ monthName(month) }}</template></span>
      <span class="mf-num"><b>{{ selected?.name }}</b> · {{ preview }}</span>
    </div>

    <!-- Entrée dans un champ enregistre. -->
    <button type="submit" hidden tabindex="-1" aria-hidden="true" />
  </form>
</template>

<style scoped>
.txform { display: flex; flex-direction: column; gap: var(--space-4); }
.txform__pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-3); }
.txform__sens { align-self: flex-start; }
.txform--large .txform__sens { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); align-self: stretch; }
.txform__flag { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-2); }
@media (max-width: 767px) {
  /* Cible tactile de 44 px. */
  .txform__flag .mf-chip { height: var(--control-height); }
}
.txform--large .txform__sens :deep(.mf-tab) { height: var(--control-height); }
.txform__preview {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: var(--space-2);
  padding: var(--space-2) var(--space-3);
  border: 1px solid var(--grid);
  border-radius: var(--radius-sm);
  background: var(--surface-header);
}
</style>
