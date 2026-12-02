// Améliorations de l'interface : choix direct du mois, couleur des groupes (en-tête et total teintés),
// réel modifié dans la cellule (ajustement), suppression d'une ligne archivée.
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { loginAs, seed } from './seed'

const NBSP = ' '
const eur = (s: string) => s.replace(/ (€|%)/g, `${NBSP}$1`).replace(/(\d) (\d{3})/g, `$1${NBSP}$2`)

test.beforeEach(() => seed())

const grid = (page: Page) => page.getByRole('grid', { name: /Budget de/ })
const row = (page: Page, name: string) => grid(page).locator('tbody tr')
  .filter({ has: page.getByRole('rowheader', { name: new RegExp(`^${name}( Archivée)?$`) }) })
const cells = (page: Page, name: string) => row(page, name).locator('td')
const toast = (page: Page) => page.locator('.mf-toast')
const serious = async (b: AxeBuilder) => (await b.analyze()).violations
  .filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id} : ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)
const bg = (page: Page, name: string) => cells(page, name).nth(1).evaluate((el) => getComputedStyle(el).backgroundColor)

async function openBudget(page: Page) {
  await loginAs(page)
  await page.goto('/budget')
  await expect(row(page, 'Shopping')).toBeVisible()
}

test.describe('bureau', () => {
  test.use({ viewport: { width: 1440, height: 1180 } })

  test('choisir un mois et une année en deux clics, au clavier aussi', async ({ page }) => {
    await openBudget(page)
    const picker = page.locator('.topbar .monthpicker')
    const label = picker.getByRole('button', { name: 'Novembre 2026' })
    await label.click()
    const pop = picker.getByRole('dialog', { name: 'Choisir le mois' })
    await expect(pop.getByRole('button', { name: 'Novembre 2026' })).toHaveAttribute('aria-current', 'true')
    await expect(pop.getByRole('button', { name: 'Novembre 2026' })).toBeFocused()
    expect(await serious(new AxeBuilder({ page }).include('.mf-monthpop'))).toEqual([])

    await pop.getByRole('button', { name: 'Année précédente' }).click()
    await pop.getByRole('button', { name: 'Mars 2025' }).click()
    await expect(page).toHaveURL(/mois=2025-03/)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Budget · mars 2025')
    await expect(pop).toHaveCount(0)
    await expect(picker.getByRole('button', { name: 'Mars 2025' })).toBeFocused()

    // Clavier : Entrée ouvre, Page suivante change d'année, flèches, Entrée choisit (Budget permet le futur).
    await page.keyboard.press('Enter')
    await page.keyboard.press('PageDown')
    await page.keyboard.press('PageDown')
    await page.keyboard.press('ArrowRight')
    await expect(pop.getByRole('button', { name: 'Avril 2027' })).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/mois=2027-04/)

    // Échap ferme sans changer de mois.
    await picker.getByRole('button', { name: 'Avril 2027' }).click()
    await expect(pop).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(pop).toHaveCount(0)
    await expect(page).toHaveURL(/mois=2027-04/)

    // Accueil : pas de mois futur ; un clic en dehors ferme le panneau.
    await page.goto('/')
    await page.locator('.topbar .monthpicker').getByRole('button', { name: 'Novembre 2026' }).click()
    await expect(page.getByRole('button', { name: 'Décembre 2026' })).toBeDisabled()
    await expect(page.getByRole('button', { name: 'Année suivante' })).toBeDisabled()
    await page.locator('main').click({ position: { x: 5, y: 5 } })
    await expect(page.locator('.mf-monthpop')).toHaveCount(0)
  })

  test('couleur des groupes : bande, en-tête et total teintés, couleur au choix', async ({ page }) => {
    await openBudget(page)
    // En-tête et total teintés, lignes ordinaires sur la surface.
    const totalBefore = await bg(page, 'Total dépenses fixes')
    expect(totalBefore).not.toBe('rgb(255, 255, 255)')
    expect(await bg(page, 'Loyer')).toBe('rgb(255, 255, 255)')
    await expect(row(page, 'Loyer')).toHaveAttribute('style', /--tone: var\(--chart-2\)/)
    await expect(row(page, 'Total dépenses fixes')).toHaveAttribute('style', /--tone: var\(--chart-2\)/)

    await grid(page).getByRole('button', { name: 'Couleur du groupe Dépenses fixes' }).click()
    const dialog = page.getByRole('dialog', { name: 'Couleur du groupe « Dépenses fixes »' })
    await expect(dialog.getByRole('button', { name: 'Bleu' })).toHaveAttribute('aria-pressed', 'true')
    await expect(dialog.getByRole('button', { name: 'Bleu' })).toBeFocused()
    expect(await serious(new AxeBuilder({ page }).include('dialog[open]'))).toEqual([])
    await dialog.getByRole('button', { name: 'Rose' }).click()
    await dialog.getByRole('button', { name: 'Enregistrer' }).click()
    await expect(dialog).toBeHidden()
    await expect(toast(page)).toContainText('Couleur du groupe « Dépenses fixes » modifiée')
    await expect(row(page, 'Total dépenses fixes')).toHaveAttribute('style', /--tone: var\(--chart-6\)/)
    expect(await bg(page, 'Total dépenses fixes')).not.toBe(totalBefore)
    await expect(grid(page).getByRole('button', { name: 'Couleur du groupe Dépenses fixes' })).toBeFocused()

    // Enregistrée : elle reste après rechargement.
    await page.reload()
    await expect(row(page, 'Loyer')).toHaveAttribute('style', /--tone: var\(--chart-6\)/)
    expect(await serious(new AxeBuilder({ page }))).toEqual([])
  })

  test('réel modifié dans la cellule : hausse, baisse refusée, retrait d’épargne', async ({ page }) => {
    await openBudget(page)
    const shopping = cells(page, 'Shopping')
    await expect(shopping.nth(3)).toHaveText(eur('136,50 €'))

    // Hausse : on tape le nouveau total, une opération « Ajustement » de la différence est créée.
    await shopping.nth(3).click()
    await page.keyboard.type('200')
    await expect(shopping.nth(3).getByRole('textbox', { name: /Réel de Shopping/ })).toHaveValue('200')
    await page.keyboard.press('Enter')
    await expect(shopping.nth(3)).toHaveText(eur('200,00 €'))
    await expect(toast(page)).toContainText(eur('Réel de Shopping : 200,00 € (ajustement +63,50 €)'))

    // Baisse d'une dépense : refusée, la valeur ne change pas.
    await shopping.nth(3).dblclick()
    await expect(shopping.nth(3).getByRole('textbox')).toHaveValue('200,00')
    await page.keyboard.press('Control+A')
    await page.keyboard.type('150')
    await page.keyboard.press('Enter')
    await expect(toast(page)).toContainText('Pour baisser le réel d’une dépense, modifiez ou supprimez une opération dans Opérations.')
    await expect(shopping.nth(3)).toHaveText(eur('200,00 €'))

    // Épargne : 500 → 200, un retrait de 300 € qui compte contre le prévu.
    const livret = cells(page, 'Livret A')
    await livret.nth(3).click()
    await page.keyboard.press('F2')
    await page.keyboard.press('Control+A')
    await page.keyboard.type('200')
    await page.keyboard.press('Tab')
    await expect(livret.nth(3)).toHaveText(eur('200,00 €'))
    await expect(livret.nth(4)).toHaveText(eur('−300,00 €'))
    await expect(toast(page)).toContainText(eur('ajustement −300,00 €, retrait'))

    // Annuler (notification) retire l'ajustement.
    await toast(page).getByRole('button', { name: 'Annuler' }).click()
    await expect(livret.nth(3)).toHaveText(eur('500,00 €'))

    await page.goto('/operations')
    const adj = page.locator('tbody tr').filter({ hasText: 'Ajustement' })
    await expect(adj).toHaveCount(1)
    await expect(adj.locator('.mf-amt')).toHaveText(eur('−63,50 €'))
  })

  test('supprimer une ligne archivée, avec ses opérations, puis annuler', async ({ page }) => {
    await openBudget(page)
    await expect(cells(page, 'Total dépenses variables').nth(3)).toHaveText(eur('396,90 €'))
    await cells(page, 'Shopping').nth(1).click({ button: 'right' })
    await page.getByRole('menuitem', { name: 'Archiver' }).click()
    const archived = page.getByRole('region', { name: 'Lignes archivées' })
    await archived.getByRole('button', { name: 'Supprimer la ligne Shopping' }).click()

    const confirm = page.getByRole('alertdialog', { name: 'Supprimer la ligne « Shopping » ?' })
    await expect(confirm).toContainText(/« Shopping » sera supprimée avec \d+ opérations? et \d+ prévus?\. Les totaux des mois passés changeront\./)
    await expect(confirm.getByRole('button', { name: 'Annuler' })).toBeFocused()
    await confirm.getByRole('button', { name: 'Supprimer' }).click()

    await expect(toast(page)).toContainText('Ligne « Shopping » supprimée')
    await expect(row(page, 'Shopping')).toHaveCount(0)
    await expect(archived).toHaveCount(0)
    await expect(cells(page, 'Total dépenses variables').nth(3)).toHaveText(eur('260,40 €'))

    await toast(page).getByRole('button', { name: 'Annuler' }).click()
    await expect(row(page, 'Shopping')).toBeVisible()
    await expect(cells(page, 'Shopping').nth(3)).toHaveText(eur('136,50 €'))
    await expect(cells(page, 'Total dépenses variables').nth(3)).toHaveText(eur('396,90 €'))
  })

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`captures, ${colorScheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme })
      await openBudget(page)
      await page.evaluate(() => document.fonts.ready)
      await page.screenshot({ path: `tests/captures/ameliorations/1440-${colorScheme}-budget.png`, fullPage: true })
      expect(await serious(new AxeBuilder({ page }))).toEqual([])
      await cells(page, 'Shopping').nth(3).click()
      await page.keyboard.type('200')
      await page.screenshot({ path: `tests/captures/ameliorations/1440-${colorScheme}-reel.png` })
      await page.keyboard.press('Escape')
      await page.locator('.topbar .monthpicker').getByRole('button', { name: 'Novembre 2026' }).click()
      await page.screenshot({ path: `tests/captures/ameliorations/1440-${colorScheme}-mois.png` })
    })
  }
})

test.describe('mobile', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`sélecteur de mois et grille colorée, ${colorScheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme })
      await openBudget(page)
      const picker = page.locator('.phone-head .monthpicker')
      await picker.getByRole('button', { name: 'Nov. 2026' }).tap()
      const pop = picker.getByRole('dialog', { name: 'Choisir le mois' })
      await expect(pop).toBeVisible()
      // Cibles de 44 px, le panneau tient dans l'écran.
      expect((await pop.getByRole('button', { name: 'Mars 2026' }).boundingBox())!.height).toBeGreaterThanOrEqual(44)
      const box = (await pop.boundingBox())!
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(390)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
      await page.evaluate(() => document.fonts.ready)
      await page.screenshot({ path: `tests/captures/ameliorations/390-${colorScheme}-mois.png` })
      await pop.getByRole('button', { name: 'Mars 2026' }).tap()
      await expect(page).toHaveURL(/mois=2026-03/)
      await page.goto('/budget')
      await expect(row(page, 'Shopping')).toBeVisible()
      await page.screenshot({ path: `tests/captures/ameliorations/390-${colorScheme}-budget.png`, fullPage: true })
    })
  }
})
