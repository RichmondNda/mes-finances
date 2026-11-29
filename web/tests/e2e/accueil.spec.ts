import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { loginAs, seed } from './seed'

const NBSP = ' '
const eur = (s: string) => s.replace(/ (€|%)/g, `${NBSP}$1`).replace(/(\d) (\d{3})/g, `$1${NBSP}$2`)

test.beforeEach(() => seed())

const formula = (page: Page) => page.locator('.mf-formula')
const kpi = (page: Page, ref: string) => page.locator('.shell-desktop .mf-kpi').filter({ has: page.locator('.mf-ref', { hasText: new RegExp(`^${ref}$`) }) })
const section = (page: Page, title: string) => page.locator('section.mf-sheet:visible').filter({ has: page.locator('.mf-sheet__title', { hasText: title }) })
const rowOf = (page: Page, title: string, name: string) => section(page, title).locator('tbody tr').filter({ has: page.getByRole('rowheader', { name }) })

test.describe('bureau', () => {
  test.use({ viewport: { width: 1440, height: 1180 } })

  test('conforme à Main.dc.html : cellules nommées, alertes, formule', async ({ page }) => {
    await loginAs(page)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Novembre 2026')
    await expect(page.locator('.pagesub')).toContainText('35 opérations ce mois-ci')
    await expect(page.locator('.pagehead .mf-badge')).toHaveText([eur('Restaurants et sorties à 92 %'), eur('Shopping dépassé de 16,50 €')])

    await expect(kpi(page, 'Solde')).toContainText(eur('276,93 €'))
    await expect(kpi(page, 'Solde').locator('.mf-kpi__delta')).toHaveText(eur('+117,98 € par rapport à octobre'))
    await expect(kpi(page, 'Solde').locator('.mf-kpi__delta')).toHaveClass(/mf-kpi__delta--up/)
    await expect(kpi(page, 'B2')).toContainText(eur('2 513,00 €'))
    await expect(kpi(page, 'B2').locator('.mf-kpi__delta')).toHaveText('Identiques à octobre')
    await expect(kpi(page, 'B3').locator('.mf-kpi__delta')).toHaveText(eur('−16,2 % vs oct.'))
    await expect(kpi(page, 'B4').locator('.mf-kpi__delta')).toHaveText(eur('33,8 % des revenus · objectif 30 %'))
    await expect(kpi(page, 'B5')).toContainText(eur('103,10 €'))
    await expect(kpi(page, 'B5').locator('.mf-kpi__delta')).toHaveText(eur('sur 500,00 € de variables'))

    await expect(formula(page).locator('.mf-formula__name')).toHaveText('Solde')
    await expect(formula(page).locator('.mf-formula__expr')).toHaveText(eur('= Revenus 2 513,00 − Dépenses 1 386,07 − Épargne 850,00'))
    await kpi(page, 'B5').click()
    await expect(kpi(page, 'B5')).toHaveAttribute('aria-pressed', 'true')
    await expect(formula(page).locator('.mf-formula__name')).toHaveText('B5')
    await expect(formula(page).locator('.mf-formula__expr')).toHaveText(eur('= Prévu variables 500,00 − Réel variables 396,90 = 103,10 €'))
    // Au clavier : focus sur la cellule, Entrée.
    await kpi(page, 'B3').focus()
    await page.keyboard.press('Enter')
    await expect(formula(page).locator('.mf-formula__name')).toHaveText('B3')
  })

  test('grilles : variables, dernières opérations, patrimoine', async ({ page }) => {
    await loginAs(page)
    const vars = 'Dépenses variables'
    await expect(section(page, vars).locator('.mf-sheet__title .mf-badge')).toHaveText('2 alertes')
    const shopping = rowOf(page, vars, 'Shopping').locator('td')
    await expect(shopping.nth(0)).toHaveText('3')
    await expect(shopping.nth(2)).toHaveClass(/mf-cell--bad/)
    await expect(rowOf(page, vars, 'Shopping').getByRole('progressbar')).toHaveAttribute('aria-valuenow', '114')
    await expect(rowOf(page, vars, 'Restaurants et sorties').locator('td').nth(2)).toHaveClass(/mf-cell--warn/)
    await expect(rowOf(page, vars, 'Santé').locator('td').nth(2)).toHaveClass(/mf-zero/)
    await expect(rowOf(page, vars, 'Total variables').locator('td')).toHaveText(['5', eur('500,00 €'), eur('396,90 €'), eur('79 %')])
    await expect(section(page, vars)).toContainText(eur('Dépenses fixes : 989,17 € sur 991,37 € prévus'))

    const ops = section(page, 'Dernières opérations').locator('tbody tr')
    await expect(ops).toHaveCount(5)
    await expect(ops.nth(0).locator('td')).toHaveText(['1', '28/11', 'Courses Leclerc', 'Alimentation', eur('−54,30 €')])
    await expect(ops.nth(1).locator('td').nth(4)).toHaveClass(/mf-in/)
    await expect(ops.nth(1).locator('td').nth(4)).toHaveText(eur('+2 263,00 €'))

    const p = 'Patrimoine épargné'
    await expect(rowOf(page, p, 'Livret A').locator('td')).toHaveText([eur('9 400,00 €'), eur('9 516,80 €'), eur('+116,80 €')])
    await expect(rowOf(page, p, 'Compte-titres').locator('td').nth(2)).toHaveClass(/mf-cell--bad/)
    await expect(rowOf(page, p, 'Total').locator('td')).toHaveText([eur('16 350,00 €'), eur('16 783,50 €'), eur('+433,50 €')])

    await section(page, 'Dernières opérations').getByRole('link', { name: 'Voir les 35' }).click()
    await expect(page).toHaveURL(/\/operations$/)
  })

  test('courbe du solde sur douze mois', async ({ page }) => {
    await loginAs(page)
    const chart = page.locator('.mf-chart')
    await expect(chart.locator('.mf-chart__title')).toHaveText(eur('Le solde remonte depuis septembre, après six mois sous 100 €'))
    await expect(chart.locator('.mf-chart__sub')).toHaveText('Solde disponible en fin de mois, décembre 2025 à novembre 2026')
    await expect(chart.getByRole('img')).toHaveAttribute('aria-label', /^Solde mensuel sur douze mois : sous 100\s€ six mois sur douze, 276,93\s€ en novembre$/)
    await expect(chart.locator('.c-warn')).toHaveText(eur('Seuil de confort 100 €'))
    await expect(chart.locator('.c-label')).toHaveText([eur('277 €'), eur('10 €')])
  })

  test('un autre mois : variations et patrimoine suivent le mois affiché', async ({ page }) => {
    await loginAs(page)
    await page.getByRole('button', { name: 'Mois précédent' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Octobre 2026')
    await expect(kpi(page, 'Solde')).toContainText(eur('158,95 €'))
    await expect(kpi(page, 'B3')).toContainText(eur('1 654,05 €'))
    await expect(rowOf(page, 'Patrimoine épargné', 'Total').locator('td').first()).toHaveText(eur('15 500,00 €'))
  })
})

test.describe('clavier et accessibilité, bureau', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('les cellules nommées se parcourent au clavier, focus visible', async ({ page }) => {
    await loginAs(page)
    await kpi(page, 'Solde').focus()
    for (const ref of ['B2', 'B3', 'B4', 'B5']) {
      await page.keyboard.press('Tab')
      await expect(kpi(page, ref)).toBeFocused()
      const outline = await kpi(page, ref).evaluate((el) => getComputedStyle(el).outlineStyle)
      expect(outline).toBe('solid')
    }
    await page.keyboard.press('Space')
    await expect(formula(page).locator('.mf-formula__name')).toHaveText('B5')
    // Ensuite : les liens des feuilles (Ouvrir le budget, Voir les 35, Détail).
    await page.keyboard.press('Tab')
    await expect(page.getByRole('link', { name: 'Ouvrir le budget' })).toBeFocused()
  })

  test('aucune violation grave (axe)', async ({ page }) => {
    await loginAs(page)
    await expect(page.locator('.mf-chart__title')).toBeVisible()
    const r = await new AxeBuilder({ page }).analyze()
    const graves = r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
    expect(graves.map((v) => `${v.id} : ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])
  })
})

test.describe('mobile', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('conforme à Mobile-Accueil.dc.html', async ({ page }) => {
    await loginAs(page)
    const kpis = page.locator('.shell-mobile .mf-kpi')
    await expect(kpis).toHaveCount(4)
    await expect(kpis.nth(0)).toContainText(eur('276,93 €'))
    await expect(kpis.nth(0).locator('.mf-kpi__delta')).toHaveText(eur('+117,98 € vs octobre'))
    await expect(kpis.nth(3)).toHaveText(eur('Épargne850,00 €'))
    await expect(section(page, 'Variables').locator('.mf-sheet__title')).toContainText(eur('reste 103,10 €'))
    await expect(section(page, 'Variables').getByRole('progressbar')).toHaveCount(4)
    await expect(section(page, 'Dernières opérations').locator('tbody tr')).toHaveCount(3)
    await expect(section(page, 'Dernières opérations').locator('tbody tr').first()).toContainText('Alimentation · 28/11')
    // Pas de défilement horizontal.
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    // Cibles tactiles d'au moins 44 px de haut.
    for (const name of ['Tout voir', 'Se déconnecter']) {
      const box = (await page.getByRole(name === 'Tout voir' ? 'link' : 'button', { name }).boundingBox())!
      expect(box.height, name).toBeGreaterThanOrEqual(44)
    }
    const r = await new AxeBuilder({ page }).analyze()
    expect(r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([])
  })
})

for (const colorScheme of ['light', 'dark'] as const) {
  test(`captures de l’accueil, ${colorScheme}`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.emulateMedia({ colorScheme })
    await loginAs(page)
    await expect(page.locator('.mf-chart__title')).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({ path: `tests/captures/accueil/1440-${colorScheme}.png`, fullPage: true })
    await page.setViewportSize({ width: 390, height: 844 })
    await page.screenshot({ path: `tests/captures/accueil/390-${colorScheme}.png`, fullPage: true })
  })
}
