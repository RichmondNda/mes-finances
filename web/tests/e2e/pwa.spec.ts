import { expect, test } from '@playwright/test'
import { loginAs, seed } from './seed'

const NBSP = ' '

test.beforeEach(() => seed())
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

test('installable : manifeste, icônes, service worker', async ({ page, request }) => {
  await loginAs(page)
  const href = await page.locator('link[rel="manifest"]').getAttribute('href')
  expect(href).toBeTruthy()
  const manifest = await (await request.get(href!)).json()
  expect(manifest).toMatchObject({ name: 'Mes Finances', display: 'standalone', start_url: '/', lang: 'fr', theme_color: '#107c41' })
  expect(manifest.icons.map((i: { sizes: string }) => i.sizes)).toEqual(['192x192', '512x512', '512x512'])
  for (const icon of manifest.icons) expect((await request.get(icon.src)).status()).toBe(200)
  await page.evaluate(() => navigator.serviceWorker.ready)
  await expect.poll(() => page.evaluate(async () => (await navigator.serviceWorker.ready).active?.state)).toBe('activated')
})

test('lecture hors ligne, cache effacé à la déconnexion', async ({ page, context }) => {
  await loginAs(page)
  await page.evaluate(() => navigator.serviceWorker.ready)
  // Une fois le service worker actif, on recharge pour que les lectures passent par lui.
  await page.reload()
  const kpi = page.locator('.shell-mobile .mf-kpi').first()
  await expect(kpi).toContainText(`276,93${NBSP}€`)

  await context.setOffline(true)
  await page.reload()
  await expect(kpi).toContainText(`276,93${NBSP}€`)
  await context.setOffline(false)

  await page.getByRole('button', { name: 'Se déconnecter' }).click()
  await expect(page).toHaveURL(/\/login/)
  await expect.poll(() => page.evaluate(async () => (await caches.keys()).includes('mf-api'))).toBe(false)
})
