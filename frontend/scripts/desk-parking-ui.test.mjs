import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'
import { JSDOM } from 'jsdom'

// US-13: potrditev rezervacije mize s kljukico za parkirno mesto in stran
// uspeha, izrisani v jsdom kot ostali UI testi.
const selection = type => ({
  resource: { id: '11111111-1111-4111-8111-111111111111', name: type === 'DESK' ? 'Miza A1' : 'Sejna soba', type, floor: 1 },
  filters: { date: '2030-01-10', start: '08:00', end: '16:00' },
})

async function renderFlow(state, fetchImpl, check) {
  const dom = new JSDOM('<!doctype html><div id="root"></div>', { url: 'http://localhost/' })
  globalThis.window = dom.window
  globalThis.document = dom.window.document
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  const React = await import('react')
  const { act } = React
  const { createRoot } = await import('react-dom/client')
  const directory = await mkdtemp(new URL('../node_modules/.desk-parking-', import.meta.url))
  const previousFetch = globalThis.fetch
  globalThis.fetch = fetchImpl
  let root
  try {
    const bundle = await build({
      stdin: {
        contents: `import { createElement as h } from 'react'
          import { MemoryRouter, Routes, Route } from 'react-router-dom'
          import BookingConfirmPage from './src/components/BookingConfirmPage.jsx'
          import BookingSuccessPage from './src/components/BookingSuccessPage.jsx'
          export default function Flow({ state }) {
            return h(MemoryRouter, { initialEntries: [{ pathname: '/reservations/confirm', state }] },
              h(Routes, null,
                h(Route, { path: '/reservations/confirm', element: h(BookingConfirmPage) }),
                h(Route, { path: '/reservations/success', element: h(BookingSuccessPage) })))
          }`,
        resolveDir: '.', loader: 'jsx',
      },
      bundle: true, packages: 'external', platform: 'node', format: 'esm', jsx: 'automatic', write: false,
      define: { 'import.meta.env.VITE_API_BASE_URL': 'undefined' },
      plugins: [{ name: 'authenticated-user', setup(builder) {
        builder.onResolve({ filter: /AuthContext\.jsx$/ }, () => ({ path: 'test-auth', namespace: 'test-auth' }))
        builder.onLoad({ filter: /.*/, namespace: 'test-auth' }, () => ({ contents: 'const logout = () => {}; export function useAuth() { return { token: "test-token", logout }; }' }))
      } }],
    })
    const modulePath = directory + '/flow.mjs'
    await writeFile(modulePath, bundle.outputFiles[0].text)
    const { default: Flow } = await import(pathToFileURL(modulePath).href)
    root = createRoot(document.getElementById('root'))
    await act(async () => root.render(React.createElement(Flow, { state })))
    await check({ act })
  } finally {
    if (root) await act(async () => root.unmount())
    globalThis.fetch = previousFetch
    dom.window.close()
    await rm(directory, { recursive: true, force: true })
  }
}

const checkbox = () => document.querySelector('input[type="checkbox"]')
const confirmButton = () => [...document.querySelectorAll('button')].find(element => element.textContent === 'Potrdi rezervacijo')
const deskAnswer = parking => Response.json({
  reservation: { id: 'desk-1', resource_id: '11111111-1111-4111-8111-111111111111', status: 'CONFIRMED' }, check_in_pin: '0042', parking,
}, { status: 201 })

test('desk with the parking checkbox books both with one click', async () => {
  const calls = []
  const fetchImpl = async url => {
    calls.push(url)
    return deskAnswer({ status: 'BOOKED', reservation: { id: 'parking-1', status: 'CONFIRMED' }, check_in_pin: '0007', resource: { name: 'Parkirno mesto P1', floor: 0 } })
  }
  await renderFlow(selection('DESK'), fetchImpl, async ({ act }) => {
    assert.match(document.body.textContent, /Dodaj rezervacijo parkirnega mesta/)
    assert.equal(checkbox().checked, false, 'privzeto neizbrano')
    await act(async () => checkbox().click())
    await act(async () => confirmButton().click())
    assert.deepEqual(calls, ['http://localhost:8080/api/reservations/with-parking'])
    assert.match(document.body.textContent, /Povezano parkirno mesto/)
    assert.match(document.body.textContent, /Parkirno mesto P1/)
    assert.match(document.body.textContent, /0007/)
    assert.match(document.body.textContent, /0042/)
  })
})

test('desk without the checkbox uses the normal route', async () => {
  const calls = []
  await renderFlow(selection('DESK'), async url => { calls.push(url); return deskAnswer(undefined) }, async ({ act }) => {
    await act(async () => confirmButton().click())
    assert.deepEqual(calls, ['http://localhost:8080/api/reservations'])
    assert.doesNotMatch(document.body.textContent, /parkirn/i)
  })
})

test('full parking still shows the booked desk and the AC-3 message', async () => {
  await renderFlow(selection('DESK'), async () => deskAnswer({ status: 'FULL' }), async ({ act }) => {
    await act(async () => checkbox().click())
    await act(async () => confirmButton().click())
    assert.match(document.body.textContent, /Uspešno si rezerviral vir!/)
    assert.match(document.querySelector('[role="status"]').textContent, /Parkirna mesta so zasedena, rezervacija mize pa je bila uspešna/)
  })
})

test('other resource types have no parking checkbox', async () => {
  await renderFlow(selection('MEETING_ROOM'), async () => { throw new Error('ni klica') }, async () => {
    assert.equal(checkbox(), null)
  })
})
