import { test } from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { Readable } from 'node:stream'
import { syncBuiltinESMExports } from 'node:module'
import { gzipSync } from 'node:zlib'
import dns from 'node:dns/promises'
import https from 'node:https'
import { execute, plan } from '../runner.mjs'
import { reader } from '../network.mjs'

const base = {
  source: 'snapshot',
  authorized: true,
  html: '<html lang="en"><body>Example</body></html>',
  languages: ['en'],
  devices: [[360, 800]],
  settings: {
    layout: true,
    accessibility: false,
    rtl: false,
    spacing: false,
    scale: 100,
    expansion: 0,
  },
}
const snapshot = (body) =>
  plan({
    ...base,
    html: '<!doctype html><html lang="en"><title>Site</title><body>' + body + '</body></html>',
  })
const origin = new URL('https://example.org/')
const web = (path) => plan({ ...base, source: 'web', url: new URL(path, origin).href })
async function runs(jobs, opts) {
  const result = []
  await execute(
    jobs,
    new AbortController().signal,
    (event) => {
      if (event.run) result.push(event.run)
    },
    opts,
  )
  assert.equal(result.length, jobs.length)
  return result
}
function mockSite(t, responses) {
  const calls = []
  t.mock.method(dns, 'resolve4', async () => ['8.8.8.8'])
  t.mock.method(https, 'get', (options, respond) => {
    calls.push(options.path)
    const [status, headers, body = ''] = responses[options.path] || [404, {}]
    const stream = Readable.from([Buffer.from(body)])
    stream.statusCode = status
    stream.headers = { 'content-type': 'text/html; charset=utf-8', ...headers }
    respond(stream)
    return Object.assign(new EventEmitter(), { setTimeout() {} })
  })
  syncBuiltinESMExports()
  t.after(() => {
    t.mock.restoreAll()
    syncBuiltinESMExports()
  })
  return calls
}

test('offline snapshots require consent and bounded UTF-8 input, lab scenarios are enumerated', () => {
  assert.throws(() => plan({ ...base, authorized: false }))
  assert.throws(() => plan({ ...base, html: '界'.repeat(350000) }))
  assert.throws(() => plan({ ...base, source: 'lab', scenario: 'untrusted' }))
  assert(!JSON.stringify(plan(base)).includes(base.html))
})

test('offline HTML suppresses scripts and external fetches, tracks missing CSS, images and fonts', async (t) => {
  const calls = mockSite(t, {})
  const [r] = await runs(
    snapshot(`
  <link rel="stylesheet" href="https://example.org/a.css">
  <style>@font-face{font-family:Test;src:url(data:font/woff;base64,d29mZg==)}
  #sample{font-family:Test;overflow:hidden;width:20px;white-space:nowrap;}</style>
  <p id="sample">Long label</p>
  <img width="50" height="50" src="https://example.org/image.jpg">
  <script>document.body.textContent="never-run-secret"</script>`),
  )
  assert.deepEqual(calls, [])
  assert.equal(r.status, 'Partially rendered', r.error)
  assert(r.issues.some((i) => i.selector === '#sample' && i.rule === 'text-clip'))
  for (const re of [/font\(s\)/, /stylesheet/, /image\(s\)/, /scripts/])
    assert(
      r.warnings.some((text) => re.test(text)),
      r.warnings.join('; '),
    )
  assert(!JSON.stringify(r).includes('never-run-secret'))
})

test('empty pages and shells are unsupported, login and soft errors retain warnings and evidence', async () => {
  const [empty, shell, login, error, busy] = await runs([
    ...snapshot(''),
    ...snapshot('<main id="root">Loading…</main>'),
    ...snapshot('<h1>Log in</h1><input type="password">'),
    ...snapshot('<h1>404 Not found</h1>'),
    ...snapshot('<h1>Orders</h1><div aria-busy="true">Please wait</div>'),
  ])
  for (const run of [empty, shell]) {
    assert.equal(run.status, 'Unsupported page')
    assert(run.error)
    assert.equal(run.passed, 0)
    assert(run.screenshot.startsWith('data:image/jpeg'))
  }
  assert(login.warnings.some((text) => /Password/.test(text)))
  assert.equal(login.status, 'Completed with limitations')
  assert.equal(error.status, 'Partially rendered')
  assert.equal(busy.status, 'Partially rendered')
})

