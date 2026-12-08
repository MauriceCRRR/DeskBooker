import assert from 'node:assert/strict'
import test from 'node:test'
import { canCancel, isActive, splitReservations, statusLabel } from './my-reservations.js'

const now = new Date('2030-01-10T10:00:00Z')
const reservation = (id, status, starts_at, ends_at) => ({ id, status, starts_at, ends_at })
const future = (id, status, day = 11) => reservation(id, status, `2030-01-${day}T08:00:00Z`, `2030-01-${day}T16:00:00Z`)

test('active reservations are pending, confirmed or checked in and not finished', () => {
  for (const status of ['PENDING', 'CONFIRMED', 'CHECKED_IN']) assert.equal(isActive(future('a', status), now), true, status)
  for (const status of ['CANCELLED', 'EXPIRED', 'COMPLETED']) assert.equal(isActive(future('a', status), now), false, status)
  const running = reservation('r', 'CHECKED_IN', '2030-01-10T08:00:00Z', '2030-01-10T16:00:00Z')
  const finished = reservation('f', 'CHECKED_IN', '2030-01-09T08:00:00Z', '2030-01-09T16:00:00Z')
  assert.equal(isActive(running, now), true)
  assert.equal(isActive(finished, now), false)
})

test('only pending and confirmed active reservations can be cancelled', () => {
  assert.equal(canCancel(future('a', 'PENDING'), now), true)
  assert.equal(canCancel(future('a', 'CONFIRMED'), now), true)
  for (const status of ['CHECKED_IN', 'COMPLETED', 'CANCELLED', 'EXPIRED']) assert.equal(canCancel(future('a', status), now), false, status)
  assert.equal(canCancel(reservation('old', 'CONFIRMED', '2030-01-09T08:00:00Z', '2030-01-09T16:00:00Z'), now), false)
})

test('splits into active (nearest first) and history (newest first) without changing the input', () => {
  const list = [
    future('later', 'CONFIRMED', 13), future('cancelled', 'CANCELLED', 12), future('sooner', 'CONFIRMED', 11),
    reservation('old', 'EXPIRED', '2030-01-05T08:00:00Z', '2030-01-05T16:00:00Z'),
  ]
  const { active, history } = splitReservations(list, now)
  assert.deepEqual(active.map(item => item.id), ['sooner', 'later'])
  assert.deepEqual(history.map(item => item.id), ['cancelled', 'old'])
  assert.equal(list[0].id, 'later')
  assert.deepEqual(splitReservations([], now), { active: [], history: [] })
})

test('status labels are Slovenian and unknown statuses stay visible', () => {
  assert.equal(statusLabel('CANCELLED'), 'Preklicana')
  assert.equal(statusLabel('EXPIRED'), 'Potekla')
  assert.equal(statusLabel('SOMETHING_NEW'), 'SOMETHING_NEW')
})
