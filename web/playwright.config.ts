import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: 'tests/e2e',
  reporter: 'list',
  use: { baseURL: 'http://127.0.0.1:3123' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    // Sert le build statique (npm run build) par PocketBase, comme en production (pb_public).
    // Base de données jetable dans test-results/ (ignoré par git).
    command: '../pocketbase/pocketbase serve --http 127.0.0.1:3123 --dir test-results/pb_data --publicDir .output/public',
    url: 'http://127.0.0.1:3123/demo',
    reuseExistingServer: !process.env.CI,
  },
})
