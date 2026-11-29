<script setup lang="ts">
definePageMeta({ sheet: 'Historique' })
const { label } = useMonth()
</script>

<template>
  <SheetPlaceholder title="Historique" :sub="label" :step="8" what="L'historique" />
</template>