test('same-origin redirect uses final path for relative CSS, handles gzip and removes URL queries', async (t) => {
  const calls = mockSite(t, {
    '/?key=hidden': [301, { location: '/en/page' }],
    '/en/page': [
      200,
      { 'content-encoding': 'gzip' },
      gzipSync('<html lang="en"><link rel="stylesheet" href="a.css"><p id="p">Long label</p></html>'),
    ],
    '/en/a.css': [
      200,
      { 'content-type': 'text/css' },
      'p{width:10px;white-space:nowrap;overflow:hidden}',
    ],
  })
  const [run] = await runs(web('/?key=hidden'))
  assert.equal(run.status, 'Completed', run.error)
  assert.equal(run.redirects, 1)
  assert.equal(run.finalUrl, 'https://example.org/en/page')
  assert(!JSON.stringify(run).includes('key=hidden'))
  assert(run.issues.some((i) => i.selector === '#p'))
  assert.deepEqual(calls, ['/?key=hidden', '/en/page', '/en/a.css'])
})

test('redirect loop, cross-origin redirects and exhausted budgets are bounded', async (t) => {
  const calls = mockSite(t, {
    '/': [302, { location: '/' }],
    '/different': [308, { location: 'https://other.example/' }],
  })
  const read = await reader(origin, 'en')
  await assert.rejects(read(origin.href), /redirects/)
  assert.equal(calls.length, 4)
  await assert.rejects(read(origin.href + 'different'), /Cross-origin/)
  assert.equal(calls.length, 5)
  for (let i = 0; i < 45; i++) await assert.rejects(read(origin.href + 'missing'), /404/)
  await assert.rejects(read(origin.href + 'missing'), /limits/)
  assert.equal(calls.length, 50)
})

test('a failed page and a non-HTML resource do not discard the following completed scan', async (t) => {
  mockSite(t, {
    '/pdf': [200, { 'content-type': 'application/pdf' }],
    '/ok': [200, {}, '<html lang="en"><h1>Ready</h1></html>'],
  })
  const [failed, unsupported, complete] = await runs([
    ...web('/missing'),
    ...web('/pdf'),
    ...web('/ok'),
  ])
  assert.equal(failed.status, 'Failed')
  assert.equal(unsupported.status, 'Unsupported page')
  assert.equal(complete.status, 'Completed', complete.error)
})

test('deadline closes individual contexts and records each unfinished run as failed', async () => {
  const results = await runs([...snapshot('A'), ...snapshot('B')], { timeoutMs: 1 })
  for (const r of results) assert.match(r.error, /time limit/)
})

test('cancel after the first scan preserves its result and avoids the next job', async () => {
  const signal = new AbortController()
  const completed = []
  await execute([...snapshot('First'), ...snapshot('Second')], signal.signal, (e) => {
    if (e.run) {
      completed.push(e.run)
      signal.abort()
    }
  })
  assert.equal(completed.length, 1)
  assert(!completed[0].error)
})

test('localized shells and fully transparent content do not pass, useful loading articles remain inspectable', async () => {
  const [shell, hidden, article] = await runs([
    ...snapshot('<p>ஏற்றுகிறது…</p>'),
    ...snapshot('<main style="opacity:0">Empty</main>'),
    ...snapshot('<h1>Loading images efficiently</h1><p>How browsers choose responsive assets.</p>'),
  ])
  assert.equal(shell.status, 'Unsupported page')
  assert.equal(hidden.status, 'Unsupported page')
  assert(!article.error)
})

test('discard unexpected settings and ignore markup for lab fixtures', async () => {
  const [job] = plan({
    ...base,
    source: 'lab-fixed',
    scenario: 'store',
    settings: { ...base.settings, personal: 'leave-out' },
    html: '<script>window.prismReady=false</script>',
  })
  assert(!JSON.stringify(job).includes('leave-out'))
  const [run] = await runs([job])
  assert.equal(run.status, 'Completed', run.error)
  assert(run.screenshot.startsWith('data:image/jpeg'))
})
