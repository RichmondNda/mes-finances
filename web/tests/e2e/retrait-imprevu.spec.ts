// Retrait d'épargne (Livret A en cas d'urgence), marque « imprévu », saisie depuis une cellule Réel du budget.
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { loginAs, seed } from './seed'

const NBSP = ' '
const eur = (s: string) => s.replace(/ (€|%)/g, `${NBSP}$1`).replace(/(\d) (\d{3})/g, `$1${NBSP}$2`)

test.beforeEach(() => seed())

const grid = (page: Page) => page.getByRole('grid', { name: /Budget de/ })
const row = (page: Page, name: string) => grid(page).locator('tbody tr').filter({ has: page.getByRole('rowheader', { name: new RegExp(`^${name}$`) }) })
const cells = (page: Page, name: string) => row(page, name).locator('td')
const drawer = (page: Page) => page.getByRole('dialog', { name: 'Nouvelle opération' })
const toast = (page: Page) => page.locator('.mf-toast')
const unplannedKpi = (page: Page) => page.locator('.budget__kpi--wide')

async function openBudget(page: Page) {
  await loginAs(page)
  await page.goto('/budget')
  await expect(row(page, 'Livret A')).toBeVisible()
}

/** Ouvre la saisie d'une opération de la ligne, depuis le menu de la cellule Réel (Maj + F10). */
async function addFromReal(page: Page, name: string) {
  await cells(page, name).nth(3).click()
  await page.keyboard.press('Shift+F10')
  await page.getByRole('menuitem', { name: 'Ajouter une opération' }).click()
  await expect(drawer(page)).toBeVisible()
  await expect(drawer(page).getByRole('button', { name })).toHaveAttribute('aria-pressed', 'true')
  await expect(drawer(page).getByLabel('Montant')).toBeFocused()
}

test.describe('bureau', () => {
  test.use({ viewport: { width: 1440, height: 1180 } })

  test('retrait imprévu sur le Livret A, puis dépense imprévue au-delà du prévu', async ({ page }) => {
    await openBudget(page)
    await expect(cells(page, 'Livret A').nth(3)).toHaveText(eur('500,00 €'))
    await expect(unplannedKpi(page)).toContainText('Aucune opération marquée « imprévu »')

    // Retrait de 300 € : Entrée sur le réel du Livret A, sens « Retrait », marque « Imprévu ».
    await addFromReal(page, 'Livret A')
    await drawer(page).getByRole('tab', { name: 'Retrait' }).click()
    await expect(drawer(page).getByRole('button', { name: 'Alimentation' })).toHaveCount(0)
    await expect(drawer(page).getByRole('button', { name: 'Livret A' })).toHaveAttribute('aria-pressed', 'true')
    await expect(drawer(page).locator('.mf-amount__sign')).toHaveText('+')
    await drawer(page).getByLabel('Montant').fill('300')
    await expect(drawer(page).locator('.txform__preview')).toContainText(eur('500,00 € → 200,00 € sur 500,00 € (40 %)'))
    await drawer(page).getByRole('button', { name: 'Imprévu' }).click()
    await expect(drawer(page).getByRole('button', { name: 'Imprévu' })).toHaveAttribute('aria-pressed', 'true')
    await drawer(page).getByLabel('Libellé').fill('Retrait urgence')
    await drawer(page).getByRole('button', { name: 'Enregistrer' }).click()
    await expect(drawer(page)).toBeHidden()
    await expect(toast(page)).toContainText(eur('+300,00 € · Retrait · Livret A'))

    // Le retrait compte contre le prévu ; le solde réel remonte de 300 €.
    await expect(cells(page, 'Livret A').nth(3)).toHaveText(eur('200,00 €'))
    await expect(cells(page, 'Livret A').nth(4)).toHaveText(eur('−300,00 €'))
    await expect(cells(page, 'Livret A').nth(4)).toHaveClass(/mf-cell--bad/)
    await expect(page.locator('.mf-kpi').nth(1)).toContainText(eur('576,93 €'))
    await expect(unplannedKpi(page)).toContainText('1 opération marquée « imprévu »')

    // Dépense imprévue : Shopping dépasse déjà son prévu, on peut quand même ajouter.
    await addFromReal(page, 'Shopping')
    await page.keyboard.type('45')
    await drawer(page).getByRole('button', { name: 'Imprévu' }).click()
    await page.keyboard.press('Control+Enter')
    await expect(drawer(page)).toBeHidden()
    await expect(cells(page, 'Shopping').nth(3)).toHaveText(eur('181,50 €'))
    await expect(unplannedKpi(page)).toContainText(eur('45,00 €'))
    await expect(unplannedKpi(page)).toContainText('2 opérations marquées « imprévu »')

    // Opérations : repères « Retrait » et « Imprévu ».
    await page.goto('/operations')
    const first = page.locator('tbody tr').filter({ hasText: 'Retrait urgence' })
    await expect(first.locator('.mf-badge')).toHaveText(['Retrait', 'Imprévu'])
    await expect(first.locator('.mf-amt')).toHaveText(eur('+300,00 €'))

    // Accueil : badge des imprévus.
    await page.goto('/')
    await expect(page.locator('.pagehead .home__alerts').getByRole('link')).toHaveText(eur('2 imprévus · 45,00 €'))
    const r = await new AxeBuilder({ page }).analyze()
    expect(r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([])
  })

  test('accessibilité du panneau en retrait', async ({ page }) => {
    await openBudget(page)
    await addFromReal(page, 'Livret A')
    await drawer(page).getByRole('tab', { name: 'Retrait' }).click()
    const r = await new AxeBuilder({ page }).include('dialog[open]').analyze()
    expect(r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id} : ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])
  })

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`captures, ${colorScheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme })
      await openBudget(page)
      await addFromReal(page, 'Livret A')
      await drawer(page).getByRole('tab', { name: 'Retrait' }).click()
      await drawer(page).getByLabel('Montant').fill('300')
      await drawer(page).getByRole('button', { name: 'Imprévu' }).click()
      await page.evaluate(() => document.fonts.ready)
      await page.screenshot({ path: `tests/captures/retrait-imprevu/1440-${colorScheme}-saisie.png` })
      await drawer(page).getByRole('button', { name: 'Enregistrer' }).click()
      await expect(drawer(page)).toBeHidden()
      await page.screenshot({ path: `tests/captures/retrait-imprevu/1440-${colorScheme}-budget.png`, fullPage: true })
    })
  }
})

test.describe('mobile', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`un appui sur le réel ouvre la saisie de la catégorie, ${colorScheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme })
      await openBudget(page)
      await cells(page, 'Livret A').nth(3).tap()
      await page.waitForURL(/\/ajouter\?categorie=/)
      await expect(page.getByRole('button', { name: 'Livret A' })).toHaveAttribute('aria-pressed', 'true')
      await page.getByRole('tab', { name: 'Retrait' }).click()
      await page.getByLabel('Montant').fill('300')
      await page.getByRole('button', { name: 'Imprévu' }).click()
      // Cibles tactiles d'au moins 44 px, rien ne déborde.
      expect((await page.getByRole('tab', { name: 'Retrait' }).boundingBox())!.height).toBeGreaterThanOrEqual(44)
      expect((await page.getByRole('button', { name: 'Imprévu' }).boundingBox())!.height).toBeGreaterThanOrEqual(44)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
      await page.evaluate(() => document.fonts.ready)
      await page.screenshot({ path: `tests/captures/retrait-imprevu/390-${colorScheme}-saisie.png`, fullPage: true })
    })
  }
})
