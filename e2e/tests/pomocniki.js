import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { expect } from '@playwright/test'

const domena = process.env.E2E_EMAIL_DOMAIN || 'example.com'
const korenRepozitorija = path.resolve(import.meta.dirname, '../..')

// Testno geslo za začasne račune v testni bazi; ni prava skrivnost.
export const GESLO = 'E2E-testno-geslo-123'

// Vsak test dobi svoj račun, da so testi neodvisni drug od drugega.
export function novUporabnik(ime) {
  const oznaka = `${Date.now()}-${Math.floor(Math.random() * 10000)}`
  return { ime, priimek: 'Tester', email: `e2e-${oznaka}@${domena}` }
}

export async function registriraj(page, uporabnik) {
  await page.goto('/register')
  await page.getByLabel('Ime', { exact: true }).fill(uporabnik.ime)
  await page.getByLabel('Priimek').fill(uporabnik.priimek)
  await page.getByLabel('Službeni e-poštni naslov').fill(uporabnik.email)
  await page.getByLabel('Geslo', { exact: true }).fill(GESLO)
  await page.getByLabel('Ponovi geslo').fill(GESLO)
  await page.getByRole('button', { name: 'Ustvari račun' }).click()
  await expect(page.getByRole('heading', { name: 'Registracija je uspela!' })).toBeVisible()
}

export async function prijavi(page, uporabnik) {
  await page.goto('/login')
  await page.getByLabel('E-poštni naslov').fill(uporabnik.email)
  await page.getByLabel('Geslo').fill(GESLO)
  await page.getByRole('button', { name: 'Prijava', exact: true }).click()
  await expect(page.getByRole('button', { name: `Odjava (${uporabnik.ime})` })).toBeVisible()
}

// Aplikacija nima privzetega skrbnika, zato vlogo nastavimo v testni bazi,
// enako kot opisuje README. E-naslov gre v SQL kot psql spremenljivka.
export function nastaviSkrbnika(email) {
  execFileSync('docker', ['compose', 'exec', '-T', 'postgres',
    'psql', '-X', '-q', '-v', 'ON_ERROR_STOP=1', '-v', `email=${email}`,
    '-U', 'deskbooker', '-d', 'deskbooker'], {
    cwd: korenRepozitorija,
    input: "UPDATE public.users SET role = 'admin' WHERE lower(email) = lower(:'email');",
  })
}

export async function dodajVir(page, vir) {
  await page.goto('/admin/resources/new')
  await page.getByLabel('Naziv vira').fill(vir.naziv)
  await page.getByLabel('Vrsta vira').selectOption(vir.vrsta || 'DESK')
  await page.getByLabel('Nadstropje (neobvezno)').fill(String(vir.nadstropje))
  await page.getByLabel('Kapaciteta').fill('1')
  await page.getByLabel('Oprema (ločena z vejicami)').fill(vir.oprema)
  await page.getByRole('button', { name: 'Dodaj vir' }).click()
  await expect(page.getByRole('status')).toContainText(`Ustvarjen vir: ${vir.naziv}`)
}

// Jutrišnji datum v pisarniškem časovnem pasu, v obliki LLLL-MM-DD.
export function jutri() {
  const jutri = new Date(Date.now() + 24 * 60 * 60 * 1000)
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Ljubljana' }).format(jutri)
}
