import { expect, test } from '@playwright/test'
import { seed, TEST_USER } from './seed'

const HOME = 'http://127.0.0.1:3123/'
const LOGIN = 'http://127.0.0.1:3123/login'

test.beforeAll(() => seed())

test('une page protégée renvoie vers la connexion, puis y revient après connexion', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveURL(LOGIN)
  await expect(page.getByRole('heading', { name: 'Connexion' })).toBeVisible()

  await page.getByLabel('Adresse e-mail').fill(TEST_USER.email)
  await page.getByLabel('Mot de passe').fill(TEST_USER.password)
  await page.getByRole('button', { name: 'Se connecter' }).click()

  await expect(page).toHaveURL(HOME)
  await expect(page.getByText(`Connecté en tant que ${TEST_USER.email}`)).toBeVisible()

  // La session est conservée au rechargement.
  await page.reload()
  await expect(page.getByText(`Connecté en tant que ${TEST_USER.email}`)).toBeVisible()

  // Connecté, la page de connexion renvoie à l'accueil.
  await page.goto('/login')
  await expect(page).toHaveURL(HOME)

  await page.getByRole('button', { name: 'Se déconnecter' }).click()
  await expect(page).toHaveURL(LOGIN)
  await page.goto('/')
  await expect(page).toHaveURL(LOGIN)
})

test('le paramètre de retour est respecté, mais jamais vers un autre site', async ({ page }) => {
  await page.goto('/login?redirect=//exemple.com')
  await page.getByLabel('Adresse e-mail').fill(TEST_USER.email)
  await page.getByLabel('Mot de passe').fill(TEST_USER.password)
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page).toHaveURL(HOME)
})

test('identifiants incorrects : message d’erreur, mot de passe vidé', async ({ page }) => {
  await page.goto('/login')
  await page.getByLabel('Adresse e-mail').fill(TEST_USER.email)
  await page.getByLabel('Mot de passe').fill('mauvais-mot-de-passe')
  await page.getByRole('button', { name: 'Se connecter' }).click()

  await expect(page.getByRole('alert')).toHaveText('Adresse e-mail ou mot de passe incorrect.')
  await expect(page.getByLabel('Mot de passe')).toHaveValue('')
  await expect(page).toHaveURL(LOGIN)
})

test('champs vides : erreurs reliées aux champs', async ({ page }) => {
  await page.goto('/login')
  await page.getByRole('button', { name: 'Se connecter' }).click()

  const email = page.getByLabel('Adresse e-mail')
  await expect(email).toHaveAttribute('aria-invalid', 'true')
  await expect(email).toHaveAccessibleDescription('Saisissez votre adresse e-mail.')
  await expect(page.getByLabel('Mot de passe')).toHaveAccessibleDescription('Saisissez votre mot de passe.')
})

for (const colorScheme of ['light', 'dark'] as const) {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    test(`capture de la connexion, ${colorScheme}, ${viewport.width} px`, async ({ page }) => {
      await page.emulateMedia({ colorScheme })
      await page.setViewportSize(viewport)
      await page.goto('/login')
      await page.getByRole('button', { name: 'Se connecter' }).click()
      await page.evaluate(() => document.fonts.ready)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(overflow).toBeLessThanOrEqual(0)
      await page.screenshot({ path: `tests/captures/login/${viewport.width}-${colorScheme}.png` })
    })
  }
}

test('la page générée est un document HTML unique (régression : index.html écrit deux fois)', async ({ page }) => {
  await page.goto('/login')
  await expect(page.locator('#__nuxt')).toHaveCount(1)
  const strayText = await page.evaluate(() => [...document.body.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim() !== ''))
  expect(strayText).toBe(false)
})
