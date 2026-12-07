// MCP strežnik DeskBooker: orodja in vira nad REST API-jem.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Datum mora biti YYYY-MM-DD').describe('Datum v pisarni, YYYY-MM-DD')
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Ura mora biti HH:MM')
const resourceType = z.enum(['DESK', 'MEETING_ROOM', 'PARKING_SPOT'])

// Čas v pisarni (Europe/Ljubljana) pretvori v RFC 3339 z odmikom, npr.
// officeDateTime('2026-12-10', '08:00') -> '2026-12-10T08:00:00+01:00'.
export function officeDateTime(day, clock) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Ljubljana', timeZoneName: 'longOffset' })
    .formatToParts(new Date(`${day}T${clock}:00Z`))
  const offset = parts.find(part => part.type === 'timeZoneName').value.replace('GMT', '') || '+00:00'
  return `${day}T${clock}:00${offset}`
}

const json = data => JSON.stringify(data, null, 2)

// Orodje vrne podatke kot JSON besedilo; napako API-ja kot razumljivo sporočilo.
async function result(call) {
  try {
    return { content: [{ type: 'text', text: json(await call()) }] }
  } catch (error) {
    const text = error.status ? `Napaka API (${error.status} ${error.code}): ${error.message}` : 'Napaka: ' + error.message
    return { content: [{ type: 'text', text }], isError: true }
  }
}

export function createServer(api) {
  const server = new McpServer({ name: 'deskbooker', version: '0.1.0' })

  server.registerTool('isci_proste_vire', {
    title: 'Išči proste vire',
    description: 'Vrne aktivne mize, sejne sobe ali parkirišča, ki so prosti v izbranem terminu. Čas je v pasu Europe/Ljubljana.',
    inputSchema: {
      date, start: time.describe('Začetek, HH:MM'), end: time.describe('Konec, HH:MM'),
      type: resourceType.optional().describe('Vrsta vira; brez tega išče po vseh'),
    },
    annotations: { readOnlyHint: true },
  }, ({ type, ...window }) => result(() => api.searchResources(type ? { ...window, type } : window)))

  server.registerTool('moje_rezervacije', {
    title: 'Moje rezervacije',
    description: 'Vrne vse rezervacije računa, s katerim je prijavljen MCP strežnik, skupaj z virom in statusom.',
    annotations: { readOnlyHint: true },
  }, () => result(() => api.myReservations()))

  server.registerTool('rezerviraj_vir', {
    title: 'Rezerviraj vir',
    description: 'Ustvari potrjeno rezervacijo vira za račun MCP strežnika. Vrne rezervacijo in PIN za check-in, ki se pokaže samo enkrat. Čas je v pasu Europe/Ljubljana.',
    inputSchema: {
      resource_id: z.string().uuid().describe('ID vira iz orodja isci_proste_vire'),
      date, start: time.describe('Začetek, HH:MM'), end: time.describe('Konec, HH:MM'),
    },
    annotations: { readOnlyHint: false, destructiveHint: false },
  }, ({ resource_id, date: day, start, end }) => result(() => api.createReservation({
    resource_id, starts_at: officeDateTime(day, start), ends_at: officeDateTime(day, end),
  })))

  server.registerTool('rezerviraj_mizo_s_parkiriscem', {
    title: 'Rezerviraj mizo s parkiriščem',
    description: 'Rezervira mizo za račun MCP strežnika in nato prvo prosto parkirno mesto za isti termin (US-13). Miza ostane rezervirana, tudi če parkirišča ni: parking.status je BOOKED, FULL ali FAILED. Vrne oba PIN-a. Čas je v pasu Europe/Ljubljana.',
    inputSchema: {
      desk_id: z.string().uuid().describe('ID mize iz orodja isci_proste_vire (vrsta DESK)'),
      date, start: time.describe('Začetek, HH:MM'), end: time.describe('Konec, HH:MM'),
    },
    annotations: { readOnlyHint: false, destructiveHint: false },
  }, ({ desk_id, date: day, start, end }) => result(() => api.createDeskWithParking({
    resource_id: desk_id, starts_at: officeDateTime(day, start), ends_at: officeDateTime(day, end),
  })))

  server.registerTool('preklici_rezervacijo', {
    title: 'Prekliči rezervacijo',
    description: 'Prekliče lastno rezervacijo s statusom PENDING ali CONFIRMED, ki se še ni končala. Termin se takoj sprosti.',
    inputSchema: { reservation_id: z.string().uuid().describe('ID rezervacije iz orodja moje_rezervacije') },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false },
  }, ({ reservation_id }) => result(() => api.cancelReservation(reservation_id)))

  const jsonResource = (uri, data) => ({ contents: [{ uri, mimeType: 'application/json', text: json(data) }] })

  server.registerResource('moje-rezervacije', 'deskbooker://rezervacije/moje', {
    title: 'Moje rezervacije',
    description: 'Trenutni seznam rezervacij računa MCP strežnika (model Reservation z virom).',
    mimeType: 'application/json',
  }, async uri => jsonResource(uri.href, await api.myReservations()))

  server.registerResource('viri', 'deskbooker://viri', {
    title: 'Aktivni viri',
    description: 'Vsi aktivni viri pisarne z opremo (model Resource), ne glede na zasedenost.',
    mimeType: 'application/json',
  }, async uri => jsonResource(uri.href, await api.searchResources({})))

  return server
}
