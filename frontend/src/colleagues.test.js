import assert from 'node:assert/strict'
import test from 'node:test'
import { locationText, officeDate, validateSearch } from './colleagues.js'

const now = new Date('2026-12-09T09:00:00Z')

test('office date follows Ljubljana, also just after local midnight', () => {
  assert.equal(officeDate(now), '2026-12-09')
  assert.equal(officeDate(new Date('2026-12-09T23:30:00Z')), '2026-12-10')
  assert.equal(officeDate(now, 30), '2027-01-08')
})

test('search needs 2 to 50 characters and a date from today to 30 days ahead', () => {
  assert.equal(validateSearch('no', '2026-12-09', now), '')
  assert.equal(validateSearch('  Žiga Novak ', '2027-01-08', now), '')
  assert.match(validateSearch(' n ', '2026-12-09', now), /vsaj 2 znaka/)
  assert.match(validateSearch('a'.repeat(51), '2026-12-09', now), /predolgo/)
  for (const date of ['', '9.12.2026', '2026-12-08', '2027-01-09']) {
    assert.match(validateSearch('novak', date, now), /med danes in 30 dni/, date)
  }
})

test('location text shows resource, floor and office time', () => {
  const location = { resource_name: 'Miza B12', floor: 2, starts_at: '2026-12-09T07:00:00Z', ends_at: '2026-12-09T15:00:00Z' }
  assert.equal(locationText(location), 'Miza B12, 2. nadstropje, 08:00–16:00')
  assert.equal(locationText({ ...location, floor: undefined }), 'Miza B12, 08:00–16:00')
  assert.equal(locationText({ ...location, floor: 0 }), 'Miza B12, 0. nadstropje, 08:00–16:00')
})
