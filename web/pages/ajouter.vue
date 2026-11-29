<script setup lang="ts">
definePageMeta({ sheet: 'Ajouter une opération' })
const { label } = useMonth()
</script>

<template>
  <SheetPlaceholder title="Ajouter une opération" :sub="label" :step="5" what="La saisie rapide" />
</template>
