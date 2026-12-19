import { test } from 'node:test'
import assert from 'node:assert/strict'
import dns from 'node:dns/promises'
import https from 'node:https'
import { EventEmitter } from 'node:events'
import { Readable } from 'node:stream'
import { syncBuiltinESMExports } from 'node:module'
import { reader } from '../network.mjs'
import { execute, plan } from '../runner.mjs'

// Exercise the real network policy and renderer without contacting any third party.
function intercept(t, ips, status = 200) {
  const calls = []
  t.mock.method(dns, 'resolve4', async () => ips)
  t.mock.method(https, 'get', (options, respond) => {
    calls.push(options)
    const css = options.path.endsWith('.css')
    const html =
      '<html lang="en"><title>Sample</title><link rel="stylesheet" href="/style.css"><body><main><h1>Hello</h1><button id="book">A long booking label</button><script>document.querySelector("button").remove()</script><img alt="" src="https://other.invalid/image"></main></body></html>'
    const res = Readable.from([
      Buffer.from(css ? 'button{width:28px;white-space:nowrap;overflow:hidden}' : html),
    ])
    res.statusCode = status
    res.headers = { 'content-type': css ? 'text/css' : 'text/html' }
    respond(res)
    return Object.assign(new EventEmitter(), { setTimeout() {} })
  })
  syncBuiltinESMExports()
  t.after(() => {
    t.mock.restoreAll()
    syncBuiltinESMExports()
  })
  return calls
}
const site = new URL('https://example.org/')
test('mixed DNS records fail closed', async (t) => {
  const calls = intercept(t, ['8.8.8.8', '192.168.0.1'])
  await assert.rejects(reader(site, 'en'), /public/)
  assert.equal(calls.length, 0)
})
test('reject cross-origin resources and redirects', async (t) => {
  const calls = intercept(t, ['8.8.8.8'], 302)
  const fetchAsset = await reader(site, 'en')
  await assert.rejects(fetchAsset('https://other.org/'), /limits/)
  await assert.rejects(fetchAsset(site.href), /redirects/)
  assert.equal(calls.length, 1)
})
test('mock HTTPS through real Chromium applies CSS, blocks script and reports locale mismatch', async (t) => {
  const calls = intercept(t, ['8.8.8.8'])
  const jobs = plan({
    source: 'web',
    authorized: true,
    url: 'https://example.org/{lang}/',
    languages: ['ta'],
    devices: [[360, 800]],
    settings: {
      scale: 100,
      layout: true,
      accessibility: false,
      rtl: false,
      spacing: false,
      expansion: 0,
    },
  })
  let run
  await execute(jobs, new AbortController().signal, (e) => {
    if (e.run) run = e.run
  })
  assert(!run.error, run.error)
  assert.deepEqual(
    calls.map((o) => o.path),
    ['/ta/', '/style.css'],
  )
  for (const o of calls) {
    assert.equal(o.hostname, '8.8.8.8')
    assert.equal(o.servername, 'example.org')
    assert.equal(o.headers['Accept-Language'], 'ta')
  }
  assert(run.issues.some((i) => i.rule === 'locale-mismatch'))
  assert(run.issues.some((i) => i.rule === 'text-clip' && i.selector === '#book'))
})
