<script setup lang="ts">
// Panneau d'une opération (Drawer) : « Nouvelle opération » sur bureau, « Modifier l'opération » partout.
// Échap ferme sans enregistrer (avec confirmation si la saisie a changé), Ctrl + Entrée enregistre.
import { computed, nextTick, ref, watch } from 'vue'
import AppDrawer from './AppDrawer.vue'
import TransactionForm, { type FormInitial } from './TransactionForm.vue'
import { kindByCategory } from '~/utils/budget'
import { dateDay, todayKey } from '~/utils/dates'
import { formatEurInput } from '~/utils/money'
import { rowNumberForNew, sensOf, sensOfTransaction, transactionsOfMonth } from '~/utils/transactions'
import type { DraftPayload } from '~/composables/useTransactions'

const { editor, close } = useTransactionEditor()
const finance = useFinance()
const actions = useTransactionActions()
const { ask } = useConfirm()
const { startDay } = useMonth()

const form = ref<InstanceType<typeof TransactionForm> | null>(null)
const saving = ref(false)
const key = ref(0)

const editing = computed(() => (editor.value.mode === 'edit' && editor.value.id
  ? finance.state.value.transactions.find((t) => t.id === editor.value.id) ?? null
  : null))

const kinds = computed(() => kindByCategory(finance.state.value.groups, finance.state.value.categories))
const initial = computed<FormInitial>(() => {
  const t = editing.value
  if (!t) {
    // Saisie depuis une cellule Réel : la catégorie est choisie, le sens suit son groupe.
    const category = editor.value.category
    const kind = category ? kinds.value[category] : undefined
    return { sens: kind ? sensOf(kind) : 'out', amountText: '', category: kind ? category : null, day: todayKey(), label: '', unplanned: false }
  }
  const kind = kinds.value[t.category]
  return { sens: sensOfTransaction(kind, t), amountText: formatEurInput(t.amount), category: t.category, day: dateDay(t.date), label: t.label, unplanned: t.unplanned ?? false }
})

const reference = computed(() => {
  if (editing.value) return `Ligne ${actions.rowOf(editing.value.id)}`
  const m = form.value?.month
  if (!m) return ''
  return `Ligne ${rowNumberForNew(transactionsOfMonth(finance.state.value.transactions, m, startDay.value), form.value?.day ?? todayKey())}`
})

watch(() => editor.value.open, (open) => {
  if (!open) return
  finance.load()
  key.value++
})

/** Le focus va au montant une fois le panneau ouvert (showModal place sinon le focus sur le premier bouton). */
function onOpened() {
  nextTick(() => form.value?.focusAmount())
}

// L'opération modifiée a été supprimée ailleurs (autre appareil) : on ferme.
watch(editing, (t) => {
  if (editor.value.open && editor.value.mode === 'edit' && !t) close()
})

async function requestClose() {
  if (form.value?.dirty) {
    const ok = await ask({
      title: editor.value.mode === 'edit' ? 'Abandonner les modifications ?' : 'Abandonner la saisie ?',
      text: 'Ce que vous avez saisi n’a pas été enregistré et sera perdu.',
      confirmLabel: 'Abandonner',
      cancelLabel: 'Continuer la saisie',
      danger: true,
    })
    if (!ok) return
  }
  close()
}

async function onSubmit(p: DraftPayload) {
  if (saving.value) return
  saving.value = true
  const ok = editing.value ? await actions.update(editing.value.id, p) : await actions.create(p)
  saving.value = false
  if (ok) close()
}

async function onDelete() {
  if (!editing.value) return
  const id = editing.value.id
  close()
  await actions.remove([id])
}

function onKeydown(e: KeyboardEvent) {
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    e.preventDefault()
    form.value?.submit()
  }
}
</script>

<template>
  <AppDrawer
    :open="editor.open"
    :title="editor.mode === 'edit' ? 'Modifier l’opération' : 'Nouvelle opération'"
    :reference="reference"
    @request-close="requestClose"
    @opened="onOpened"
    @keydown="onKeydown"
  >
    <p v-if="finance.state.value.status === 'error'" class="mf-field__help mf-field__help--error" role="alert">{{ finance.state.value.error }}</p>
    <TransactionForm
      v-else
      id="drawer-tx"
      ref="form"
      :key="key"
      :initial="initial"
      :groups="finance.state.value.groups"
      :categories="finance.state.value.categories"
      :transactions="finance.state.value.transactions"
      :budgets="finance.state.value.budgets"
      :start-day="startDay"
      :editing-id="editing?.id ?? null"
      @submit="onSubmit"
    />
    <template #foot>
      <button v-if="editing" type="button" class="mf-btn mf-btn--danger" @click="onDelete">
        <AppIcon name="trash" />Supprimer
      </button>
      <span v-else />
      <span class="drawer-foot__actions">
        <button type="button" class="mf-btn mf-btn--secondary" @click="requestClose">Annuler</button>
        <button
          type="button"
          class="mf-btn mf-btn--primary"
          :class="{ 'mf-btn--loading': saving }"
          :aria-busy="saving ? 'true' : undefined"
          @click="form?.submit()"
        >
          <span v-if="saving" class="mf-spinner" aria-hidden="true" />{{ saving ? 'Enregistrement…' : 'Enregistrer' }}
        </button>
      </span>
    </template>
  </AppDrawer>
</template>

<style scoped>
.drawer-foot__actions { display: flex; gap: var(--space-2); }
</style>
