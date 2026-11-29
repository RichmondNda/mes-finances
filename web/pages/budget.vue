<script setup lang="ts">
definePageMeta({ sheet: 'Budget', month: 'future' })
const { label } = useMonth()
</script>

<template>
  <SheetPlaceholder title="Budget" :sub="label" :step="6" what="Le budget" />
</template>
