import { expect, test, type Page } from '@playwright/test'
import { loginAs, seed } from './seed'

const NBSP = ' '
const eur = (s: string) => s.replace(/ €/g, `${NBSP}€`).replace(/(\d) (\d{3})/g, `$1${NBSP}$2`)

test.beforeEach(() => seed())
test.use({ viewport: { width: 1440, height: 1180 } })

const grid = (page: Page) => page.getByRole('grid', { name: /Budget de/ })
/** Ligne de la grille par son nom de poste. */
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const row = (page: Page, name: string) => grid(page).locator('tbody tr')
  .filter({ has: page.getByRole('rowheader', { name: new RegExp(`^${escape(name)}( Archivée)?$`) }) })
const cells = (page: Page, name: string) => row(page, name).locator('td')
const formula = (page: Page) => page.locator('.mf-formula')
const toast = (page: Page) => page.locator('.mf-toast')

async function openBudget(page: Page) {
  await loginAs(page)
  await page.goto('/budget')
  await expect(row(page, 'Shopping')).toBeVisible()
}

test('conforme à la maquette : grille, mises en forme, KPI, à surveiller, formule', async ({ page }) => {
  await openBudget(page)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Budget · novembre 2026')
  await expect(grid(page).locator('tbody tr')).toHaveCount(24 + 4) // 24 lignes + 4 « Ajouter une ligne »

  const shopping = cells(page, 'Shopping')
  await expect(shopping.nth(0)).toHaveText('16')
  await expect(shopping.nth(2)).toHaveText(eur('120,00 €'))
  await expect(shopping.nth(3)).toHaveText(eur('136,50 €'))
  await expect(shopping.nth(3)).toHaveClass(/mf-cell--bad/)
  await expect(shopping.nth(4)).toHaveText(eur('−16,50 €'))
  await expect(row(page, 'Shopping').getByRole('progressbar')).toHaveAttribute('aria-valuenow', '114')
  await expect(cells(page, 'Restaurants et sorties').nth(3)).toHaveClass(/mf-cell--warn/)
  await expect(cells(page, 'Santé').nth(3)).toHaveClass(/mf-zero/)
  await expect(cells(page, 'Total dépenses variables').nth(2)).toHaveText(eur('500,00 €'))
  await expect(cells(page, 'Solde du mois').nth(0)).toHaveText('24')

  const kpis = page.locator('.mf-kpi')
  await expect(kpis.nth(0)).toContainText('C24')
  await expect(kpis.nth(0)).toContainText(eur('171,63 €'))
  await expect(kpis.nth(1)).toContainText(eur('276,93 €'))
  await expect(kpis.nth(1)).toContainText(eur('+105,30 € vs prévu'))

  const watch = page.locator('.budget__watchrow')
  await expect(watch).toHaveCount(2)
  await expect(watch.nth(0)).toHaveText(eur('114 %Shopping dépasse de 16,50 €. Deux achats le 8 et le 17 novembre.'))
  await expect(watch.nth(1)).toHaveText(eur('92 %Restaurants et sorties : il reste 8,00 € pour deux jours.'))

  await shopping.nth(3).click()
  await expect(formula(page).locator('.mf-formula__name')).toHaveText('D16')
  await expect(formula(page).locator('.mf-formula__expr')).toHaveText(eur('= Shopping SOMME(Shopping, novembre) · 2 opérations = 136,50 €'))
  await cells(page, 'Total dépenses variables').nth(3).click()
  await expect(formula(page).locator('.mf-formula__expr')).toHaveText(eur('= Total dépenses variables SOMME(D14:D17) = 396,90 €'))
  await cells(page, 'Solde du mois').nth(2).click()
  await expect(formula(page).locator('.mf-formula__expr')).toHaveText(eur('= Solde du mois C4 − C12 − C18 − C23 = 171,63 €'))
})

