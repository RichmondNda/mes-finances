import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: 'tests/e2e',
  reporter: 'list',
  // Une seule base de test partagée : les tests s'exécutent l'un après l'autre.
  workers: 1,
  use: { baseURL: 'http://127.0.0.1:3123', locale: 'fr-FR', timezoneId: 'Europe/Paris' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    // PocketBase sur une base neuve, qui sert le build statique (npm run build) comme en production.
    command: './tests/e2e/serve-test-pb.sh',
    url: 'http://127.0.0.1:3123/api/health',
    reuseExistingServer: !process.env.CI,
  },
})
