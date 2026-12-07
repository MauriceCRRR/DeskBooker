import { expect, test } from '@playwright/test'
import { novUporabnik, prijavi, registriraj } from './pomocniki.js'

test('zaposleni uredi profil in sprememba ostane po osvežitvi', async ({ page }) => {
  const uporabnik = novUporabnik('Bor')
  await registriraj(page, uporabnik)
  await prijavi(page, uporabnik)

  await page.goto('/profile')
  await expect(page.getByText('Ni naveden')).toBeVisible()

  // Prazno ime se zavrne, pravilni podatki se shranijo.
  await page.getByLabel('Ime', { exact: true }).fill('')
  await page.getByRole('button', { name: 'Shrani spremembe' }).click()
  await expect(page.getByRole('alert')).toBeVisible()

  await page.getByLabel('Ime', { exact: true }).fill('Borut')
  await page.getByLabel('Oddelek (neobvezno)').fill('Kakovost')
  await page.getByRole('button', { name: 'Shrani spremembe' }).click()
  await expect(page.getByText('Profil je uspešno posodobljen.')).toBeVisible()

  await page.reload()
  await expect(page.getByLabel('Oddelek (neobvezno)')).toHaveValue('Kakovost')
  await expect(page.getByText('Kakovost', { exact: true })).toBeVisible()
  await expect(page.getByText('Borut', { exact: true })).toBeVisible()
})
