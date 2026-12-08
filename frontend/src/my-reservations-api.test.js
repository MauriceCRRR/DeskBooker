import assert from 'node:assert/strict'
import test from 'node:test'
import { cancelReservation, loadMyReservations } from './my-reservations-api.js'

const id = '11111111-1111-4111-8111-111111111111'
const reservation = { id, status: 'CONFIRMED', starts_at: '2030-01-01T09:00:00Z', ends_at: '2030-01-01T10:00:00Z', resource: { name: 'Miza B12' } }
const options = { token: 'test-token' }

test('loads own reservations with JWT', async () => {
  const list = await loadMyReservations({ ...options, fetchImpl: async (url, request) => {
    assert.ok(url.endsWith('/reservations'))
    assert.equal(request.headers.Authorization, 'Bearer test-token')
    return Response.json({ reservations: [reservation] })
  } })
  assert.equal(list[0].resource.name, 'Miza B12')
  assert.deepEqual(await loadMyReservations({ ...options, fetchImpl: async () => Response.json({ reservations: [] }) }), [])
})

test('rejects a malformed list', async () => {
  for (const body of [{}, { reservations: null }, { reservations: [{ ...reservation, resource: null }] }, { reservations: [{ ...reservation, starts_at: 'x' }] }]) {
    await assert.rejects(loadMyReservations({ ...options, fetchImpl: async () => Response.json(body) }), /veljavnega seznama/)
  }
})

test('cancels with POST and accepts only a server-confirmed cancellation', async () => {
  const result = await cancelReservation(id, { ...options, fetchImpl: async (url, request) => {
    assert.ok(url.endsWith('/reservations/' + id + '/cancel'))
    assert.equal(request.method, 'POST')
    assert.equal(request.headers.Authorization, 'Bearer test-token')
    return Response.json({ reservation: { ...reservation, status: 'CANCELLED' } })
  } })
  assert.equal(result.status, 'CANCELLED')
  await assert.rejects(cancelReservation(id, { ...options, fetchImpl: async () => Response.json({ reservation }) }), /ni potrdil preklica/)
})

test('explains rejected cancellation and logs out on expired session', async () => {
  for (const [status, message] of [[409, /ni vec mogoce preklicati/], [404, /ni na voljo/]]) {
    await assert.rejects(cancelReservation(id, { ...options, fetchImpl: async () => new Response('{}', { status }) }), message)
  }
  let loggedOut = false
  await assert.rejects(cancelReservation(id, { ...options, logout: () => { loggedOut = true }, fetchImpl: async () => new Response('{}', { status: 401 }) }), /Seja je potekla/)
  assert.equal(loggedOut, true)
})
