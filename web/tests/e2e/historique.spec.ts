import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { loginAs, seed } from './seed'

const NBSP = ' '
const eur = (s: string) => s.replace(/ (€|%)/g, `${NBSP}$1`).replace(/(\d) (\d{3})/g, `$1${NBSP}$2`)

test.beforeEach(() => seed())

const formula = (page: Page) => page.locator('.mf-formula')
const grid = (page: Page) => page.getByRole('grid', { name: 'Historique sur 12 mois' })
const row = (page: Page, name: string) => grid(page).locator('tbody tr').filter({ has: page.getByRole('rowheader', { name, exact: true }) })

async function open(page: Page) {
  await loginAs(page)
  await page.goto('/historique')
  await expect(grid(page)).not.toHaveAttribute('aria-busy', 'true')
}

test.describe('bureau', () => {
  test.use({ viewport: { width: 1440, height: 1000 } })

  test('conforme à Historique.dc.html : grille, mises en forme, faits de l’année', async ({ page }) => {
    await open(page)
    await expect(page.locator('.mf-month__label').first()).toHaveText('Déc. 2025 – nov. 2026')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Historique sur 12 mois')
    await expect(page.locator('.pagehead .pagesub').first()).toHaveText(eur('30 229,06 € de revenus, 10 510,00 € épargnés : 34,8 % des revenus mis de côté sur l’année.'))
    await expect(grid(page).locator('thead th')).toHaveText(['Ligne', 'Ligne', 'Déc. 25', 'Janv.', 'Févr.', 'Mars', 'Avr.', 'Mai', 'Juin', 'Juil.', 'Août', 'Sept.', 'Oct.', 'Nov. 26', 'Total', 'Moyenne'])
    const dep = row(page, 'Dépenses').locator('td')
    await expect(dep.nth(1)).toHaveText(eur('−1 473,82 €'))
    await expect(dep.nth(4)).toHaveClass(/mf-cell--bad/)
    await expect(dep.nth(6)).toHaveClass(/mf-cell--bad/)
    await expect(dep.nth(14)).toHaveText(eur('−1 508,72 €'))
    await expect(row(page, 'Revenus').locator('td').nth(13)).toHaveText(eur('30 229,06 €'))
    await expect(row(page, 'Taux d’épargne').locator('td').nth(12)).toHaveText(eur('33,8 %'))
    const sol = row(page, 'Solde disponible').locator('td')
    await expect(sol.nth(12)).toHaveText(eur('276,93 €'))
    await expect(sol.nth(13)).toHaveText(eur('1 614,44 €'))
    await expect(sol.nth(3)).toHaveClass(/mf-cell--warn/)
    await expect(sol.nth(7)).toHaveClass(/mf-cell--good/)
    await expect(page.locator('.historique__legend .mf-badge')).toHaveText([eur('sous 100 €'), eur('300 € et plus'), eur('plus de 1 735 €')])

    await expect(formula(page).locator('.mf-formula__name')).toHaveText('O6')
    await expect(formula(page).locator('.mf-formula__expr')).toHaveText(eur('= SOMME(C6:N6) = 1 614,44 €'))

    const chart = page.locator('.mf-chart')
    await expect(chart.locator('.mf-chart__title')).toHaveText('Mars et mai ont été les mois les plus dépensiers')
    await expect(chart.locator('.mf-chart__sub')).toHaveText(eur('Dépenses mensuelles, hors épargne ; trait : moyenne de 1 508,72 €'))
    await expect(chart.locator('.c-label')).toHaveText(eur('1 912 €'))
    await expect(chart.locator('.c-real--over')).toHaveCount(1)

    const facts = page.locator('section.mf-sheet').filter({ hasText: 'Ce que montre l’année' }).locator('tr')
    await expect(facts.nth(0)).toHaveText(eur('Meilleur moisjuin · 357,71 €'))
    await expect(facts.nth(1).locator('td')).toHaveClass(/mf-cell--warn/)
    await expect(facts.nth(5)).toHaveText(eur('Solde cumulé1 614,44 €'))
  })

  test('format des négatifs : parenthèses', async ({ page }) => {
    await open(page)
    await page.getByRole('tab', { name: '(54,30 €)' }).click()
    await expect(row(page, 'Dépenses').locator('td').nth(1)).toHaveText(eur('(1 473,82 €)'))
    await page.reload()
    await expect(row(page, 'Dépenses').locator('td').nth(1)).toHaveText(eur('(1 473,82 €)'))
    await page.getByRole('tab', { name: '(54,30 €)' }).focus()
    await page.keyboard.press('ArrowLeft')
    await expect(row(page, 'Dépenses').locator('td').nth(1)).toHaveText(eur('−1 473,82 €'))
  })

  test('grille au clavier, formule de chaque cellule', async ({ page }) => {
    await open(page)
    await row(page, 'Solde disponible').locator('td').nth(1).click()
    await expect(formula(page).locator('.mf-formula__name')).toHaveText('C6')
    await expect(formula(page).locator('.mf-formula__expr')).toHaveText(eur('= C2 − C3 − C4 = 150,18 €'))
    await page.keyboard.press('End')
    await expect(formula(page).locator('.mf-formula__name')).toHaveText('P6')
    await page.keyboard.press('Control+Home')
    await expect(formula(page).locator('.mf-formula__name')).toHaveText('C2')
    await expect(row(page, 'Revenus').locator('td').nth(1)).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowLeft')
    await expect(formula(page).locator('.mf-formula__name')).toHaveText('C3')
    await page.keyboard.press('Escape')
    await expect(formula(page).locator('.mf-formula__name')).toHaveText('O6')
  })

  test('mois précédent : la période recule d’un mois', async ({ page }) => {
    await open(page)
    await page.getByRole('button', { name: 'Mois précédent' }).click()
    await expect(page.locator('.mf-month__label').first()).toHaveText('Nov. 2025 – oct. 2026')
    await expect(grid(page).locator('thead th').nth(2)).toHaveText('Nov. 25')
  })

  test('exporter en .xlsx', async ({ page }) => {
    await open(page)
    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Exporter en .xlsx' }).click()
    expect((await download).suggestedFilename()).toBe('historique-2025-12-a-2026-11.xlsx')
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

  test('la grille défile seule, la page ne déborde pas', async ({ page }) => {
    await open(page)
    await expect(page.locator('.shell-mobile .mf-month__label')).toHaveText('Déc. 25 – nov. 26')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    const scroll = page.locator('.mf-scroll').first()
    expect(await scroll.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true)
    const r = await new AxeBuilder({ page }).analyze()
    expect(r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([])
  })
})

for (const colorScheme of ['light', 'dark'] as const) {
  test(`captures de l’historique, ${colorScheme}`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.emulateMedia({ colorScheme })
    await open(page)
    await expect(page.locator('.mf-chart__title')).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({ path: `tests/captures/historique/1440-${colorScheme}.png`, fullPage: true })
    await page.setViewportSize({ width: 390, height: 844 })
    await page.screenshot({ path: `tests/captures/historique/390-${colorScheme}.png`, fullPage: true })
  })
}
