import { expect, test } from '@playwright/test'

const NBSP = ' '

for (const colorScheme of ['light', 'dark'] as const) {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    test(`démonstration : grille en thème ${colorScheme}, ${viewport.width} px`, async ({ page }) => {
      await page.emulateMedia({ colorScheme })
      await page.setViewportSize(viewport)
      await page.goto('/demo')

      // Thème appliqué depuis le réglage du système, avec les couleurs des tokens.
      await expect(page.locator('html')).toHaveAttribute('data-theme', colorScheme)
      const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor)
      expect(bg).toBe(colorScheme === 'light' ? 'rgb(255, 255, 255)' : 'rgb(17, 21, 19)')

      // Grille stylée par le design system, montants au format français.
      const grid = page.locator('table.mf-grid')
      await expect(grid).toBeVisible()
      await expect(grid.locator('tr.mf-total')).toContainText(`1${NBSP}326,40${NBSP}€`)
      await expect(grid.locator('.mf-cell--bad').first()).toContainText(`−16,50${NBSP}€`)
      await expect(grid.locator('.mf-cell--selected')).toHaveCount(1)
      const headerBg = await grid.locator('th.mf-sticky-col').evaluate((el) => getComputedStyle(el).backgroundColor)
      expect(headerBg).toBe(colorScheme === 'light' ? 'rgb(243, 245, 244)' : 'rgb(27, 32, 29)')

      // Polices IBM Plex chargées localement.
      await page.evaluate(() => document.fonts.ready)
      expect(await page.evaluate(() => document.fonts.check('14px "IBM Plex Sans"'))).toBe(true)
      expect(await page.evaluate(() => document.fonts.check('500 12px "IBM Plex Mono"'))).toBe(true)

      // Pas de défilement horizontal de la page (la grille défile dans mf-scroll).
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(overflow).toBeLessThanOrEqual(0)

      await page.screenshot({ path: `tests/captures/demo/${viewport.width}-${colorScheme}.png`, fullPage: true })
    })
  }
}

test('le choix de thème manuel est appliqué et mémorisé', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/demo')
  await page.getByRole('button', { name: 'Sombre' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.getByRole('button', { name: 'Sombre' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Système' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
})
