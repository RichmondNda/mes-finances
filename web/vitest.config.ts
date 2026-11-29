import { fileURLToPath } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: { '~': fileURLToPath(new URL('./', import.meta.url)) },
  },
  test: {
    include: ['tests/**/*.test.ts'],
    // Par défaut Node ; les tests de composants déclarent « @vitest-environment happy-dom ».
    environment: 'node',
    // Les tests d'intégration lancent un vrai PocketBase.
    testTimeout: 15_000,
    hookTimeout: 30_000,
  },
})
