import { expect, test } from '@playwright/test'
import { dodajVir, nastaviSkrbnika, novUporabnik, prijavi, registriraj } from './pomocniki.js'

test('skrbnik doda mizo, jo vidi med viri in jo deaktivira', async ({ page }) => {
  const skrbnik = novUporabnik('Eva')
  await registriraj(page, skrbnik)
  nastaviSkrbnika(skrbnik.email)
  await prijavi(page, skrbnik)

  const naziv = `E2E miza ${Date.now()}`
  await dodajVir(page, { naziv, nadstropje: 2, oprema: 'Monitor, USB-C' })

  await page.getByRole('link', { name: 'Na seznam virov' }).click()
  const vrstica = page.getByRole('row').filter({ hasText: naziv })
  await expect(vrstica).toContainText('DESK')
  await expect(vrstica).toContainText('Aktiven')

  await page.goto('/desks')
  await expect(page.getByRole('heading', { name: naziv })).toBeVisible()

  await page.goto('/admin/resources')
  await vrstica.getByRole('button', { name: `Deaktiviraj ${naziv}` }).click()
  await expect(vrstica).toContainText('Neaktiven')

  await page.goto('/desks')
  await expect(page.getByRole('heading', { name: 'Delovna mesta' })).toBeVisible()
  await expect(page.getByRole('heading', { name: naziv })).toHaveCount(0)
})
