<script setup lang="ts">
definePageMeta({ sheet: 'Épargne' })
const { label } = useMonth()
</script>

<template>
  <SheetPlaceholder title="Épargne" :sub="label" :step="8" what="L'épargne" />
</template>
