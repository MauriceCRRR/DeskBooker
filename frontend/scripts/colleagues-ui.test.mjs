import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'
import { JSDOM } from 'jsdom'

// Stran zgradimo z esbuild in jo izrišemo v jsdom, enako kot ostali UI testi.
async function renderPage(fetchImpl, check) {
  const dom = new JSDOM('<!doctype html><div id="root"></div>', { url: 'http://localhost/' })
  globalThis.window = dom.window
  globalThis.document = dom.window.document
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  const React = await import('react')
  const { act } = React
  const { createRoot } = await import('react-dom/client')
  const directory = await mkdtemp(new URL('../node_modules/.colleagues-', import.meta.url))
  const previousFetch = globalThis.fetch
  globalThis.fetch = fetchImpl
  let root
  try {
    const bundle = await build({
      entryPoints: ['src/components/ColleaguesPage.jsx'], bundle: true, packages: 'external', platform: 'node', format: 'esm', jsx: 'automatic', write: false,
      define: { 'import.meta.env.VITE_API_BASE_URL': 'undefined' },
      plugins: [{ name: 'authenticated-user', setup(builder) {
        builder.onResolve({ filter: /AuthContext\.jsx$/ }, () => ({ path: 'test-auth', namespace: 'test-auth' }))
        builder.onLoad({ filter: /.*/, namespace: 'test-auth' }, () => ({ contents: 'const logout = () => {}; export function useAuth() { return { token: "test-token", logout }; }' }))
      } }],
    })
    const modulePath = directory + '/page.mjs'
    await writeFile(modulePath, bundle.outputFiles[0].text)
    const { default: ColleaguesPage } = await import(pathToFileURL(modulePath).href)
    root = createRoot(document.getElementById('root'))
    await act(async () => root.render(React.createElement(ColleaguesPage)))
    // React posluša dogodek "input"; vrednost nastavimo prek izvornega setterja.
    const type = async (input, value) => act(async () => {
      Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value').set.call(input, value)
      input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    })
    const submit = () => act(async () => document.querySelector('form').dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true })))
    await check({ type, submit })
  } finally {
    if (root) await act(async () => root.unmount())
    globalThis.fetch = previousFetch
    dom.window.close()
    await rm(directory, { recursive: true, force: true })
  }
}

const nameInput = () => document.querySelector('input[type="search"]')

test('shows where colleagues sit, who has no booking, and when nobody matches', async () => {
  const requests = []
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Ljubljana' }).format(new Date())
  const fetchImpl = async (url, request) => {
    const query = new URL(url).searchParams
    requests.push(query)
    assert.equal(request.headers.Authorization, 'Bearer test-token')
    if (query.get('name') !== 'novak') return Response.json({ colleagues: [] })
    return Response.json({ colleagues: [
      { first_name: 'Janez', last_name: 'Novak', department: 'Razvoj', locations: [{ resource_name: 'Miza B12', resource_type: 'DESK', floor: 2, starts_at: today + 'T07:00:00Z', ends_at: today + 'T15:00:00Z' }] },
      { first_name: 'Maja', last_name: 'Novak', locations: [] },
    ] })
  }
  await renderPage(fetchImpl, async ({ type, submit }) => {
    assert.equal(document.querySelector('input[type="date"]').value, today)

    await type(nameInput(), 'n')
    await submit()
    assert.match(document.querySelector('[role="alert"]').textContent, /vsaj 2 znaka/)
    assert.equal(requests.length, 0, 'neveljavno iskanje ne pokliče API-ja')

    await type(nameInput(), 'novak')
    await submit()
    assert.equal(requests.length, 1)
    assert.equal(requests[0].get('date'), today)
    const items = [...document.querySelectorAll('.colleague-list li')].map(item => item.textContent)
    assert.equal(items.length, 2)
    assert.match(items[0], /Janez Novak \(Razvoj\)– Miza B12, 2\. nadstropje, \d{2}:00–\d{2}:00/)
    assert.match(items[1], /Maja Novak – Sodelavec na ta dan nima rezerviranega mesta/)

    await type(nameInput(), 'neznan')
    await submit()
    assert.match(document.querySelector('[role="status"]').textContent, /Ni sodelavca s tem imenom/)
    assert.equal(document.querySelector('.colleague-list'), null)
  })
})

test('server and network failures show a message instead of results', async () => {
  let mode = 'server'
  const fetchImpl = async () => {
    if (mode === 'network') throw new TypeError('offline')
    return new Response('{}', { status: 500 })
  }
  await renderPage(fetchImpl, async ({ type, submit }) => {
    await type(nameInput(), 'novak')
    await submit()
    assert.match(document.querySelector('[role="alert"]').textContent, /Zahteva ni uspela/)
    mode = 'network'
    await submit()
    assert.match(document.querySelector('[role="alert"]').textContent, /Povezava s strežnikom ni uspela/)
  })
})
