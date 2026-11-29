<script setup lang="ts">
definePageMeta({ sheet: 'Accueil' })
const { label } = useMonth()
const { user, logout } = useAuth()

async function signOut() {
  logout()
  await navigateTo('/login', { replace: true })
}
</script>

<template>
  <SheetPlaceholder :title="label" :sub="`Connecté en tant que ${user?.email}`" :step="7" what="L'accueil">
    <template #actions>
      <!-- Provisoire : la déconnexion n'est prévue ni par les maquettes ni par le design system. -->
      <button type="button" class="mf-btn mf-btn--secondary" @click="signOut">
        <AppIcon name="logout" />Se déconnecter
      </button>
    </template>
  </SheetPlaceholder>
</template>
