import { execFileSync } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))

export const TEST_USER = { email: 'test@mes-finances.local', password: 'motdepasse-de-test' }

/** Charge le jeu d'essai de novembre 2026 dans le PocketBase de test (rejouable). */
export function seed() {
  execFileSync('node', [resolve(here, '../../../pocketbase/seed/seed.mjs')], {
    stdio: 'ignore',
    env: {
      ...process.env,
      PB_URL: 'http://127.0.0.1:3123',
      PB_ADMIN_EMAIL: process.env.E2E_ADMIN_EMAIL ?? 'admin@test.local',
      PB_ADMIN_PASSWORD: process.env.E2E_ADMIN_PASSWORD ?? 'admin-test-1234',
      SEED_EMAIL: TEST_USER.email,
      SEED_PASSWORD: TEST_USER.password,
    },
  })
}
