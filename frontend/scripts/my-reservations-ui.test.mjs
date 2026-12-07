import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'
import { JSDOM } from 'jsdom'

const hour = 3600000
const at = offset => new Date(Date.now() + offset).toISOString()
const resource = name => ({ id: 'r-' + name, name, type: 'DESK', floor: 2 })
const initial = [
  { id: 'confirmed', status: 'CONFIRMED', starts_at: at(24 * hour), ends_at: at(25 * hour), resource: resource('Miza B12') },
  { id: 'checked-in', status: 'CHECKED_IN', starts_at: at(-hour), ends_at: at(hour), resource: resource('Miza A1') },
  { id: 'expired', status: 'EXPIRED', starts_at: at(-48 * hour), ends_at: at(-47 * hour), resource: resource('Miza C3') },
]

// Stran zgradimo z esbuild in jo izrišemo v jsdom, enako kot ostali UI testi.
async function renderPage(fetchImpl, check) {
  const dom = new JSDOM('<!doctype html><div id="root"></div>', { url: 'http://localhost/' })
  globalThis.window = dom.window
  globalThis.document = dom.window.document
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  const React = await import('react')
  const { act } = React
  const { createRoot } = await import('react-dom/client')
  const { MemoryRouter } = await import('react-router-dom')
  const directory = await mkdtemp(new URL('../node_modules/.my-reservations-', import.meta.url))
  const previousFetch = globalThis.fetch
  globalThis.fetch = fetchImpl
  let root
  try {
    const bundle = await build({
      entryPoints: ['src/components/MyReservationsPage.jsx'], bundle: true, packages: 'external', platform: 'node', format: 'esm', jsx: 'automatic', write: false,
      define: { 'import.meta.env.VITE_API_BASE_URL': 'undefined' },
      plugins: [{ name: 'authenticated-user', setup(builder) {
        builder.onResolve({ filter: /AuthContext\.jsx$/ }, () => ({ path: 'test-auth', namespace: 'test-auth' }))
        builder.onLoad({ filter: /.*/, namespace: 'test-auth' }, () => ({ contents: 'const logout = () => {}; export function useAuth() { return { token: "test-token", logout }; }' }))
      } }],
    })
    const modulePath = directory + '/page.mjs'
    await writeFile(modulePath, bundle.outputFiles[0].text)
    const { default: MyReservationsPage } = await import(pathToFileURL(modulePath).href)
    root = createRoot(document.getElementById('root'))
    await act(async () => root.render(React.createElement(MemoryRouter, null, React.createElement(MyReservationsPage))))
    await check({ act })
  } finally {
    if (root) await act(async () => root.unmount())
    globalThis.fetch = previousFetch
    dom.window.close()
    await rm(directory, { recursive: true, force: true })
  }
}

const section = title => [...document.querySelectorAll('section')].find(element => element.querySelector('h2').textContent === title)
const button = text => [...document.querySelectorAll('button')].find(element => element.textContent === text)

test('shows active and history lists and cancels only after confirmation', async () => {
  let reservations = initial
  const posts = []
  const fetchImpl = async (url, request) => {
    assert.equal(request.headers.Authorization, 'Bearer test-token')
    if (request.method === 'POST') {
      posts.push(url)
      reservations = reservations.map(item => item.id === 'confirmed' ? { ...item, status: 'CANCELLED' } : item)
      return Response.json({ reservation: reservations[0] })
    }
    return Response.json({ reservations })
  }
  await renderPage(fetchImpl, async ({ act }) => {
    assert.match(section('Aktivne rezervacije').textContent, /Miza B12/)
    assert.match(section('Aktivne rezervacije').textContent, /Miza A1/)
    assert.match(section('Zgodovina').textContent, /Miza C3/)
    assert.match(section('Zgodovina').textContent, /Potekla/)
    assert.doesNotMatch(section('Zgodovina').textContent, /Miza B12/)
    // Samo potrjena rezervacija ima gumb za preklic; prisotna in potekla ne.
    assert.equal([...document.querySelectorAll('button')].filter(element => element.textContent === 'Prekliči rezervacijo').length, 1)

    await act(async () => button('Prekliči rezervacijo').click())
    assert.equal(posts.length, 0, 'prvi klik še ne prekliče')
    await act(async () => button('Ne').click())
    assert.equal(posts.length, 0)
    assert.ok(button('Prekliči rezervacijo'))

    await act(async () => button('Prekliči rezervacijo').click())
    await act(async () => button('Da, prekliči').click())
    assert.equal(posts.length, 1)
    assert.ok(posts[0].endsWith('/reservations/confirmed/cancel'))
    assert.doesNotMatch(section('Aktivne rezervacije').textContent, /Miza B12/)
    assert.match(section('Zgodovina').textContent, /Miza B12/)
    assert.match(section('Zgodovina').textContent, /Preklicana/)
    assert.equal(button('Prekliči rezervacijo'), undefined)
  })
})

test('shows server rejection and refreshes the list', async () => {
  let reservations = [initial[0]]
  const fetchImpl = async (_, request) => {
    if (request.method !== 'POST') return Response.json({ reservations })
    reservations = [{ ...initial[0], status: 'EXPIRED' }] // medtem je potekla
    return new Response('{}', { status: 409 })
  }
  await renderPage(fetchImpl, async ({ act }) => {
    await act(async () => button('Prekliči rezervacijo').click())
    await act(async () => button('Da, prekliči').click())
    assert.match(document.querySelector('[role="alert"]').textContent, /ni več mogoče preklicati/)
    assert.match(section('Zgodovina').textContent, /Potekla/)
    assert.match(section('Aktivne rezervacije').textContent, /Nimaš aktivnih rezervacij/)
  })
})

test('empty list and load failure have clear states', async () => {
  await renderPage(async () => Response.json({ reservations: [] }), async () => {
    assert.match(section('Aktivne rezervacije').textContent, /Nimaš aktivnih rezervacij/)
    assert.match(section('Zgodovina').textContent, /še ni rezervacij/)
  })
  let failing = true
  await renderPage(async () => failing ? new Response('{}', { status: 500 }) : Response.json({ reservations: initial }), async ({ act }) => {
    assert.match(document.querySelector('[role="alert"]').textContent, /ni mogoče naložiti/)
    failing = false
    await act(async () => button('Poskusi znova').click())
    assert.match(section('Aktivne rezervacije').textContent, /Miza B12/)
  })
})
