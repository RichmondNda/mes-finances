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

/** Se connecte avec le compte du jeu d'essai, à la date du jeu d'essai (29 novembre 2026). */
export async function loginAs(page: import('@playwright/test').Page) {
  await page.clock.setFixedTime(new Date('2026-11-29T10:00:00'))
  await page.goto('/login')
  await page.getByLabel('Adresse e-mail').fill(TEST_USER.email)
  await page.getByLabel('Mot de passe').fill(TEST_USER.password)
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await page.waitForURL((url) => url.pathname === '/')
  // La coque est montée : les raccourcis clavier sont actifs.
  await page.locator('main.content').waitFor()
  await page.waitForFunction(() => document.querySelector('.mf-sheettabs, .mf-bottomnav') !== null)
}
