import assert from 'node:assert/strict'
import test from 'node:test'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { ApiError } from './api.js'
import { createServer, officeDateTime } from './server.js'

const resourceId = '11111111-1111-4111-8111-111111111111'

// Pravi MCP odjemalec in strežnik, povezana v pomnilniku; API je lažen.
async function connect(api) {
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
  const client = new Client({ name: 'test', version: '1.0.0' })
  await Promise.all([createServer(api).connect(serverTransport), client.connect(clientTransport)])
  return client
}

const text = result => result.content[0].text

test('office time gets the Ljubljana offset for winter and summer', () => {
  assert.equal(officeDateTime('2026-12-10', '08:00'), '2026-12-10T08:00:00+01:00')
  assert.equal(officeDateTime('2026-07-01', '16:30'), '2026-07-01T16:30:00+02:00')
})

test('lists five described tools, read-only and write ones, and two resources', async () => {
  const client = await connect({})
  const { tools } = await client.listTools()
  assert.deepEqual(tools.map(tool => tool.name).sort(),
    ['isci_proste_vire', 'moje_rezervacije', 'preklici_rezervacijo', 'rezerviraj_mizo_s_parkiriscem', 'rezerviraj_vir'])
  for (const tool of tools) assert.ok(tool.description.length > 20, tool.name)
  const byName = Object.fromEntries(tools.map(tool => [tool.name, tool]))
  assert.equal(byName.isci_proste_vire.annotations.readOnlyHint, true)
  assert.equal(byName.preklici_rezervacijo.annotations.destructiveHint, true)
  assert.deepEqual(byName.rezerviraj_vir.inputSchema.required.sort(), ['date', 'end', 'resource_id', 'start'])
  assert.deepEqual(byName.rezerviraj_mizo_s_parkiriscem.inputSchema.required.sort(), ['date', 'desk_id', 'end', 'start'])
  const { resources } = await client.listResources()
  assert.deepEqual(resources.map(resource => resource.uri).sort(), ['deskbooker://rezervacije/moje', 'deskbooker://viri'])
})

test('read tools pass validated arguments to the API', async () => {
  const calls = []
  const client = await connect({
    searchResources: async filters => { calls.push(filters); return { resources: [{ id: resourceId, name: 'Miza A1' }] } },
    myReservations: async () => ({ reservations: [] }),
  })
  const found = await client.callTool({ name: 'isci_proste_vire', arguments: { date: '2026-12-10', start: '08:00', end: '16:00', type: 'DESK' } })
  assert.match(text(found), /Miza A1/)
  assert.deepEqual(calls[0], { date: '2026-12-10', start: '08:00', end: '16:00', type: 'DESK' })
  await client.callTool({ name: 'isci_proste_vire', arguments: { date: '2026-12-10', start: '08:00', end: '16:00' } })
  assert.equal('type' in calls[1], false)
  assert.match(text(await client.callTool({ name: 'moje_rezervacije', arguments: {} })), /"reservations": \[\]/)
})

test('write tools book with office time and cancel by ID', async () => {
  const calls = []
  const client = await connect({
    createReservation: async body => { calls.push(body); return { reservation: { id: resourceId, status: 'CONFIRMED' }, check_in_pin: '0042' } },
    createDeskWithParking: async body => { calls.push(body); return { reservation: { status: 'CONFIRMED' }, parking: { status: 'FULL' } } },
    cancelReservation: async id => { calls.push(id); return { reservation: { id, status: 'CANCELLED' } } },
  })
  const booked = await client.callTool({ name: 'rezerviraj_vir', arguments: { resource_id: resourceId, date: '2026-12-10', start: '08:00', end: '16:00' } })
  assert.match(text(booked), /CONFIRMED/)
  assert.deepEqual(calls[0], { resource_id: resourceId, starts_at: '2026-12-10T08:00:00+01:00', ends_at: '2026-12-10T16:00:00+01:00' })
  const cancelled = await client.callTool({ name: 'preklici_rezervacijo', arguments: { reservation_id: resourceId } })
  assert.match(text(cancelled), /CANCELLED/)
  assert.equal(calls[1], resourceId)
  const both = await client.callTool({ name: 'rezerviraj_mizo_s_parkiriscem', arguments: { desk_id: resourceId, date: '2026-07-01', start: '08:00', end: '16:00' } })
  assert.match(text(both), /"status": "FULL"/)
  assert.deepEqual(calls[2], { resource_id: resourceId, starts_at: '2026-07-01T08:00:00+02:00', ends_at: '2026-07-01T16:00:00+02:00' })
})

test('invalid input is rejected before the API is called', async () => {
  const api = new Proxy({}, { get: () => () => assert.fail('API must not be called') })
  const client = await connect(api)
  for (const [name, args] of [
    ['isci_proste_vire', { date: 'jutri', start: '08:00', end: '16:00' }],
    ['isci_proste_vire', { date: '2026-12-10', start: '8h', end: '16:00' }],
    ['isci_proste_vire', { date: '2026-12-10', start: '08:00', end: '16:00', type: 'ROCKET' }],
    ['rezerviraj_mizo_s_parkiriscem', { desk_id: resourceId, date: '2026-12-10', start: '16:00' }],
    ['rezerviraj_vir', { resource_id: 'not-a-uuid', date: '2026-12-10', start: '08:00', end: '16:00' }],
    ['preklici_rezervacijo', {}],
  ]) {
    const outcome = await client.callTool({ name, arguments: args }).catch(error => ({ isError: true, content: [{ text: error.message }] }))
    assert.equal(outcome.isError, true, name + ' ' + JSON.stringify(args))
  }
})

test('API errors come back as tool errors with status and code', async () => {
  const client = await connect({ cancelReservation: async () => { throw new ApiError(409, 'cancel_not_allowed', 'Rezervacije v tem stanju ni mogoče preklicati') } })
  const outcome = await client.callTool({ name: 'preklici_rezervacijo', arguments: { reservation_id: resourceId } })
  assert.equal(outcome.isError, true)
  assert.match(text(outcome), /409 cancel_not_allowed/)
})

test('resources return JSON from the API', async () => {
  const client = await connect({
    myReservations: async () => ({ reservations: [{ id: resourceId, status: 'CONFIRMED' }] }),
    searchResources: async filters => { assert.deepEqual(filters, {}); return { resources: [{ name: 'Miza B12' }] } },
  })
  const mine = await client.readResource({ uri: 'deskbooker://rezervacije/moje' })
  assert.equal(mine.contents[0].mimeType, 'application/json')
  assert.equal(JSON.parse(mine.contents[0].text).reservations[0].status, 'CONFIRMED')
  const resources = await client.readResource({ uri: 'deskbooker://viri' })
  assert.equal(JSON.parse(resources.contents[0].text).resources[0].name, 'Miza B12')
})
