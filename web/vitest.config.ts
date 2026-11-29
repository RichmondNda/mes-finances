import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    // Les tests d'intégration lancent un vrai PocketBase.
    testTimeout: 15_000,
    hookTimeout: 30_000,
  },
})
