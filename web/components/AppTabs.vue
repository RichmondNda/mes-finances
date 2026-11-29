<script setup lang="ts" generic="T extends string">
// Tabs : cellules soudées, deux à quatre choix ; flèches gauche et droite pour naviguer.
import { ref } from 'vue'

const props = defineProps<{ options: { value: T, label: string }[], label: string }>()
const model = defineModel<T>({ required: true })
const buttons = ref<HTMLButtonElement[]>([])

function onKey(e: KeyboardEvent, index: number) {
  const n = props.options.length
  let next = -1
  if (e.key === 'ArrowRight') next = (index + 1) % n
  else if (e.key === 'ArrowLeft') next = (index - 1 + n) % n
  else if (e.key === 'Home') next = 0
  else if (e.key === 'End') next = n - 1
  if (next < 0) return
  e.preventDefault()
  model.value = props.options[next]!.value
  buttons.value[next]?.focus()
}
</script>

<template>
  <div class="mf-tabs" role="tablist" :aria-label="label">
    <button
      v-for="(o, i) in options"
      :key="o.value"
      ref="buttons"
      type="button"
      class="mf-tab"
      role="tab"
      :aria-selected="model === o.value ? 'true' : 'false'"
      :tabindex="model === o.value ? 0 : -1"
      @click="model = o.value"
      @keydown="onKey($event, i)"
    >
      {{ o.label }}
    </button>
  </div>
</template>
