<script setup lang="ts">
// BottomNav : navigation mobile, cinq cellules soudées avec l'ajout au centre.
import type { RouteLocationRaw } from 'vue-router'
import AppIcon from './AppIcon.vue'
import type { SheetLink } from '~/utils/navigation'

defineProps<{
  before: SheetLink[]
  after: SheetLink[]
  current: string
  query?: Record<string, string>
}>()
defineEmits<{ ajouter: [] }>()

const linkTo = (path: string, query?: Record<string, string>): RouteLocationRaw => ({ path, query })
</script>

<template>
  <nav class="mf-nav" aria-label="Navigation principale">
    <NuxtLink
      v-for="item in before"
      :key="item.path"
      class="mf-nav__item"
      :to="linkTo(item.path, query)"
      :aria-current="item.path === current ? 'page' : undefined"
    >
      <AppIcon :name="item.icon" />{{ item.label }}
    </NuxtLink>
    <button type="button" class="mf-nav__add" aria-label="Ajouter une opération" @click="$emit('ajouter')">
      <AppIcon name="plus" :stroke-width="2" />
    </button>
    <NuxtLink
      v-for="(item, i) in after"
      :key="item.path"
      class="mf-nav__item"
      :class="{ 'bottomnav__last': i === after.length - 1 }"
      :to="linkTo(item.path, query)"
      :aria-current="item.path === current ? 'page' : undefined"
    >
      <AppIcon :name="item.icon" />{{ item.label }}
    </NuxtLink>
  </nav>
</template>

<style scoped>
/* Comme dans le design system : pas de séparateur après la dernière cellule. */
.bottomnav__last { border-right: 0; }
</style>
