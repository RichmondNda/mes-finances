import { expect, test } from '@playwright/test'
import { loginAs, seed } from './seed'

test.beforeAll(() => seed())

test.describe('bureau, 1440 px', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('barre du haut, barre de formule et onglets conformes à Main.dc.html', async ({ page }) => {
    await loginAs(page)
    const top = page.locator('header.topbar')
    await expect(top).toBeVisible()
    await expect(top.locator('.mark')).toHaveText('MF')
    await expect(top.locator('.appname')).toHaveText('Mes Finances')
    await expect(top.locator('.mf-month__label')).toHaveText('Novembre 2026')
    await expect(top.getByRole('button', { name: 'Mois suivant' })).toBeDisabled()
    await expect(top.getByRole('link', { name: 'Importer' })).toBeVisible()
    await expect(top.getByRole('button', { name: 'Ajouter une opération' })).toBeVisible()
    await expect(top.getByRole('button', { name: 'Se déconnecter' })).toBeVisible()
    await expect(page.locator('.mf-formula')).toBeVisible()
    await expect(page.locator('.mf-formula__fx')).toHaveText('fx')

    const tabs = page.getByRole('navigation', { name: 'Feuilles' })
    await expect(tabs.getByRole('link')).toHaveText(['Accueil', 'Budget', 'Opérations', 'Épargne', 'Historique'])
    await expect(tabs.locator('[aria-current="page"]')).toHaveText('Accueil')
    // Les onglets restent en bas de la fenêtre.
    const box = (await tabs.boundingBox())!
    expect(box.y + box.height).toBeCloseTo(900, -1)

    await expect(page.locator('.mf-nav')).toBeHidden()
    await expect(page).toHaveTitle('Accueil · Mes Finances')
  })

  test('navigation par les onglets et mois conservé', async ({ page }) => {
    await loginAs(page)
    const tabs = page.getByRole('navigation', { name: 'Feuilles' })
    const month = page.locator('header.topbar .mf-month__label')

    await page.locator('header.topbar').getByRole('button', { name: 'Mois précédent' }).click()
    await expect(month).toHaveText('Octobre 2026')
    await expect(page).toHaveURL(/\?mois=2026-10$/)

    await tabs.getByRole('link', { name: 'Budget' }).click()
    await expect(page).toHaveURL(/\/budget\?mois=2026-10$/)
    await expect(tabs.locator('[aria-current="page"]')).toHaveText('Budget')
    await expect(month).toHaveText('Octobre 2026')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Budget · octobre 2026')

    for (const [name, path] of [['Opérations', '/operations'], ['Épargne', '/epargne'], ['Historique', '/historique'], ['Accueil', '/']] as const) {
      await tabs.getByRole('link', { name }).click()
      await expect(page).toHaveURL(new RegExp(`${path === '/' ? '/' : path}\\?mois=2026-10$`))
      await expect(tabs.locator('[aria-current="page"]')).toHaveText(name)
    }
  })

  test('Budget permet de préparer les mois suivants, pas l’Accueil', async ({ page }) => {
    await loginAs(page)
    await page.goto('/budget')
    const top = page.locator('header.topbar')
    await top.getByRole('button', { name: 'Mois suivant' }).click()
    await expect(top.locator('.mf-month__label')).toHaveText('Décembre 2026')
    await expect(page).toHaveURL(/\/budget\?mois=2026-12$/)

    // Sur l'Accueil, un mois futur est ramené au mois en cours.
    await page.getByRole('navigation', { name: 'Feuilles' }).getByRole('link', { name: 'Accueil' }).click()
    await expect(top.locator('.mf-month__label')).toHaveText('Novembre 2026')
    await expect(top.getByRole('button', { name: 'Mois suivant' })).toBeDisabled()
  })

  test('raccourcis clavier : [ ] changent de mois, ? ouvre l’aide, N ouvre la saisie', async ({ page }) => {
    await loginAs(page)
    await page.goto('/budget')
    const month = page.locator('header.topbar .mf-month__label')
    await expect(month).toHaveText('Novembre 2026')

    await page.keyboard.press(']')
    await expect(month).toHaveText('Décembre 2026')
    await page.keyboard.press('[')
    await page.keyboard.press('[')
    await expect(month).toHaveText('Octobre 2026')

    await page.keyboard.press('?')
    const help = page.getByRole('dialog', { name: 'Raccourcis clavier' })
    await expect(help).toBeVisible()
    // Pendant l'aide, les raccourcis n'agissent pas.
    await page.keyboard.press(']')
    await expect(month).toHaveText('Octobre 2026')
    await page.keyboard.press('Escape')
    await expect(help).toBeHidden()

    // Sur ordinateur, N ouvre le panneau de saisie sans quitter la page.
    await page.keyboard.press('n')
    await expect(page.getByRole('dialog', { name: 'Nouvelle opération' })).toBeVisible()
    await expect(page).toHaveURL(/\/budget\?mois=2026-10$/)
  })

  test('sur l’Accueil, ] ne dépasse pas le mois en cours', async ({ page }) => {
    await loginAs(page)
    const month = page.locator('header.topbar .mf-month__label')
    await expect(month).toHaveText('Novembre 2026')
    await page.keyboard.press('[')
    await expect(month).toHaveText('Octobre 2026')
    await page.keyboard.press(']')
    await page.keyboard.press(']')
    await expect(month).toHaveText('Novembre 2026')
  })

  test('la page Import n’a pas de sélecteur de mois', async ({ page }) => {
    await loginAs(page)
    await page.locator('header.topbar').getByRole('link', { name: 'Importer' }).click()
    await expect(page).toHaveURL(/\/import$/)
    await expect(page.locator('header.topbar .mf-month')).toHaveCount(0)
  })
})

