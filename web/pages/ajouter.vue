<script setup lang="ts">
// Saisie rapide sur mobile (maquette Mobile-Saisie.dc.html) : plein écran, montant en premier,
// catégorie récente présélectionnée, « Enregistrer l'opération » en bas. Après l'enregistrement,
// la page reste ouverte et vide pour enchaîner une autre saisie.
import TransactionForm, { type FormInitial } from '~/components/TransactionForm.vue'
import { todayKey } from '~/utils/dates'
import { kindByCategory } from '~/utils/budget'
import { rowNumberForNew, sensOf, transactionsOfMonth, type Sens } from '~/utils/transactions'
import type { DraftPayload } from '~/composables/useTransactions'

definePageMeta({ sheet: 'Nouvelle opération', layout: 'plain', month: false })

const finance = useFinance()
const actions = useTransactionActions()
const { startDay } = useMonth()
const { ask } = useConfirm()
const router = useRouter()
const route = useRoute()

const blank = (sens: Sens = 'out'): FormInitial => ({ sens, amountText: '', category: null, day: todayKey(), label: '', unplanned: false })
const initial = ref<FormInitial>(blank())
const form = ref<InstanceType<typeof TransactionForm> | null>(null)
const saving = ref(false)
const key = ref(0)

// Saisie depuis une cellule Réel du budget (?categorie=…) : la catégorie est choisie et le sens suit son groupe,
// dès que les catégories sont chargées. Seulement pour la première saisie.
const presetCategory = typeof route.query.categorie === 'string' ? route.query.categorie : null
const presetDone = ref(!presetCategory)
watch(() => kindByCategory(finance.state.value.groups, finance.state.value.categories), (kinds) => {
  if (presetDone.value || !presetCategory) return
  const kind = kinds[presetCategory]
  if (!kind) return
  presetDone.value = true
  initial.value = { ...blank(sensOf(kind)), category: presetCategory }
  key.value++
  nextTick(() => form.value?.focusAmount())
}, { immediate: true })

const reference = computed(() => {
  const m = form.value?.month
  if (!m) return ''
  return `Ligne ${rowNumberForNew(transactionsOfMonth(finance.state.value.transactions, m, startDay.value), form.value?.day ?? todayKey())}`
})

onMounted(async () => {
  await nextTick()
  form.value?.focusAmount()
})

async function leave() {
  if (form.value?.dirty) {
    const ok = await ask({
      title: 'Abandonner la saisie ?',
      text: 'Ce que vous avez saisi n’a pas été enregistré et sera perdu.',
      confirmLabel: 'Abandonner',
      cancelLabel: 'Continuer la saisie',
      danger: true,
    })
    if (!ok) return
  }
  if (window.history.state?.back) router.back()
  else navigateTo('/')
}

async function onSubmit(p: DraftPayload, sens: Sens) {
  if (saving.value) return
  saving.value = true
  const rec = await actions.create(p)
  saving.value = false
  if (!rec) return
  initial.value = blank(sens)
  key.value++
  await nextTick()
  form.value?.focusAmount()
}
</script>

<template>
  <header class="phone-head">
    <button type="button" class="mf-btn mf-btn--ghost" @click="leave">Annuler</button>
    <h1 class="add__title">Nouvelle opération</h1>
    <span class="mf-ref add__ref">{{ reference }}</span>
  </header>

  <div class="add__body">
    <p v-if="finance.state.value.status === 'error'" class="mf-field__help mf-field__help--error" role="alert">{{ finance.state.value.error }}</p>
    <TransactionForm
      v-else
      id="add-tx"
      ref="form"
      :key="key"
      large
      :initial="initial"
      :groups="finance.state.value.groups"
      :categories="finance.state.value.categories"
      :transactions="finance.state.value.transactions"
      :budgets="finance.state.value.budgets"
      :start-day="startDay"
      @submit="onSubmit"
    />
  </div>

  <div class="add__foot">
    <button
      type="button"
      class="mf-btn mf-btn--primary add__save"
      :class="{ 'mf-btn--loading': saving }"
      :aria-busy="saving ? 'true' : undefined"
      @click="form?.submit()"
    >
      <span v-if="saving" class="mf-spinner" aria-hidden="true" />{{ saving ? 'Enregistrement…' : 'Enregistrer l’opération' }}
    </button>
  </div>
</template>

<style scoped>
.add__title { margin: 0; font: inherit; font-weight: 600; }
.add__ref { min-width: var(--space-12); text-align: right; }
.add__body { flex: 1 1 auto; width: 100%; max-width: 560px; box-sizing: border-box; margin: 0 auto; padding: var(--space-4); }
.add__foot {
  position: sticky;
  bottom: 0;
  width: 100%;
  max-width: 560px;
  box-sizing: border-box;
  margin: 0 auto;
  padding: var(--space-3) var(--space-4) calc(var(--space-3) + env(safe-area-inset-bottom, 0px));
  background: var(--bg);
}
.add__save { width: 100%; }
</style>
