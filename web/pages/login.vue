<script setup lang="ts">
import { ClientResponseError } from 'pocketbase'

definePageMeta({ public: true, layout: false })
useHead({ title: 'Connexion · Mes Finances' })

const route = useRoute()
const { login } = useAuth()

const email = ref('')
const password = ref('')
const loading = ref(false)
const emailError = ref('')
const passwordError = ref('')
const formError = ref('')

function validate() {
  emailError.value = email.value.trim() ? '' : 'Saisissez votre adresse e-mail.'
  passwordError.value = password.value ? '' : 'Saisissez votre mot de passe.'
  return !emailError.value && !passwordError.value
}

async function submit() {
  formError.value = ''
  if (!validate()) return
  loading.value = true
  try {
    await login(email.value.trim(), password.value)
    await navigateTo(safeRedirect(route.query.redirect), { replace: true })
  } catch (err) {
    password.value = ''
    if (err instanceof ClientResponseError && err.status === 429) {
      formError.value = 'Trop de tentatives. Réessayez dans quelques minutes.'
    } else if (err instanceof ClientResponseError && err.status === 0) {
      formError.value = 'Impossible de joindre le serveur. Vérifiez votre connexion, puis réessayez.'
    } else if (err instanceof ClientResponseError && err.status === 400) {
      formError.value = 'Adresse e-mail ou mot de passe incorrect.'
    } else {
      formError.value = 'La connexion a échoué. Réessayez dans un instant.'
    }
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <main class="login">
    <div class="login__brand">
      <span class="mark" aria-hidden="true">MF</span>
      <span class="appname">Mes Finances</span>
    </div>

    <form class="mf-sheet login__sheet" novalidate @submit.prevent="submit">
      <h1 class="mf-sheet__title">Connexion</h1>

      <div class="login__body">
        <div class="mf-field">
          <label class="mf-field__label" for="login-email">Adresse e-mail</label>
          <input
            id="login-email"
            v-model="email"
            class="mf-input"
            :class="{ 'mf-input--error': emailError }"
            type="email"
            name="email"
            autocomplete="username"
            inputmode="email"
            autocapitalize="none"
            spellcheck="false"
            required
            autofocus
            :disabled="loading"
            :aria-invalid="emailError ? 'true' : undefined"
            :aria-describedby="emailError ? 'login-email-error' : undefined"
          >
          <span v-if="emailError" id="login-email-error" class="mf-field__help mf-field__help--error">{{ emailError }}</span>
        </div>

        <div class="mf-field">
          <label class="mf-field__label" for="login-password">Mot de passe</label>
          <input
            id="login-password"
            v-model="password"
            class="mf-input"
            :class="{ 'mf-input--error': passwordError }"
            type="password"
            name="password"
            autocomplete="current-password"
            required
            :disabled="loading"
            :aria-invalid="passwordError ? 'true' : undefined"
            :aria-describedby="passwordError ? 'login-password-error' : undefined"
          >
          <span v-if="passwordError" id="login-password-error" class="mf-field__help mf-field__help--error">{{ passwordError }}</span>
        </div>

        <p v-if="formError" class="mf-field__help mf-field__help--error" role="alert">{{ formError }}</p>

        <button
          type="submit"
          class="mf-btn mf-btn--primary"
          :class="{ 'mf-btn--loading': loading }"
          :aria-busy="loading ? 'true' : undefined"
        >
          <span v-if="loading" class="mf-spinner" aria-hidden="true" />
          {{ loading ? 'Connexion…' : 'Se connecter' }}
        </button>
      </div>
    </form>
  </main>
</template>

<style scoped>
.login {
  min-height: 100vh;
  min-height: 100dvh;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-6);
  padding: var(--space-4);
}
.login__brand { display: flex; align-items: center; gap: var(--space-3); }
.login__sheet { width: 100%; max-width: 360px; }
.login__sheet .mf-sheet__title { margin: 0; }
.login__body { display: flex; flex-direction: column; gap: var(--space-4); padding: var(--space-4); }
</style>
