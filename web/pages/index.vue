<script setup lang="ts">
definePageMeta({ sheet: 'Accueil' })
const { label } = useMonth()
const { user, signOut } = useAuth()
</script>

<template>
  <SheetPlaceholder :title="label" :sub="`Connecté en tant que ${user?.email}`" :step="7" what="L'accueil" />
  <!-- Mobile : la barre du haut n'a pas la place ; la déconnexion se trouve en bas de l'Accueil. -->
  <div class="shell-mobile home__signout">
    <button type="button" class="mf-btn mf-btn--ghost" @click="signOut">
      <AppIcon name="logout" />Se déconnecter
    </button>
  </div>
</template>

<style scoped>
.home__signout { display: flex; justify-content: center; }
</style>
