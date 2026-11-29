<script setup lang="ts">
// Provisoire : l'Accueil arrive à l'étape 7. Cette page confirme la connexion.
const { user, logout } = useAuth()

async function signOut() {
  logout()
  await navigateTo('/login', { replace: true })
}
</script>

<template>
  <main class="content">
    <div class="pagehead">
      <div>
        <h1 class="pagetitle">Mes Finances</h1>
        <div class="pagesub">Connecté en tant que {{ user?.email }}</div>
      </div>
      <button type="button" class="mf-btn mf-btn--secondary" @click="signOut">Se déconnecter</button>
    </div>
    <p class="mf-muted">L'accueil arrive à l'étape 7. <NuxtLink to="/demo">Voir la démonstration du design system</NuxtLink>.</p>
  </main>
</template>
