<script setup lang="ts">
// Ajouter ou modifier une ligne du budget (Dialog) : nom, couleur proposée (modifiable), prévu du mois.
// Le focus va sur le nom ; Échap ou « Annuler » ferme sans enregistrer.
import { computed, nextTick, reactive, ref, watch } from 'vue'
import type { CategoryRecord, ChartColor } from '~/types/pocketbase'
import { CHART_COLORS, validateCategoryName } from '~/utils/categories'
import { monthName } from '~/utils/dates'
import { parseEur } from '~/utils/money'
import { MAX_AMOUNT } from '~/utils/transactions'

export interface CategoryDialogRequest {
  mode: 'add' | 'edit'
  groupId: string
  groupName: string
  month: string
  /** Ligne modifiée (mode edit). */
  id?: string
  name?: string
  color: ChartColor
}

const props = defineProps<{ request: CategoryDialogRequest | null, categories: CategoryRecord[], saving?: boolean }>()
const emit = defineEmits<{
  cancel: []
  submit: [value: { name: string, color: ChartColor, plan: number }]
}>()

const dialog = ref<HTMLDialogElement | null>(null)
const nameInput = ref<HTMLInputElement | null>(null)
const form = reactive({ name: '', color: 'chart-1' as ChartColor, plan: '' })
const errors = reactive<{ name?: string, plan?: string }>({})

watch(() => props.request, async (r) => {
  await nextTick()
  if (!dialog.value) return
  if (r) {
    Object.assign(form, { name: r.name ?? '', color: r.color, plan: '' })
    errors.name = errors.plan = undefined
    if (!dialog.value.open) dialog.value.showModal()
    await nextTick()
    nameInput.value?.focus()
    nameInput.value?.select()
  } else if (dialog.value.open) {
    dialog.value.close()
  }
}, { immediate: true })

const title = computed(() => (props.request?.mode === 'edit' ? 'Modifier la ligne' : `Ajouter une ligne aux ${props.request?.groupName.toLowerCase() ?? ''}`))

function submit() {
  const r = props.request
  if (!r) return
  errors.name = validateCategoryName(form.name, props.categories, r.groupId, r.id) ?? undefined
  let plan = 0
  errors.plan = undefined
  if (r.mode === 'add' && form.plan.trim()) {
    const cents = parseEur(form.plan)
    if (cents === null || cents < 0) errors.plan = 'Ce montant n’est pas valide. Exemple : 120 ou 54,30.'
    else if (cents > MAX_AMOUNT) errors.plan = 'Ce montant est trop élevé.'
    else plan = cents
  }
  if (errors.name) return nameInput.value?.focus()
  if (errors.plan) return
  emit('submit', { name: form.name.trim(), color: form.color, plan })
}

function onCancel(e: Event) {
  e.preventDefault()
  emit('cancel')
}

</script>

<template>
  <dialog ref="dialog" class="catdialog" aria-labelledby="catdialog-title" @cancel="onCancel">
    <form v-if="request" class="mf-dialog" novalidate @submit.prevent="submit">
      <div class="mf-dialog__body catdialog__body">
        <h2 id="catdialog-title" class="mf-dialog__title catdialog__title">{{ title }}</h2>

        <div class="mf-field">
          <label class="mf-field__label" for="catdialog-name">Nom</label>
          <input
            id="catdialog-name"
            ref="nameInput"
            v-model="form.name"
            class="mf-input"
            :class="{ 'mf-input--error': errors.name }"
            type="text"
            autocomplete="off"
            maxlength="100"
            placeholder="Par exemple : Cadeaux"
            :aria-invalid="errors.name ? 'true' : undefined"
            :aria-describedby="errors.name ? 'catdialog-name-error' : undefined"
          >
          <span v-if="errors.name" id="catdialog-name-error" class="mf-field__help mf-field__help--error">{{ errors.name }}</span>
        </div>

        <div class="mf-field">
          <span id="catdialog-color" class="mf-field__label">Couleur</span>
          <div class="catdialog__colors" role="group" aria-labelledby="catdialog-color">
            <button
              v-for="c in CHART_COLORS"
              :key="c.value"
              type="button"
              class="mf-chip"
              :aria-pressed="form.color === c.value ? 'true' : 'false'"
              @click="form.color = c.value"
            >
              <span class="mf-chip__dot" :style="{ background: `var(--${c.value})` }" />{{ c.label }}
            </button>
          </div>
        </div>

        <div v-if="request.mode === 'add'" class="mf-field">
          <label class="mf-field__label" for="catdialog-plan">Prévu de {{ monthName(request.month) }}</label>
          <input
            id="catdialog-plan"
            v-model="form.plan"
            class="mf-input mf-num catdialog__plan"
            :class="{ 'mf-input--error': errors.plan }"
            type="text"
            inputmode="decimal"
            autocomplete="off"
            placeholder="0,00"
            :aria-invalid="errors.plan ? 'true' : undefined"
            :aria-describedby="errors.plan ? 'catdialog-plan-error' : 'catdialog-plan-help'"
          >
          <span v-if="errors.plan" id="catdialog-plan-error" class="mf-field__help mf-field__help--error">{{ errors.plan }}</span>
          <span v-else id="catdialog-plan-help" class="mf-field__help">Facultatif. Vous pourrez le modifier dans la grille.</span>
        </div>
      </div>
      <div class="mf-dialog__foot">
        <button type="button" class="mf-btn mf-btn--secondary" @click="emit('cancel')">Annuler</button>
        <button type="submit" class="mf-btn mf-btn--primary" :class="{ 'mf-btn--loading': saving }" :aria-busy="saving ? 'true' : undefined">
          <span v-if="saving" class="mf-spinner" aria-hidden="true" />{{ request.mode === 'edit' ? 'Enregistrer' : 'Ajouter la ligne' }}
        </button>
      </div>
    </form>
  </dialog>
</template>

<style scoped>
.catdialog { color: var(--ink); padding: 0; border: 0; background: transparent; width: min(100% - 2 * var(--space-4), 480px); max-width: none; }
.catdialog::backdrop { background: var(--scrim); }
.catdialog__body { display: flex; flex-direction: column; gap: var(--space-4); }
.catdialog__title { margin: 0; }
.catdialog__colors { display: flex; flex-wrap: wrap; gap: var(--space-2); }
.catdialog__plan { text-align: right; }
</style>
