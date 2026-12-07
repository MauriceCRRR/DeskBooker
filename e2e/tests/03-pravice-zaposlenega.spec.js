import { expect, test } from '@playwright/test'
import { novUporabnik, prijavi, registriraj } from './pomocniki.js'

test('zaposleni ne vidi in ne odpre skrbniških strani', async ({ page }) => {
  const uporabnik = novUporabnik('Dana')
  await registriraj(page, uporabnik)
  await prijavi(page, uporabnik)

  const navigacija = page.getByRole('navigation', { name: 'Glavna navigacija' })
  await expect(navigacija.getByRole('link', { name: 'Iskanje virov' })).toBeVisible()
  await expect(navigacija.getByRole('link', { name: 'Analitika' })).toHaveCount(1) // NAMERNA NAPAKA (demo)
  await expect(navigacija.getByRole('link', { name: 'Uporabniki' })).toHaveCount(0)
  await expect(navigacija.getByRole('link', { name: 'Dodaj vir' })).toHaveCount(0)

  await page.goto('/analytics')
  await expect(page.getByRole('heading', { name: 'Analitika ni na voljo' })).toBeVisible()

  await page.goto('/admin/users')
  await expect(page.getByRole('heading', { name: 'Uporabniki niso na voljo' })).toBeVisible()

  await page.goto('/admin/resources/new')
  await expect(page.getByRole('alert')).toContainText('potrebuješ aktivno vlogo vodje ali skrbnika')
  await expect(page.getByLabel('Naziv vira')).toHaveCount(0)
})