test('le prévu se modifie dans la cellule, entièrement au clavier, et Ctrl Z l’annule', async ({ page }) => {
  await openBudget(page)
  // Tab entre dans la grille, les flèches se déplacent.
  await cells(page, 'Salaire net').nth(3).click()
  for (let i = 0; i < 12; i++) await page.keyboard.press('ArrowDown')
  await expect(formula(page).locator('.mf-formula__name')).toHaveText('D16')
  await page.keyboard.press('ArrowLeft')
  await expect(formula(page).locator('.mf-formula__name')).toHaveText('C16')
  await expect(cells(page, 'Shopping').nth(2)).toBeFocused()

  // Un chiffre tapé commence la saisie ; Entrée valide et descend.
  await page.keyboard.type('150')
  await expect(cells(page, 'Shopping').nth(2)).toHaveClass(/mf-cell--editing/)
  await page.keyboard.press('Enter')
  await expect(cells(page, 'Shopping').nth(2)).toHaveText(eur('150,00 €'))
  await expect(row(page, 'Shopping').getByRole('progressbar')).toHaveAttribute('aria-valuenow', '91')
  await expect(cells(page, 'Shopping').nth(3)).toHaveClass(/mf-cell--warn/)
  await expect(formula(page).locator('.mf-formula__name')).toHaveText('C17')
  await expect(cells(page, 'Total dépenses variables').nth(2)).toHaveText(eur('530,00 €'))

  // Entrée ouvre la cellule avec sa valeur ; une saisie invalide reste affichée, en erreur.
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('Enter')
  const input = cells(page, 'Shopping').nth(2).getByRole('textbox')
  await expect(input).toHaveValue('150,00')
  await input.fill('12,5,0')
  await page.keyboard.press('Enter')
  await expect(cells(page, 'Shopping').nth(2)).toHaveClass(/mf-cell--error/)
  await expect(input).toHaveValue('12,5,0')
  await expect(page.getByRole('alert').filter({ hasText: 'pas valide' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(cells(page, 'Shopping').nth(2)).toHaveText(eur('150,00 €'))

  await page.keyboard.press('Control+z')
  await expect(cells(page, 'Shopping').nth(2)).toHaveText(eur('120,00 €'))
  await expect(toast(page)).toContainText('Prévu rétabli.')

  // F2 puis Tab : valide et passe à la colonne Réel.
  await cells(page, 'Shopping').nth(2).click()
  await page.keyboard.press('F2')
  await page.keyboard.press('Control+a')
  await page.keyboard.type('99,5')
  await page.keyboard.press('Tab')
  await expect(cells(page, 'Shopping').nth(2)).toHaveText(eur('99,50 €'))
  await expect(formula(page).locator('.mf-formula__name')).toHaveText('D16')
})

test('une ligne ajoutée apparaît dans son groupe et dans les totaux', async ({ page }) => {
  await openBudget(page)
  const addButtons = grid(page).getByRole('button', { name: 'Ajouter une ligne' })
  await expect(addButtons).toHaveCount(4)
  await addButtons.nth(2).click()

  const dialog = page.getByRole('dialog', { name: 'Ajouter une ligne aux dépenses variables' })
  await expect(dialog.getByLabel('Nom')).toBeFocused()
  await expect(dialog.getByRole('button', { name: 'Vert' })).toHaveAttribute('aria-pressed', 'true')
  await dialog.getByLabel('Nom').fill('shopping')
  await dialog.getByRole('button', { name: 'Ajouter la ligne' }).click()
  await expect(dialog.getByLabel('Nom')).toHaveAccessibleDescription('Une ligne « Shopping » existe déjà dans ce groupe.')

  await dialog.getByLabel('Nom').fill('Cadeaux')
  await dialog.getByRole('button', { name: 'Rose' }).click()
  await dialog.getByLabel('Prévu de novembre').fill('40')
  await page.keyboard.press('Enter')
  await expect(dialog).toBeHidden()
  await expect(toast(page)).toContainText(eur('Ligne « Cadeaux » ajoutée aux dépenses variables (prévu 40,00 €)'))

  await expect(cells(page, 'Cadeaux').nth(0)).toHaveText('18')
  await expect(cells(page, 'Cadeaux').nth(2)).toBeFocused()
  await expect(cells(page, 'Total dépenses variables').nth(2)).toHaveText(eur('540,00 €'))
  await expect(cells(page, 'Total dépenses variables').nth(0)).toHaveText('19')
  await expect(page.locator('.mf-kpi').nth(0)).toContainText(eur('131,63 €'))

  // La nouvelle ligne est proposée à la saisie d'une opération.
  await page.keyboard.press('n')
  await expect(page.getByRole('dialog', { name: 'Nouvelle opération' }).getByRole('button', { name: 'Cadeaux' })).toBeVisible()
  await page.keyboard.press('Escape')

  // Annuler l'ajout supprime la ligne et son prévu.
  await page.keyboard.press('Control+z')
  await expect(row(page, 'Cadeaux')).toHaveCount(0)
  await expect(cells(page, 'Total dépenses variables').nth(2)).toHaveText(eur('500,00 €'))
})

test('menu de ligne : renommer, changer la couleur, réordonner, archiver et désarchiver', async ({ page }) => {
  await openBudget(page)
  await cells(page, 'Santé').nth(1).click({ button: 'right' })
  const menu = page.getByRole('menu', { name: 'Ligne 17 · Santé' })
  await expect(menu.getByRole('menuitem')).toHaveText([/Ajouter une opération/, /Renommer/, /Changer la couleur/, /Monter/, /Archiver/])

  await menu.getByRole('menuitem', { name: 'Renommer' }).click()
  const dialog = page.getByRole('dialog', { name: 'Modifier la ligne' })
  await expect(dialog.getByLabel('Nom')).toHaveValue('Santé')
  await expect(dialog.getByLabel(/Prévu/)).toHaveCount(0)
  await dialog.getByLabel('Nom').fill('Santé et pharmacie')
  await dialog.getByRole('button', { name: 'Ambre' }).click()
  await dialog.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(row(page, 'Santé et pharmacie')).toBeVisible()
  await expect(row(page, 'Santé et pharmacie').locator('.mf-cat__dot')).toHaveAttribute('style', /chart-3/)

  // Alt ↑ : la ligne monte au-dessus de Shopping.
  await cells(page, 'Santé et pharmacie').nth(2).click()
  await page.keyboard.press('Alt+ArrowUp')
  await expect(cells(page, 'Santé et pharmacie').nth(0)).toHaveText('16')
  await expect(cells(page, 'Shopping').nth(0)).toHaveText('17')
  await expect(cells(page, 'Santé et pharmacie').nth(2)).toBeFocused()
  await page.keyboard.press('Shift+F10')
  await page.getByRole('menuitem', { name: 'Descendre' }).click()
  await expect(cells(page, 'Shopping').nth(0)).toHaveText('16')

  // Archiver : la ligne disparaît du budget et son prévu des totaux.
  await cells(page, 'Santé et pharmacie').nth(1).click({ button: 'right' })
  await page.getByRole('menuitem', { name: 'Archiver' }).click()
  await expect(toast(page)).toContainText('« Santé et pharmacie » archivée. Elle reste dans l’historique.')
  await expect(row(page, 'Santé et pharmacie')).toHaveCount(0)
  await expect(cells(page, 'Total dépenses variables').nth(2)).toHaveText(eur('470,00 €'))
  const archived = page.getByRole('region', { name: 'Lignes archivées' })
  await expect(archived).toContainText('Santé et pharmacie')

  // Elle n'est plus proposée à la saisie.
  await page.keyboard.press('n')
  await expect(page.getByRole('dialog', { name: 'Nouvelle opération' }).getByRole('button', { name: 'Santé et pharmacie' })).toHaveCount(0)
  await page.keyboard.press('Escape')

  await archived.getByRole('button', { name: 'Désarchiver' }).click()
  await expect(row(page, 'Santé et pharmacie')).toBeVisible()
  await expect(archived).toHaveCount(0)
})

test('une ligne archivée avec des opérations reste visible ce mois-ci, avec le badge, et ses opérations restent', async ({ page }) => {
  await openBudget(page)
  await cells(page, 'Shopping').nth(1).click({ button: 'right' })
  await page.getByRole('menuitem', { name: 'Archiver' }).click()
  await expect(row(page, 'Shopping').locator('.mf-badge')).toHaveText('Archivée')
  await expect(cells(page, 'Total dépenses variables').nth(3)).toHaveText(eur('396,90 €'))

  // Décembre : plus aucune opération, la ligne disparaît.
  await page.keyboard.press(']')
  await expect(page).toHaveURL(/mois=2026-12/)
  await expect(row(page, 'Alimentation')).toBeVisible()
  await expect(row(page, 'Shopping')).toHaveCount(0)

  await page.goto('/operations')
  await expect(page.getByRole('grid').locator('tbody tr').filter({ hasText: 'Librairie' })).toContainText('Shopping')
})

test('copier sur le mois suivant, avec confirmation si des prévus existent déjà', async ({ page }) => {
  await openBudget(page)
  await page.locator('header.topbar').getByRole('button', { name: 'Copier sur décembre' }).click()
  await expect(toast(page)).toContainText('Budget copié sur décembre : 15 lignes')

  await page.keyboard.press(']')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Budget · décembre 2026')
  await expect(cells(page, 'Loyer').nth(2)).toHaveText(eur('770,00 €'))
  await expect(cells(page, 'Loyer').nth(3)).toHaveText(eur('0,00 €'))
  await cells(page, 'Loyer').nth(2).click()
  await page.keyboard.type('800')
  await page.keyboard.press('Enter')
  await expect(cells(page, 'Loyer').nth(2)).toHaveText(eur('800,00 €'))

  await page.keyboard.press('[')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Budget · novembre 2026')
  await page.locator('.budget__prepare').getByRole('button', { name: 'Copier sur décembre' }).click()
  const confirm = page.getByRole('alertdialog', { name: 'Remplacer le budget de décembre ?' })
  await expect(confirm).toContainText('1 prévu déjà saisi sera remplacé par ceux de novembre.')
  await confirm.getByRole('button', { name: 'Remplacer' }).click()
  await expect(toast(page)).toContainText('Budget copié sur décembre : 1 ligne')

  await toast(page).getByRole('button', { name: 'Annuler' }).click()
  await page.keyboard.press(']')
  await expect(cells(page, 'Loyer').nth(2)).toHaveText(eur('800,00 €'))
})

test('vues « Prévu seul » et « Écarts »', async ({ page }) => {
  await openBudget(page)
  const tabs = page.getByRole('tablist', { name: 'Affichage' })
  await tabs.getByRole('tab', { name: 'Prévu seul' }).click()
  await expect(grid(page).locator('thead th')).toHaveText(['Ligne', 'Poste', 'Prévu'])
  await tabs.getByRole('tab', { name: 'Écarts' }).click()
  await expect(grid(page).locator('thead th')).toHaveText(['Ligne', 'Poste', 'Prévu', 'Réel', 'Écart'])
  // Seules les lignes dont le réel diffère du prévu, avec leur numéro d'origine.
  await expect(row(page, 'Loyer')).toHaveCount(0)
  await expect(cells(page, 'Shopping').nth(0)).toHaveText('16')
  await expect(row(page, 'Énergie')).toBeVisible()
})

for (const colorScheme of ['light', 'dark'] as const) {
  test(`captures du budget, ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme })
    await openBudget(page)
    await cells(page, 'Shopping').nth(3).click()
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({ path: `tests/captures/budget/1440-${colorScheme}.png`, fullPage: true })
    await cells(page, 'Alimentation').nth(2).click()
    await page.keyboard.type('260')
    await page.screenshot({ path: `tests/captures/budget/1440-${colorScheme}-edition.png` })
    await page.keyboard.press('Escape')
    await grid(page).getByRole('button', { name: 'Ajouter une ligne' }).nth(2).click()
    await page.getByRole('dialog').getByLabel('Nom').fill('Cadeaux')
    await page.screenshot({ path: `tests/captures/budget/1440-${colorScheme}-ajout.png` })
    await page.keyboard.press('Escape')
    await page.setViewportSize({ width: 390, height: 844 })
    await page.screenshot({ path: `tests/captures/budget/390-${colorScheme}.png`, fullPage: true })
  })
}
