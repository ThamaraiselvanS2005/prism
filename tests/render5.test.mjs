import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { browserPath } from '../browser.mjs'
import { execute, plan } from '../runner.mjs'
import { snapshot } from '../scripts/snapshot.mjs'
const config = {
  source: 'web',
  authorized: true,
  languages: ['ta', 'de'],
  url: 'https://book.example.org/{lang}/',
  devices: [[360, 800]],
  settings: {
    scale: 100,
    layout: true,
    accessibility: false,
    spacing: false,
    rtl: false,
    expansion: 0,
  },
}
test('explicit language routes override the template only for selected languages and retain HTTPS checks', () => {
  const ta = 'https://book.example.org/orders/tamil',
    de = 'https://de.example.org/buchen'
  const urls = (opts) => plan({ ...config, ...opts }).map((job) => job.url)
  assert.deepEqual(urls({ urlMap: { ta } }), [ta, 'https://book.example.org/de/'])
  assert.deepEqual(urls({ url: '', urlMap: { ta, de } }), [ta, de])
  assert.throws(() => urls({ url: '', urlMap: { ta } }))
  for (const urlMap of [
    [],
    null,
    { fr: ta },
    { ta: 2 },
    { ta: '' },
    { ta: 'javascript:void(0)' },
    { ta: 'https://127.0.0.1/' },
    { ta: 'https://a:b@book.example.org/' },
    { ta: 'https://book.example.org/{lang}' },
    JSON.parse('{"__proto__": "https://book.example.org"}'),
  ])
    assert.throws(() => urls({ urlMap }))
  assert.throws(() => urls({ source: 'snapshot', html: '<p>Welcome</p>', urlMap: { ta } }))
})
test('font limits are bounded and survive baseline comparisons', () => {
  assert.equal(plan(config)[0].settings.fontLimit, 8)
  for (const fontLimit of [8, 16, 32])
    assert(
      plan({
        ...config,
        baseline: true,
        settings: { ...config.settings, fontLimit, scale: 200 },
      }).every((j) => j.settings.fontLimit === fontLimit),
    )
  for (const fontLimit of [null, 0, 1, -8, 48, '8'])
    assert.throws(() => plan({ ...config, settings: { ...config.settings, fontLimit } }))
})
async function render(...pages) {
  const results = []
  const jobs = pages.flatMap((html) => plan({ ...config, html, languages: ['en'], source: 'snapshot' }))
  await execute(jobs, new AbortController().signal, (e) => {
    if (e.run) results.push(e.run)
  })
  assert.equal(results.length, pages.length)
  return results
}
async function open(t) {
  const b = await chromium.launch({ executablePath: browserPath(), chromiumSandbox: true })
  t.after(() => b.close())
  return b.newPage({ offline: true, viewport: { width: 360, height: 800 } })
}
test('capture preserves an opted-in responsive same-origin image without network reads or private identifiers', async (t) => {
  const p = await open(t)
  let calls = 0
  await p.route('**/*', async (route) => {
    calls++
    if (route.request().resourceType() === 'document')
      return route.fulfill({
        contentType: 'text/html',
        body: '<html lang="en"><title>Catalog</title><main>Office supplies<picture><source media="(max-width:500px)" srcset="/phone.svg?key=synthetic"><img src="/wide.svg" alt="Notebook"></picture><img data-prism-private src="/private.svg" alt="Private item"></main></html>',
      })
    return route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="70"><rect width="40" height="70" fill="blue"/></svg>',
    })
  })
  await p.goto('https://store.example.org/catalog')
  const count = calls
  const plain = await snapshot(p)
  const captured = await snapshot(p, { syntheticImages: true })
  assert.equal(calls, count)
  assert.match(plain, /prism-capture-incomplete/)
  assert(!plain.includes('data:image/png'))
  assert.match(captured, /data:image\/png;base64,/)
  assert.doesNotMatch(
    captured,
    /Private item|synthetic|phone.svg|wide.svg|srcset|prism-capture-incomplete/,
  )
  const [missing, replayed] = await render(plain, captured)
  assert.equal(missing.status, 'Partially rendered')
  assert.equal(replayed.status, 'Completed with limitations', JSON.stringify(replayed.warnings))
  assert.equal(replayed.structure.images, 1)
})
test('replayed shadow components, scrolled views and modal top layers explicitly limit analysis', async (t) => {
  const p = await open(t)
  await p.setContent('<p>Catalog</p><section></section><dialog>Choose an address</dialog>')
  await p.evaluate(
    () =>
      (document.querySelector('section').attachShadow({ mode: 'closed' }).innerHTML =
        '<p>Private component</p>'),
  )
  const closed = await snapshot(p)
  assert.doesNotMatch(closed, /Private component/)
  await p.setContent('<p>Catalog</p><dialog>Choose an address</dialog>')
  await p.evaluate(() => document.querySelector('dialog').showModal())
  const modal = await snapshot(p)
  await p.setContent('<p style="height:2000px">Catalog</p>')
  await p.evaluate(() => scrollTo(0, 200))
  const scrolled = await snapshot(p)
  const runs = await render(closed, modal, scrolled)
  for (const r of runs) assert.equal(r.status, 'Partially rendered', JSON.stringify(r.warnings))
})
test('empty app region, translated login and no-script fallback behind a navigation bar cannot look complete', async () => {
  const [spa, auth, js, ok] = await render(
    '<nav>Home</nav><main></main><script src="/app.js"></script>',
    '<h1>Anmelden</h1><input type=email autocomplete=username>',
    '<nav>Home</nav><main>Please enable JavaScript to load this form</main>',
    '<main>Read how to enable JavaScript in your browser.</main>',
  )
  assert.equal(spa.status, 'Partially rendered')
  assert(auth.warnings.some((w) => w.includes('sign-in')))
  assert.equal(js.status, 'Partially rendered')
  assert.equal(ok.status, 'Completed with limitations')
})

test('DNS and TLS diagnostics guide recovery without disclosing raw connection details', async (t) => {
  const { default: dns } = await import('node:dns/promises')
  const { default: https } = await import('node:https')
  const { syncBuiltinESMExports } = await import('node:module')
  const { EventEmitter } = await import('node:events')
  const { reader } = await import('../network.mjs')
  t.mock.method(dns, 'resolve4', async (hostname) => {
    if (hostname === 'missing.example.org') throw Error('private-resolver-name')
    return ['8.8.8.8']
  })
  t.mock.method(https, 'get', () => {
    const req = Object.assign(new EventEmitter(), { setTimeout() {} })
    queueMicrotask(() =>
      req.emit('error', Object.assign(Error('local-connection-details'), { code: 'CERT_HAS_EXPIRED' })),
    )
    return req
  })
  syncBuiltinESMExports()
  t.after(() => {
    t.mock.restoreAll()
    syncBuiltinESMExports()
  })
  await assert.rejects(
    reader(new URL('https://missing.example.org/'), 'en'),
    (e) => /domain/i.test(e.message) && !e.message.includes('private-resolver'),
  )
  const read = await reader(new URL('https://booking.example.org/'), 'ta')
  await assert.rejects(
    read('https://booking.example.org/'),
    (e) => /certificate/i.test(e.message) && !e.message.includes('local-connection'),
  )
})
