import { expect, test, type Page } from '@playwright/test'
import { loginAs, seed } from './seed'

const NBSP = ' '
const eur = (s: string) => s.replace(/ /g, NBSP)

test.beforeEach(() => seed())

const grid = (page: Page) => page.getByRole('grid', { name: /Opérations de/ })
const bodyRows = (page: Page) => grid(page).locator('tbody tr')
const toast = (page: Page) => page.locator('.mf-toast')

test.describe('bureau, 1440 px', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('saisie rapide au clavier dans le panneau, puis annulation', async ({ page }) => {
    await loginAs(page)
    await page.goto('/operations')
    await expect(bodyRows(page)).toHaveCount(35)

    await page.keyboard.press('n')
    const drawer = page.getByRole('dialog', { name: 'Nouvelle opération' })
    await expect(drawer).toBeVisible()
    await expect(drawer.getByLabel('Montant')).toBeFocused()
    await expect(drawer.getByRole('tab', { name: 'Dépense' })).toHaveAttribute('aria-selected', 'true')
    // Catégorie récente présélectionnée, aperçu de l'effet sur son budget.
    await expect(drawer.getByRole('button', { name: 'Alimentation' })).toHaveAttribute('aria-pressed', 'true')
    await page.keyboard.type('54.3')
    await expect(drawer.locator('.txform__preview')).toContainText(eur('168,40 € → 222,70 € sur 250,00 € (89 %)'))
    await expect(drawer.locator('.mf-ref')).toHaveText('Ligne 1')
    await drawer.getByLabel('Libellé').fill('Marché')
    await page.keyboard.press('Enter')

    await expect(drawer).toBeHidden()
    await expect(toast(page)).toContainText(eur('Ajouté en ligne 1 : −54,30 € · Alimentation'))
    await expect(bodyRows(page)).toHaveCount(36)
    await expect(bodyRows(page).first()).toContainText('Marché')

    await toast(page).getByRole('button', { name: 'Annuler' }).click()
    await expect(toast(page)).toContainText('Ajout annulé.')
    await expect(bodyRows(page)).toHaveCount(35)
  })

  test('un revenu se saisit avec le sens « Revenu »', async ({ page }) => {
    await loginAs(page)
    await page.goto('/operations')
    await page.locator('header.topbar').getByRole('button', { name: 'Ajouter une opération' }).click()
    const drawer = page.getByRole('dialog', { name: 'Nouvelle opération' })
    await drawer.getByRole('tab', { name: 'Revenu' }).click()
    await expect(drawer.getByRole('button', { name: 'Salaire net' })).toHaveAttribute('aria-pressed', 'true')
    await expect(drawer.getByRole('button', { name: 'Alimentation' })).toHaveCount(0)
    await drawer.getByLabel('Montant').fill('120')
    await drawer.getByRole('button', { name: 'Autres revenus' }).click()
    await drawer.getByRole('button', { name: 'Enregistrer' }).click()
    await expect(toast(page)).toContainText(eur('Ajouté en ligne 1 : +120,00 € · Autres revenus'))
    await expect(bodyRows(page).first().locator('.mf-in')).toHaveText(eur('+120,00 €'))
  })

  test('erreurs de saisie reliées aux champs, la saisie est conservée', async ({ page }) => {
    await loginAs(page)
    await page.keyboard.press('n')
    const drawer = page.getByRole('dialog', { name: 'Nouvelle opération' })
    await drawer.getByRole('button', { name: 'Enregistrer' }).click()
    const amount = drawer.getByLabel('Montant')
    await expect(amount).toHaveAttribute('aria-invalid', 'true')
    await expect(amount).toHaveAccessibleDescription('Saisissez un montant.')
    await amount.fill('12,345')
    await page.keyboard.press('Control+Enter')
    await expect(amount).toHaveAccessibleDescription(/pas valide/)
    await expect(amount).toHaveValue('12,345')
  })

  test('fermer avec une saisie en cours demande confirmation', async ({ page }) => {
    await loginAs(page)
    await page.keyboard.press('n')
    const drawer = page.getByRole('dialog', { name: 'Nouvelle opération' })
    await page.keyboard.type('20')
    await page.keyboard.press('Escape')
    const confirm = page.getByRole('alertdialog', { name: 'Abandonner la saisie ?' })
    await expect(confirm).toBeVisible()
    await expect(confirm.getByRole('button', { name: 'Continuer la saisie' })).toBeFocused()
    await confirm.getByRole('button', { name: 'Continuer la saisie' }).click()
    await expect(drawer).toBeVisible()
    // Le montant a été normalisé quand le champ a perdu le focus.
    await expect(drawer.getByLabel('Montant')).toHaveValue('20,00')

    await page.keyboard.press('Escape')
    await page.getByRole('alertdialog').getByRole('button', { name: 'Abandonner' }).click()
    await expect(drawer).toBeHidden()

    // Sans saisie, Échap ferme directement.
    await page.keyboard.press('n')
    await expect(drawer).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(drawer).toBeHidden()
  })

  test('grille : sélection, barre de formule, modification au clavier, Ctrl Z', async ({ page }) => {
    await loginAs(page)
    await page.goto('/operations')
    await expect(bodyRows(page).first()).toContainText('Courses Leclerc')
    await bodyRows(page).first().click()
    await expect(page.locator('.mf-formula__name')).toHaveText('D1')
    await expect(page.locator('.mf-formula__expr')).toHaveText(eur('= −54,30 € · Alimentation · Courses Leclerc · 28/11'))

    await page.keyboard.press('ArrowDown')
    await expect(page.locator('.mf-formula__name')).toHaveText('D2')
    await expect(bodyRows(page).nth(1)).toBeFocused()
    await page.keyboard.press('ArrowUp')

    await page.keyboard.press('Enter')
    const drawer = page.getByRole('dialog', { name: 'Modifier l’opération' })
    await expect(drawer.locator('.mf-ref')).toHaveText('Ligne 1')
    await expect(drawer.getByLabel('Montant')).toHaveValue('54,30')
    await drawer.getByLabel('Montant').fill('60')
    await page.keyboard.press('Control+Enter')
    await expect(toast(page)).toContainText(eur('Modifié en ligne 1 : −60,00 € · Alimentation'))
    await expect(bodyRows(page).first()).toContainText(eur('−60,00 €'))

    await bodyRows(page).first().click()
    await page.keyboard.press('Control+z')
    await expect(bodyRows(page).first()).toContainText(eur('−54,30 €'))
    await expect(toast(page)).toContainText('Modification annulée.')
  })

  test('suppression d’une ligne avec Suppr, puis Annuler', async ({ page }) => {
    await loginAs(page)
    await page.goto('/operations')
    await bodyRows(page).nth(2).click()
    await page.keyboard.press('Delete')
    await expect(toast(page)).toContainText(eur('Supprimé : −38,00 € · Restaurants et sorties'))
    await expect(bodyRows(page)).toHaveCount(34)
    await toast(page).getByRole('button', { name: 'Annuler' }).click()
    await expect(bodyRows(page)).toHaveCount(35)
    await expect(bodyRows(page).nth(2)).toContainText('Dîner Le Lieu Unique')
  })

  test('suppression groupée confirmée, puis restaurée', async ({ page }) => {
    await loginAs(page)
    await page.goto('/operations')
    await bodyRows(page).nth(1).click()
    await bodyRows(page).nth(3).click({ modifiers: ['Shift'] })
    await expect(page.locator('.mf-formula__name')).toHaveText('3 lignes')
    await page.keyboard.press('Delete')

    const confirm = page.getByRole('alertdialog', { name: 'Supprimer 3 opérations ?' })
    await expect(confirm).toContainText('Les lignes 2 à 4')
    await expect(confirm).toContainText('novembre')
    await expect(confirm.getByRole('button', { name: 'Annuler' })).toBeFocused()
    await confirm.getByRole('button', { name: 'Supprimer 3 opérations' }).click()
    await expect(bodyRows(page)).toHaveCount(32)
    await expect(toast(page)).toContainText('3 opérations supprimées')

    await toast(page).getByRole('button', { name: 'Annuler' }).click()
    await expect(bodyRows(page)).toHaveCount(35)
  })

  test('menu contextuel : dupliquer et déplacer au mois suivant', async ({ page }) => {
    await loginAs(page)
    await page.goto('/operations')
    await bodyRows(page).first().click({ button: 'right' })
    const menu = page.getByRole('menu', { name: 'Ligne 1' })
    await expect(menu.getByRole('menuitem')).toHaveText([/Modifier/, /Dupliquer/, /Déplacer au mois suivant/, /Supprimer/])
    await expect(menu.getByRole('menuitem').first()).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await expect(toast(page)).toContainText(eur('Dupliqué en ligne'))
    await expect(bodyRows(page)).toHaveCount(36)

    await bodyRows(page).first().click({ button: 'right' })
    await page.getByRole('menuitem', { name: /Déplacer au mois suivant/ }).click()
    await expect(toast(page)).toContainText('Déplacé en décembre')
    await expect(bodyRows(page)).toHaveCount(35)

    await bodyRows(page).first().click({ button: 'right' })
    await page.keyboard.press('Escape')
    await expect(page.getByRole('menu')).toHaveCount(0)
  })

  test('un mois sans opération affiche l’état vide', async ({ page }) => {
    await loginAs(page)
    await page.goto('/operations?mois=2026-10')
    await expect(page.locator('.mf-empty__title')).toHaveText('Aucune opération en octobre')
    await expect(page.locator('.mf-empty').getByRole('button', { name: 'Ajouter une opération' })).toBeVisible()
  })

  test('une opération saisie apparaît en temps réel sur un autre appareil', async ({ page, browser }) => {
    const other = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    await loginAs(other)
    await other.goto('/operations')
    await expect(bodyRows(other)).toHaveCount(35)

    await loginAs(page)
    await page.keyboard.press('n')
    await page.keyboard.type('7,20')
    await page.getByRole('dialog').getByLabel('Libellé').fill('Boulangerie du soir')
    await page.keyboard.press('Enter')
    await expect(toast(page)).toContainText('Ajouté')

    await expect(bodyRows(other)).toHaveCount(36)
    await expect(bodyRows(other).first()).toContainText('Boulangerie du soir')
    await other.close()
  })
})

