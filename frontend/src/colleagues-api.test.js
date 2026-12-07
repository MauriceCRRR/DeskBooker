import assert from 'node:assert/strict'
import test from 'node:test'
import { searchColleagues } from './colleagues-api.js'

const options = { token: 'test-token' }
const colleague = { first_name: 'Ana', last_name: 'Novak', locations: [{ resource_name: 'Miza B12', starts_at: '2026-12-09T07:00:00Z', ends_at: '2026-12-09T15:00:00Z' }] }

test('sends trimmed, encoded name and date with JWT', async () => {
  const found = await searchColleagues('  Žiga & Co ', '2026-12-09', { ...options, fetchImpl: async (url, request) => {
    const parsed = new URL(url)
    assert.equal(parsed.pathname, '/api/colleagues')
    assert.equal(parsed.searchParams.get('name'), 'Žiga & Co')
    assert.equal(parsed.searchParams.get('date'), '2026-12-09')
    assert.equal(request.headers.Authorization, 'Bearer test-token')
    return Response.json({ date: '2026-12-09', colleagues: [colleague, { first_name: 'Bojan', last_name: 'Novak', locations: [] }] })
  } })
  assert.equal(found.length, 2)
  assert.deepEqual(found[1].locations, [])
})

test('rejects malformed results and explains a rejected search', async () => {
  for (const body of [{}, { colleagues: [{ first_name: 'Ana' }] }, { colleagues: [{ ...colleague, locations: [{ resource_name: 'Miza', starts_at: 'x', ends_at: 'y' }] }] }]) {
    await assert.rejects(searchColleagues('ana', '2026-12-09', { ...options, fetchImpl: async () => Response.json(body) }), /veljavnih rezultatov/)
  }
  await assert.rejects(searchColleagues('ana', '2026-12-09', { ...options, fetchImpl: async () => new Response('{}', { status: 400 }) }), /Preveri ime in datum/)
})

test('expired session logs out', async () => {
  let loggedOut = false
  await assert.rejects(searchColleagues('ana', '2026-12-09', { ...options, logout: () => { loggedOut = true }, fetchImpl: async () => new Response('{}', { status: 401 }) }), /Seja je potekla/)
  assert.equal(loggedOut, true)
})
