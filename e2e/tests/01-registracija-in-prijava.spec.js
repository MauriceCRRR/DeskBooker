import { expect, test } from '@playwright/test'
import { GESLO, novUporabnik, prijavi, registriraj } from './pomocniki.js'

test('nov zaposleni se registrira, prijavi, vidi profil in se odjavi', async ({ page }) => {
  const uporabnik = novUporabnik('Ana')

  // Neujemajoči gesli obrazec zavrne že v brskalniku.
  await page.goto('/register')
  await page.getByLabel('Službeni e-poštni naslov').fill(uporabnik.email)
  await page.getByLabel('Geslo', { exact: true }).fill(GESLO)
  await page.getByLabel('Ponovi geslo').fill(GESLO + 'x')
  await page.getByRole('button', { name: 'Ustvari račun' }).click()
  await expect(page.getByText('Gesli se ne ujemata.')).toBeVisible()

  await registriraj(page, uporabnik)
  await expect(page.getByText(uporabnik.email)).toBeVisible()
  await page.getByRole('link', { name: 'Na prijavo' }).click()

  // Napačno geslo ne prijavi uporabnika.
  await page.getByLabel('E-poštni naslov').fill(uporabnik.email)
  await page.getByLabel('Geslo').fill('napacno-geslo-123')
  await page.getByRole('button', { name: 'Prijava', exact: true }).click()
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(page).toHaveURL(/\/login$/)

  await prijavi(page, uporabnik)
  await page.getByRole('link', { name: 'Moj profil' }).click()
  await expect(page.getByRole('heading', { name: 'Moj profil' })).toBeVisible()
  await expect(page.getByText(uporabnik.email)).toBeVisible()
  await expect(page.getByText('employee', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: `Odjava (${uporabnik.ime})` }).click()
  await expect(page.getByRole('link', { name: 'Prijava', exact: true })).toBeVisible()
  await page.goto('/profile')
  await expect(page).toHaveURL(/\/login$/)
})
