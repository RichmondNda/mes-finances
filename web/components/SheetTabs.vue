<script setup lang="ts">
// SheetTabs : navigation principale sur bureau, en onglets de feuille fixés en bas.
import type { RouteLocationRaw } from 'vue-router'
import AppIcon from './AppIcon.vue'
import type { SheetLink } from '~/utils/navigation'

defineProps<{
  items: SheetLink[]
  /** Chemin de la feuille active. */
  current: string
  /** Paramètres conservés d'une feuille à l'autre (mois affiché). */
  query?: Record<string, string>
}>()

const linkTo = (path: string, query?: Record<string, string>): RouteLocationRaw => ({ path, query })
</script>

<template>
  <nav class="mf-sheettabs" aria-label="Feuilles">
    <NuxtLink
      v-for="item in items"
      :key="item.path"
      class="mf-sheettab"
      :to="linkTo(item.path, query)"
      :aria-current="item.path === current ? 'page' : undefined"
    >
      <AppIcon :name="item.icon" />{{ item.label }}
    </NuxtLink>
    <slot name="add" />
  </nav>
</template>
