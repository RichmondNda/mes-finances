import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { loginAs, seed } from './seed'

const NBSP = ' '
const eur = (s: string) => s.replace(/ (€|%)/g, `${NBSP}$1`).replace(/(\d) (\d{3})/g, `$1${NBSP}$2`)

test.beforeEach(() => seed())

const formula = (page: Page) => page.locator('.mf-formula')
const kpi = (page: Page, ref: string) => page.locator('.mf-kpi').filter({ has: page.locator('.mf-ref', { hasText: new RegExp(`^${ref}$`) }) })
const grid = (page: Page) => page.getByRole('grid', { name: 'Supports' })
const row = (page: Page, name: string) => grid(page).locator('tbody tr').filter({ has: page.getByRole('rowheader', { name, exact: true }) })

async function open(page: Page) {
  await loginAs(page)
  await page.goto('/epargne')
  await expect(grid(page)).not.toHaveAttribute('aria-busy', 'true')
}

test.describe('bureau', () => {
  test.use({ viewport: { width: 1440, height: 1100 } })

  test('conforme à Epargne.dc.html : cellules nommées, supports, objectifs', async ({ page }) => {
    await open(page)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Épargne et investissements')
    await expect(page.locator('.pagesub')).toHaveText('Valeurs saisies à la main ; dernière mise à jour le 28/11 : PEA et Compte-titres.')
    await expect(kpi(page, 'Patrimoine')).toContainText(eur('16 783,50 €'))
    await expect(kpi(page, 'Patrimoine').locator('.mf-kpi__delta')).toHaveText(eur('+433,50 € de plus-value sur 16 350,00 € versés (+2,7 %)'))
    await expect(kpi(page, 'B2')).toContainText(eur('10 510,00 €'))
    await expect(kpi(page, 'B2').locator('.mf-kpi__delta')).toHaveText(eur('34,8 % des revenus'))
    await expect(kpi(page, 'B3')).toContainText(eur('850,00 €'))
    await expect(kpi(page, 'B3').locator('.mf-kpi__delta')).toHaveText('Comme prévu au budget')
    await expect(kpi(page, 'B4')).toContainText(eur('875,83 €'))

    await expect(row(page, 'Livret A').locator('td')).toHaveText(['1', eur('9 400,00 €'), eur('9 516,80 €'), eur('+116,80 €'), eur('+1,2 %'), '31/12/2025', eur('83 %')])
    await expect(row(page, 'PEA').locator('td')).toHaveText(['2', eur('4 650,00 €'), eur('5 038,60 €'), eur('+388,60 €'), eur('+8,4 %'), '28/11', eur('50 %')])
    await expect(row(page, 'Compte-titres').locator('td')).toHaveText(['3', eur('2 300,00 €'), eur('2 228,10 €'), eur('−71,90 €'), eur('−3,1 %'), '28/11', 'Pas d’objectif'])
    await expect(row(page, 'Compte-titres').locator('td').nth(3)).toHaveClass(/mf-cell--bad/)
    await expect(row(page, 'Total').locator('td').nth(2)).toHaveText(eur('16 783,50 €'))
    await expect(page.locator('.epargne__foot')).toHaveText(eur('Objectifs : Livret A 11 500 € · PEA 10 000 €'))

    await expect(formula(page).locator('.mf-formula__expr')).toHaveText(eur('= Livret A 9 516,80 + PEA 5 038,60 + Compte-titres 2 228,10'))
    await kpi(page, 'B4').click()
    await expect(formula(page).locator('.mf-formula__expr')).toHaveText(eur('= B2 / 12 = 875,83 €'))

    const chart = page.locator('.mf-chart')
    await expect(chart.locator('.mf-chart__title')).toHaveText('Le patrimoine a été multiplié par 2,5 en un an, surtout grâce aux versements')
    await expect(chart.locator('.mf-legend')).toHaveText(/Valeur\s*Versé cumulé/)
    await expect(chart.locator('.c-plan')).toHaveCount(1)
    await expect(chart.locator('.c-dot')).toHaveCount(0)
  })

  test('grille au clavier : formule de la cellule, Entrée ouvre la mise à jour', async ({ page }) => {
    await open(page)
    await row(page, 'Livret A').locator('td').nth(2).click()
    await expect(formula(page).locator('.mf-formula__name')).toHaveText('D2')
    await page.keyboard.press('ArrowDown')
    await expect(formula(page).locator('.mf-formula__name')).toHaveText('D3')
    await expect(formula(page).locator('.mf-formula__expr')).toHaveText(eur('= PEA relevé du 28/11/2026 5 038,60 + versements depuis 0,00 = 5 038,60 €'))
    await expect(row(page, 'PEA').locator('td').nth(2)).toHaveClass(/mf-cell--selected/)
    await expect(row(page, 'PEA').locator('td').nth(2)).toBeFocused()
    await page.keyboard.press('ArrowLeft')
    await expect(formula(page).locator('.mf-formula__name')).toHaveText('C3')
    await page.keyboard.press('Control+End')
    await expect(formula(page).locator('.mf-formula__name')).toHaveText('C5')
    await page.keyboard.press('ArrowUp')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Enter')
    await expect(page.getByRole('combobox', { name: 'Support' })).toHaveValue(await page.getByRole('combobox', { name: 'Support' }).locator('option', { hasText: 'Compte-titres' }).getAttribute('value') as string)
    await expect(page.getByLabel('Valeur au 29/11/2026')).toBeFocused()
    await expect(page.locator('.mf-sheet__title .mf-ref').last()).toHaveText('D4')
  })

  test('mettre à jour une valeur et un objectif', async ({ page }) => {
    await open(page)
    await row(page, 'Compte-titres').locator('td').nth(2).dblclick()
    const value = page.getByLabel('Valeur au 29/11/2026')
    await expect(value).toBeFocused()
    await value.fill('2 400,5')
    await page.getByLabel('Objectif en euros (facultatif)').fill('5000')
    await page.getByRole('button', { name: 'Enregistrer' }).click()
    await expect(page.locator('.mf-toast')).toContainText(eur('Valeur de « Compte-titres » enregistrée : 2 400,50 € au 29/11/2026.'))
    await expect(row(page, 'Compte-titres').locator('td')).toHaveText(['3', eur('2 300,00 €'), eur('2 400,50 €'), eur('+100,50 €'), eur('+4,4 %'), '29/11', eur('48 %')])
    await expect(kpi(page, 'Patrimoine')).toContainText(eur('16 955,90 €'))
    // Le même jour : le relevé est remplacé, pas dupliqué.
    await value.fill('2 410')
    await page.getByRole('button', { name: 'Enregistrer' }).click()
    await expect(row(page, 'Compte-titres').locator('td').nth(2)).toHaveText(eur('2 410,00 €'))
    await page.reload()
    await expect(row(page, 'Compte-titres').locator('td').nth(2)).toHaveText(eur('2 410,00 €'))
    await expect(page.locator('.epargne__foot')).toContainText(eur('Compte-titres 5 000 €'))
  })

  test('saisie invalide : message sous le champ', async ({ page }) => {
    await open(page)
    await page.getByRole('button', { name: 'Mettre à jour les valeurs' }).click()
    await expect(page.getByRole('combobox', { name: 'Support' })).toBeFocused()
    await page.getByLabel(/^Valeur au/).fill('abc')
    await page.getByRole('button', { name: 'Enregistrer' }).click()
    await expect(page.getByText('Cette valeur n’est pas valide. Exemple : 5 038,60.')).toBeVisible()
    await expect(page.getByLabel(/^Valeur au/)).toHaveAttribute('aria-invalid', 'true')
    await page.getByRole('button', { name: 'Annuler' }).click()
    await expect(page.getByLabel(/^Valeur au/)).toHaveValue('9516,80')
  })

  test('exporter en .xlsx', async ({ page }) => {
    await open(page)
    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Exporter en .xlsx' }).click()
    expect((await download).suggestedFilename()).toBe('epargne-2026-11.xlsx')
  })

  test('aucune violation grave (axe)', async ({ page }) => {
    await open(page)
    await expect(page.locator('.mf-chart__title')).toBeVisible()
    const r = await new AxeBuilder({ page }).analyze()
    expect(r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id} : ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])
  })
})

test.describe('mobile', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('lisible à 390 px, sans défilement horizontal', async ({ page }) => {
    await open(page)
    await expect(kpi(page, 'Patrimoine')).toContainText(eur('16 783,50 €'))
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    const box = (await page.getByRole('button', { name: 'Enregistrer' }).boundingBox())!
    expect(box.height).toBeGreaterThanOrEqual(44)
    const r = await new AxeBuilder({ page }).analyze()
    expect(r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([])
  })
})

for (const colorScheme of ['light', 'dark'] as const) {
  test(`captures de l’épargne, ${colorScheme}`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.emulateMedia({ colorScheme })
    await open(page)
    await expect(page.locator('.mf-chart__title')).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({ path: `tests/captures/epargne/1440-${colorScheme}.png`, fullPage: true })
    await page.setViewportSize({ width: 390, height: 844 })
    await page.screenshot({ path: `tests/captures/epargne/390-${colorScheme}.png`, fullPage: true })
  })
}