test.describe('mobile, 390 px', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('une opération se saisit en moins de 10 secondes', async ({ page }) => {
    await loginAs(page)
    const start = Date.now()
    await page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('button', { name: 'Ajouter une opération' }).tap()
    await expect(page).toHaveURL(/\/ajouter$/)
    await expect(page.getByRole('heading', { name: 'Nouvelle opération' })).toBeVisible()
    await expect(page.getByLabel('Montant')).toBeFocused()
    await expect(page.locator('.mf-ref')).toHaveText('Ligne 1')
    await page.keyboard.type('12,50')
    await page.getByRole('button', { name: 'Enregistrer l’opération' }).tap()
    await expect(toast(page)).toContainText(eur('Ajouté en ligne 1 : −12,50 € · Alimentation'))
    expect(Date.now() - start).toBeLessThan(10_000)

    // La page est prête pour la saisie suivante.
    await expect(page.getByLabel('Montant')).toHaveValue('')
    await expect(page.getByLabel('Montant')).toBeFocused()
    await expect(page.locator('.mf-ref')).toHaveText('Ligne 1')
  })

  test('un appui sur une ligne ouvre l’édition en plein écran', async ({ page }) => {
    await loginAs(page)
    await page.getByRole('link', { name: 'Voir les opérations du mois' }).tap()
    await bodyRows(page).first().tap()
    const drawer = page.getByRole('dialog', { name: 'Modifier l’opération' })
    await expect(drawer).toBeVisible()
    const box = (await drawer.locator('.mf-drawer').boundingBox())!
    expect(box.width).toBeCloseTo(390, 0)
    await drawer.getByRole('button', { name: 'Supprimer' }).tap()
    await expect(toast(page)).toContainText('Supprimé')
    await expect(bodyRows(page)).toHaveCount(34)
  })

  test('Annuler quitte la saisie, avec confirmation si un montant est saisi', async ({ page }) => {
    await loginAs(page)
    await page.goto('/ajouter')
    await expect(page.getByLabel('Montant')).toBeFocused()
    await page.keyboard.type('9')
    await page.getByRole('button', { name: 'Annuler' }).tap()
    await page.getByRole('alertdialog').getByRole('button', { name: 'Abandonner' }).tap()
    await expect(page).toHaveURL(/\/$/)
  })
})

for (const colorScheme of ['light', 'dark'] as const) {
  test(`captures des opérations, ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme })
    await page.setViewportSize({ width: 1440, height: 900 })
    await loginAs(page)
    await page.goto('/operations')
    await bodyRows(page).nth(1).click()
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({ path: `tests/captures/operations/1440-${colorScheme}.png` })
    await page.keyboard.press('Enter')
    await page.getByRole('dialog').getByLabel('Montant').waitFor()
    await page.waitForTimeout(250)
    await page.screenshot({ path: `tests/captures/operations/1440-${colorScheme}-panneau.png` })

    await page.keyboard.press('Escape')
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/ajouter')
    await expect(page.getByLabel('Montant')).toBeFocused()
    await page.keyboard.type('54,30')
    await page.screenshot({ path: `tests/captures/operations/390-${colorScheme}-saisie.png` })
  })
}
