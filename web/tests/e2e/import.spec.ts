import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import * as XLSX from 'xlsx'
import { BUDGET_SHEET } from '../fixtures/budget-excel'
import { loginAs, seed } from './seed'

const NBSP = ' '
const eur = (s: string) => s.replace(/ (€|%)/g, `${NBSP}$1`).replace(/(\d) (\d{3})/g, `$1${NBSP}$2`)

test.beforeEach(() => seed())
test.use({ viewport: { width: 1440, height: 1000 } })

/** Classeur .xlsx construit à partir de la feuille d'exemple (même structure que le fichier de l'utilisateur). */
function workbook(): Buffer {
  const book = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(BUDGET_SHEET), 'Budget mensuel')
  return XLSX.write(book, { type: 'buffer', bookType: 'xlsx' }) as Buffer
}

/** Choisit, dans la liste d'une ligne, l'option « Nouvelle ligne » du groupe nommé. */
async function newLineIn(page: Page, row: number, group: string) {
  const select = page.locator(`#import-line-${row}`)
  const value = await select.locator(`optgroup[label="${group}"] option[value^="new:"]`).getAttribute('value')
  await select.selectOption(value!)
}

async function axe(page: Page) {
  const r = await new AxeBuilder({ page }).include('main').analyze()
  expect(r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([])
}

test('import du fichier : correspondance, écart rangé, prévus et opérations de synthèse', async ({ page }) => {
  await loginAs(page)
  await page.goto('/import')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Importer un fichier Excel')
  await expect(page.locator('.mf-step--current')).toHaveText('1Fichier')
  await expect(page.getByRole('button', { name: 'Continuer' })).toBeDisabled()

  await page.getByLabel('Classeur Excel (.xlsx)').setInputFiles({
    name: 'Budget mensuel.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: workbook(),
  })
  await expect(page.locator('.import__found')).toContainText('Budget mensuel.xlsx : 5 mois (Nov. 2025 – Déc. 2026), 5 sections, 14 lignes.')
  await expect(page.locator('.import__found')).toContainText('Solde compte début du mois (ligne 3), Total des dépenses (ligne 36), Solde disponible (ligne 38)')
  await axe(page)
  await page.getByRole('button', { name: 'Continuer' }).click()

  // Correspondance : groupes et lignes du jeu d'essai reconnus par leur nom.
  await expect(page.locator('.mf-step--current')).toHaveText('2Correspondance')
  await expect(page.getByLabel('Groupe de la section Dépenses fixes')).toHaveValue(/^g:/)
  await expect(page.getByLabel('Groupe de la section Mes revenus')).toHaveValue('s:0')
  await expect(page.getByLabel('Type du groupe Mes revenus')).toHaveValue('income')
  await expect(page.locator('#import-line-15 option:checked')).toHaveText('Loyer')
  await expect(page.locator('#import-line-8 option:checked')).toHaveText('Ligne vide : ne pas importer')
  await expect(page.locator('.mf-summary')).toContainText('1 ligne reconnue')
  await expect(page.locator('.mf-summary')).toContainText('9 nouvelles lignes')
  // « Argent Famille » va dans les dépenses variables.
  await newLineIn(page, 18, 'Dépenses variables')
  // Une ligne remplie qu'on écarte est signalée.
  await page.locator('#import-line-10').selectOption('skip')
  await expect(page.locator('#import-line-10').locator('xpath=..')).toHaveClass(/mf-cell--warn/)
  await expect(page.locator('.mf-summary')).toContainText('1 ligne avec montants écartée')
  await axe(page)
  await page.getByRole('button', { name: 'Continuer' }).click()

  // Vérification : la ligne écartée et le total saisi à la main font deux écarts.
  await expect(page.locator('.mf-step--current')).toHaveText('3Vérification')
  const gaps = page.locator('.import__body table tbody tr')
  await expect(gaps).toHaveCount(2)
  await expect(gaps.nth(0)).toContainText('Ligne 10 « Autres revenus 2 » non importée')
  await expect(gaps.nth(1).locator('td').nth(5)).toHaveText(eur('+75,00 €'))
  await expect(gaps.nth(1)).toContainText('Aucune ligne du fichier : total saisi à la main.')
  await axe(page)

  await page.getByRole('button', { name: 'Retour' }).click()
  await newLineIn(page, 10, 'Mes revenus (nouveau groupe)')
  await page.getByRole('button', { name: 'Continuer' }).click()
  await expect(gaps).toHaveCount(1)
  await page.getByLabel(/Ligne qui reçoit l’écart de TOTAL Dépenses occasionelles/).selectOption({ label: 'Autres dépenses occasionelles 1' })
  await page.getByRole('button', { name: 'Ranger' }).click()
  await expect(page.locator('.import__body')).toContainText('Les 22 totaux du fichier sont retrouvés au centime près.')
  const plan = page.locator('.import__plan')
  await expect(plan).toContainText('À créer : 3 groupes et 10 lignes du budget.')
  await expect(plan).toContainText('Mois en cours et à venir (Déc. 2026 – Déc. 2026) : prévu seulement')

  await page.getByRole('button', { name: 'Importer' }).click()
  await expect(page.getByRole('heading', { name: 'Import terminé' })).toBeVisible()
  await expect(page.locator('.import__body')).toContainText('10 lignes créées')

  // Le budget de février 2026 reprend les montants du fichier.
  await page.goto('/budget?mois=2026-02')
  await expect(page.locator('main')).toContainText('Argent Famille')
  await expect(page.locator('main')).toContainText('Autres dépenses occasionelles 1')
})
