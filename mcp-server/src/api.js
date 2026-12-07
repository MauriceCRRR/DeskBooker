// Odjemalec DeskBooker REST API-ja za MCP strežnik.
// Prijavi se z namenskim računom iz okolja in žeton hrani samo v pomnilniku.

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message || 'Zahteva ni uspela')
    this.status = status
    this.code = code || 'unknown'
  }
}

const required = ['DESKBOOKER_API_URL', 'DESKBOOKER_MCP_EMAIL', 'DESKBOOKER_MCP_PASSWORD']

export function configFromEnv(env = process.env) {
  const missing = required.filter(name => !env[name])
  if (missing.length > 0) {
    throw new Error('Manjkajo spremenljivke okolja: ' + missing.join(', ') + ' (glej mcp-server/README.md)')
  }
  return {
    apiUrl: env.DESKBOOKER_API_URL.replace(/\/$/, ''),
    email: env.DESKBOOKER_MCP_EMAIL,
    password: env.DESKBOOKER_MCP_PASSWORD,
  }
}

export function createApi({ apiUrl, email, password, fetchImpl = fetch }) {
  let token = null

  async function readBody(response) {
    const data = await response.json().catch(() => null)
    if (!response.ok) throw new ApiError(response.status, data?.error?.code, data?.error?.message)
    return data
  }

  async function login() {
    const response = await fetchImpl(apiUrl + '/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    })
    token = (await readBody(response)).access_token
  }

  function send(method, path, body) {
    const headers = { Authorization: 'Bearer ' + token }
    if (body) headers['Content-Type'] = 'application/json'
    return fetchImpl(apiUrl + path, { method, headers, body: body && JSON.stringify(body) })
  }

  // Žeton velja 15 minut; ob 401 se prijavimo znova in zahtevo enkrat ponovimo.
  async function request(method, path, body) {
    if (!token) await login()
    let response = await send(method, path, body)
    if (response.status === 401) {
      await login()
      response = await send(method, path, body)
    }
    return readBody(response)
  }

  return {
    searchResources: filters => request('GET', '/resources?' + new URLSearchParams(filters)),
    myReservations: () => request('GET', '/reservations'),
    findColleagues: (name, date) => request('GET', '/colleagues?' + new URLSearchParams({ name, date })),
    createReservation: reservation => request('POST', '/reservations', reservation),
    cancelReservation: id => request('POST', '/reservations/' + encodeURIComponent(id) + '/cancel'),
  }
}
