<script setup lang="ts">
// Page plein écran sans barre ni onglets (saisie mobile), avec notifications et confirmations.
const { toast, dismiss } = useToast()
const { request, answer } = useConfirm()
const { undoLast } = useUndo()
const finance = useFinance()

function onKeydown(e: KeyboardEvent) {
  if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'z' && !e.shiftKey) {
    const t = e.target as HTMLElement | null
    if (t && ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName)) return
    e.preventDefault()
    undoLast()
  }
}
onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  finance.load()
})
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <div class="plain">
    <slot />
    <ConfirmDialog :request="request" @answer="answer" />
    <AppToast :message="toast" @dismiss="dismiss" />
  </div>
</template>

<style scoped>
.plain { min-height: 100vh; min-height: 100dvh; display: flex; flex-direction: column; }
</style>