test.describe('mobile, 390 px', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

  test('en-tête compact et BottomNav conformes à Mobile-Accueil.dc.html', async ({ page }) => {
    await loginAs(page)
    await expect(page.locator('header.topbar')).toBeHidden()
    await expect(page.locator('.mf-formula')).toBeHidden()
    await expect(page.getByRole('navigation', { name: 'Feuilles' })).toBeHidden()

    const head = page.locator('header.phone-head')
    await expect(head.locator('.appname')).toHaveText('Mes Finances')
    await expect(head.locator('.mf-month__label')).toHaveText('Nov. 2026')

    const nav = page.getByRole('navigation', { name: 'Navigation principale' })
    await expect(nav.locator(':scope > *')).toHaveCount(5)
    await expect(nav.locator('.mf-nav__item')).toHaveText(['Accueil', 'Budget', 'Épargne', 'Historique'])
    await expect(nav.locator(':scope > *').nth(2)).toHaveAttribute('aria-label', 'Ajouter une opération')
    await expect(nav.locator('[aria-current="page"]')).toHaveText('Accueil')

    // Barre collée en bas, cibles tactiles d'au moins 44 px, pas de défilement horizontal.
    const box = (await nav.boundingBox())!
    expect(box.y + box.height).toBeCloseTo(844, -1)
    for (const cell of await nav.locator(':scope > *').all()) {
      expect((await cell.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    }
    for (const b of await head.locator('button').all()) {
      expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(overflow).toBeLessThanOrEqual(0)
  })

  test('déconnexion depuis le bas de l’Accueil', async ({ page }) => {
    await loginAs(page)
    await page.getByRole('button', { name: 'Se déconnecter' }).click()
    await expect(page).toHaveURL(/\/login$/)
  })

  test('navigation mobile et ajout au centre', async ({ page }) => {
    await loginAs(page)
    const nav = page.getByRole('navigation', { name: 'Navigation principale' })
    await nav.getByRole('link', { name: 'Budget' }).click()
    await expect(page).toHaveURL(/\/budget$/)
    await expect(nav.locator('[aria-current="page"]')).toHaveText('Budget')
    await nav.getByRole('button', { name: 'Ajouter une opération' }).click()
    await expect(page).toHaveURL(/\/ajouter$/)
  })
})

for (const colorScheme of ['light', 'dark'] as const) {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    test(`capture de la coque, ${colorScheme}, ${viewport.width} px`, async ({ page }) => {
      await page.emulateMedia({ colorScheme })
      await page.setViewportSize(viewport)
      await loginAs(page)
      await page.evaluate(() => document.fonts.ready)
      await page.screenshot({ path: `tests/captures/coque/${viewport.width}-${colorScheme}.png` })
    })
  }
}
