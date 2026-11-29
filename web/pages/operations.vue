<script setup lang="ts">
definePageMeta({ sheet: 'Opérations' })
const { label } = useMonth()
</script>

<template>
  <SheetPlaceholder title="Opérations" :sub="label" :step="5" what="La liste des opérations" />
</template>
