import { expect, test } from '@playwright/test'
import { dodajVir, jutri, nastaviSkrbnika, novUporabnik, prijavi, registriraj } from './pomocniki.js'

test('zaposleni rezervira prosto mizo, dobi PIN in odpre check-in', async ({ browser }) => {
  const datum = jutri()
  const naziv = `E2E rezervacija ${Date.now()}`

  // Skrbnik v svoji seji pripravi mizo.
  const skrbniskaSeja = await browser.newContext()
  const skrbnikStran = await skrbniskaSeja.newPage()
  const skrbnik = novUporabnik('Filip')
  await registriraj(skrbnikStran, skrbnik)
  nastaviSkrbnika(skrbnik.email)
  await prijavi(skrbnikStran, skrbnik)
  await dodajVir(skrbnikStran, { naziv, nadstropje: 1, oprema: 'Monitor' })
  await skrbniskaSeja.close()

  // Zaposleni poišče mizo za jutri in jo rezervira.
  const page = await browser.newPage()
  const zaposleni = novUporabnik('Gaja')
  await registriraj(page, zaposleni)
  await prijavi(page, zaposleni)

  async function poisciJutri() {
    await page.goto('/desks')
    await page.getByLabel('Datum').fill(datum)
    await page.getByLabel('Začetni čas').fill('09:00')
    await page.getByLabel('Končni čas').fill('10:00')
    await page.getByLabel('Oprema (ločena z vejicami)').fill('Monitor')
    await page.getByRole('button', { name: 'Poišči vire' }).click()
    await expect(page.getByText(`Uporabljeni termin: ${datum}, 09:00–10:00`)).toBeVisible()
  }

  await poisciJutri()
  const kartica = page.getByRole('article').filter({ hasText: naziv })
  await kartica.getByRole('button', { name: 'Rezerviraj' }).click()

  await expect(page.getByRole('heading', { name: 'Potrdi rezervacijo' })).toBeVisible()
  await expect(page.getByText(naziv)).toBeVisible()
  await expect(page.getByText(datum)).toBeVisible()
  await page.getByRole('button', { name: 'Potrdi rezervacijo' }).click()

  await expect(page.getByRole('heading', { name: 'Uspešno si rezerviral vir!' })).toBeVisible()
  await expect(page.getByLabel('Štirimestna PIN koda')).toHaveText(/^\d{4}$/)
  await expect(page.getByText('Potrjeno (CONFIRMED)')).toBeVisible()

  await page.getByRole('link', { name: 'Odpri check-in' }).click()
  await expect(page.getByRole('heading', { name: 'Check-in', exact: true })).toBeVisible()
  await expect(page.getByText('Check-in bo na voljo čez')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Potrdi prihod s PIN-om' })).toBeDisabled()

  // Isti termin ni več prost, zato mize ni več med razpoložljivimi viri.
  await poisciJutri()
  await expect(page.getByRole('article').filter({ hasText: naziv })).toHaveCount(0)
})
