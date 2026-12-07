import assert from 'node:assert/strict'
import test from 'node:test'
import { ApiError, configFromEnv, createApi } from './api.js'

const settings = { apiUrl: 'http://api.test/api', email: 'mcp-agent@example.com', password: 'secret' }

// Lažni fetch: beleži zahteve in vrača pripravljene odgovore po vrsti.
function fakeFetch(...responses) {
  const calls = []
  const fetchImpl = async (url, request) => {
    calls.push({ url, ...request })
    const next = responses.shift()
    return new Response(JSON.stringify(next.body ?? {}), { status: next.status ?? 200 })
  }
  return { calls, fetchImpl }
}

test('config requires all three environment variables and trims the URL', () => {
  assert.throws(() => configFromEnv({ DESKBOOKER_API_URL: 'http://x' }), /DESKBOOKER_MCP_EMAIL, DESKBOOKER_MCP_PASSWORD/)
  const config = configFromEnv({ DESKBOOKER_API_URL: 'http://x/api/', DESKBOOKER_MCP_EMAIL: 'a@b.c', DESKBOOKER_MCP_PASSWORD: 'p' })
  assert.equal(config.apiUrl, 'http://x/api')
})

test('logs in once with the dedicated account and reuses the token', async () => {
  const { calls, fetchImpl } = fakeFetch({ body: { access_token: 'T1' } }, { body: { reservations: [] } }, { body: { resources: [] } })
  const api = createApi({ ...settings, fetchImpl })
  assert.deepEqual(await api.myReservations(), { reservations: [] })
  await api.searchResources({ type: 'PARKING_SPOT', date: '2026-12-10' })
  assert.equal(calls.length, 3)
  assert.equal(calls[0].url, 'http://api.test/api/auth/login')
  assert.deepEqual(JSON.parse(calls[0].body), { email: 'mcp-agent@example.com', password: 'secret' })
  assert.equal(calls[1].headers.Authorization, 'Bearer T1')
  assert.equal(calls[2].url, 'http://api.test/api/resources?type=PARKING_SPOT&date=2026-12-10')
})

test('logs in again when the token expires and repeats the request once', async () => {
  const { calls, fetchImpl } = fakeFetch({ body: { access_token: 'old' } }, { status: 401 }, { body: { access_token: 'new' } }, { body: { reservation: { status: 'CANCELLED' } } })
  const api = createApi({ ...settings, fetchImpl })
  const result = await api.cancelReservation('abc')
  assert.equal(result.reservation.status, 'CANCELLED')
  assert.equal(calls[3].url, 'http://api.test/api/reservations/abc/cancel')
  assert.equal(calls[3].method, 'POST')
  assert.equal(calls[3].headers.Authorization, 'Bearer new')
})

test('sends reservation JSON and turns API errors into ApiError', async () => {
  const { calls, fetchImpl } = fakeFetch({ body: { access_token: 'T' } }, { status: 409, body: { error: { code: 'reservation_conflict', message: 'The selected time is already booked' } } })
  const api = createApi({ ...settings, fetchImpl })
  const reservation = { resource_id: 'r', starts_at: 'a', ends_at: 'b' }
  await assert.rejects(api.createReservation(reservation), error =>
    error instanceof ApiError && error.status === 409 && error.code === 'reservation_conflict')
  assert.equal(calls[1].headers['Content-Type'], 'application/json')
  assert.deepEqual(JSON.parse(calls[1].body), reservation)
})

test('desk with parking posts to the US-13 route', async () => {
  const { calls, fetchImpl } = fakeFetch({ body: { access_token: 'T' } }, { status: 201, body: { parking: { status: 'FULL' } } })
  const result = await createApi({ ...settings, fetchImpl }).createDeskWithParking({ resource_id: 'd', starts_at: 'a', ends_at: 'b' })
  assert.equal(result.parking.status, 'FULL')
  assert.equal(calls[1].url, 'http://api.test/api/reservations/with-parking')
  assert.equal(calls[1].method, 'POST')
})

test('wrong credentials fail with the API status', async () => {
  const { fetchImpl } = fakeFetch({ status: 401, body: { error: { code: 'invalid_credentials', message: 'Neveljavno uporabniško ime ali geslo' } } })
  await assert.rejects(createApi({ ...settings, fetchImpl }).myReservations(), error => error.status === 401)
})
