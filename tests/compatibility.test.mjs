import { test } from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { Readable } from 'node:stream'
import { syncBuiltinESMExports } from 'node:module'
import { brotliCompressSync } from 'node:zlib'
import dns from 'node:dns/promises'
import https from 'node:https'
import { chromium } from 'playwright'
import { execute, plan } from '../runner.mjs'
import { reader } from '../network.mjs'
import { snapshot } from '../scripts/snapshot.mjs'

const base = {
  source: 'web',
  url: 'https://example.org/{lang}/',
  authorized: true,
  languages: ['en'],
  devices: [[360, 800]],
  settings: {
    scale: 100,
    spacing: false,
    layout: true,
    accessibility: false,
    expansion: 0,
    rtl: false,
  },
}
async function run(options) {
  const jobs = plan({ ...base, ...options })
  const records = []
  await execute(jobs, new AbortController().signal, (e) => {
    if (e.run) records.push(e.run)
  })
  assert.equal(records.length, jobs.length)
  for (const entry of records) assert(Number.isInteger(entry.elapsedMs) && entry.elapsedMs >= 0)
  return records
}
function site(t, resources) {
  const calls = []
  t.mock.method(dns, 'resolve4', async () => ['8.8.8.8'])
  t.mock.method(https, 'get', (options, respond) => {
    calls.push(options.path)
    const [type, body = '', status = 200, headers = {}] = resources[options.path] || [
      'text/plain',
      '',
      404,
    ]
    const stream = Readable.from([Buffer.from(body)])
    stream.statusCode = status
    stream.headers = { 'content-type': type, ...headers }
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

test('sample planning supports twelve locales, restricts the lab, and bounds keyboard limits', () => {
  const languages = ['en', 'ta', 'de', 'ar', 'hi', 'ml', 'te', 'kn', 'fr', 'es', 'ja', 'zh']
  for (const source of ['demo', 'fixed']) assert.equal(plan({ ...base, source, languages }).length, 12)
  assert.throws(() => plan({ ...base, source: 'lab', scenario: 'store', languages: ['fr'] }))
  assert.equal(plan(base)[0].settings.focusLimit, 16)
  for (const focusLimit of [8, 16, 32, 48])
    assert.equal(
      plan({ ...base, settings: { ...base.settings, focusLimit } })[0].settings.focusLimit,
      focusLimit,
    )
  for (const focusLimit of [0, 64, '8', null])
    assert.throws(() => plan({ ...base, settings: { ...base.settings, focusLimit } }))
})

test('response encoding preserves undeclared UTF-8, explicit legacy and HTML meta declarations', async (t) => {
  site(t, {
    '/ta/': [
      'text/html',
      brotliCompressSync(Buffer.from('<html lang="ta"><p>வணக்கம்</p></html>')),
      200,
      { 'content-encoding': 'br' },
    ],
    '/de/': [
      'text/html; charset=windows-1252',
      Buffer.from('<html lang="de"><p>Grüße</p></html>', 'latin1'),
    ],
    '/fr/': ['text/html', '<html lang="fr"><meta charset="utf-8"><p>Départ</p></html>'],
  })
  const records = await run({ languages: ['ta', 'de', 'fr'] })
  assert.deepEqual(
    records.map((r) => r.encoding),
    ['UTF-8', 'windows-1252', 'UTF-8'],
  )
  assert.deepEqual(
    records.map((r) => r.structure.textLength),
    ['வணக்கம்'.length, 5, 6],
  )
  for (const r of records) assert.equal(r.status, 'Completed', r.error)
})

test('redirected CSS preserves nested asset resolution and responsive image selection', async (t) => {
  const svg = [
    'image/svg+xml',
    '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect fill="blue" width="8" height="8"/></svg>',
  ]
  const calls = site(t, {
    '/en/': [
      'text/html',
      '<html lang="en"><link rel="stylesheet" href="style.css"><picture><source media="(max-width:400px)" srcset="phone.svg"><img alt="" src="wide.svg"></picture><p id="clip">An oversized label</p></html>',
    ],
    '/en/style.css': ['text/plain', '', 302, { location: '/app/style.css' }],
    '/app/style.css': [
      'text/css',
      '#clip{background-image:url(tile.svg);width:12px;white-space:nowrap;overflow:hidden}',
    ],
    '/app/tile.svg': svg,
    '/en/phone.svg': svg,
    '/en/wide.svg': svg,
  })
  const [phone, desktop] = await run({
    devices: [
      [360, 800],
      [1366, 768],
    ],
  })
  for (const r of [phone, desktop]) {
    assert.equal(r.status, 'Completed', JSON.stringify({ error: r.error, warnings: r.warnings, calls }))
    assert(r.issues.some((i) => i.selector === '#clip'))
  }
  assert.equal(calls.filter((x) => x === '/app/tile.svg').length, 2)
  for (const path of ['/en/phone.svg', '/en/wide.svg'])
    assert.equal(calls.filter((x) => x === path).length, 1)
  assert(!calls.includes('/en/tile.svg'))
})

test('blocked CSS backgrounds and failed fonts surface as partial rendering without leaking URLs', async (t) => {
  const calls = site(t, {
    '/en/': [
      'text/html',
      '<html lang="en"><style>@font-face{font-family:Test;src:url(face.ttf)}body{font-family:Test;background-image:url(https://other.invalid/test.png?secret=hidden)}</style><h1>Text</h1></html>',
    ],
  })
  const [r] = await run({})
  assert.equal(r.status, 'Partially rendered')
  assert(
    r.resourceFailures.image > 0 && r.resourceFailures.font > 0,
    JSON.stringify(r.resourceFailures),
  )
  assert(!JSON.stringify(r).includes('secret=hidden'))
  assert.deepEqual(calls, ['/en/', '/en/face.ttf'])
})

test('transfer budgets apply before decoding and limit large response declarations', async (t) => {
  site(t, { '/': ['text/html', '<p>oversize</p>', 200, { 'content-length': '12000000' }] })
  const origin = new URL('https://example.org/')
  const read = await reader(origin, 'en')
  await assert.rejects(read(origin.href), /transfer budget/)
})

test('snapshot captures inserted and adopted CSS, hides private data, and keeps baseline measurements comparable', async (t) => {
  const b = await chromium.launch({ executablePath: process.env.CHROME_PATH })
  t.after(() => b.close())
  const p = await b.newPage()
  await p.setContent(`<html lang="en"><head><style></style></head><body><p id="clip">Long label</p><button>OK</button>
 <div contenteditable>private-note</div><div data-prism-private>private-note</div><input type="password" value="private-note">
 <a href="https://example.org/?secret=private-note">Open</a><span data-token="private-note"></span>
 <img src="data:," srcset="data:,private-note 2x" alt=""></body></html>`)
  await p.evaluate(() => {
    document.styleSheets[0].insertRule('#clip { white-space: nowrap; overflow:hidden }')
    const sheet = new CSSStyleSheet()
    sheet.replaceSync('#clip {width:16px}')
    document.adoptedStyleSheets = [sheet]
  })
  const html = await snapshot(p)
  assert(!html.includes('private-note'))
  assert(html.includes('16px') && html.includes('white-space'))
  assert(html.includes('prism-capture-incomplete'))
  const [before, after] = await run({
    source: 'snapshot',
    html,
    baseline: true,
    settings: { ...base.settings, expansion: 50 },
  })
  for (const r of [before, after]) {
    assert(r.issues.some((i) => i.selector === '#clip'))
    assert.equal(r.status, 'Partially rendered')
    assert.equal(r.structure.controls, 3)
  }
  assert.deepEqual(before.structure, after.structure)
})

test('detect loading shells in Malayalam, Kannada and Telugu without counting rule passes', async () => {
  for (const message of ['ലോഡ് ചെയ്യുന്നു…', 'ಲೋಡ್ ಆಗುತ್ತಿದೆ…', 'లోడ్ అవుతోంది…']) {
    const [r] = await run({ source: 'snapshot', html: '<main>' + message + '</main>' })
    assert.equal(r.status, 'Unsupported page', message)
    assert.equal(r.passed, 0)
  }
})

test('timed-out jobs still report elapsed time', async () => {
  let record
  await execute(
    plan({ ...base, source: 'snapshot', html: '<p>Small example</p>' }),
    new AbortController().signal,
    (e) => {
      if (e.run) record = e.run
    },
    { timeoutMs: 1 },
  )
  assert.equal(record.status, 'Failed')
  assert(Number.isInteger(record.elapsedMs))
})

test('direct imports clear common private fields and marked regions without stripping button labels', async () => {
  const [r] = await run({
    source: 'snapshot',
    html: '<main><h1>Account</h1><p data-prism-private>PRIVATE_VALUE</p><input type="email" value="PRIVATE_VALUE"><textarea>PRIVATE_VALUE</textarea><input type="submit" value="Continue"></main>',
  })
  assert.equal(r.structure.textLength, 'Account'.length)
  assert(r.warnings.some((w) => w.includes('cleared')))
  assert(!JSON.stringify(r).includes('PRIVATE_VALUE'))
  const [hidden] = await run({
    source: 'snapshot',
    html: '<body data-prism-private><p>PRIVATE_VALUE</p></body>',
  })
  assert.equal(hidden.status, 'Failed')
  assert(!hidden.screenshot)
})

test('internationalized HTTPS domains normalize correctly and still reject private hosts and invalid names', () => {
  const [job] = plan({ ...base, url: 'https://例子.测试/{lang}/你好' })
  assert.equal(job.url, new URL('https://例子.测试/en/你好').href)
  for (const url of [
    'https://a..org/',
    'https://h.local/',
    'https://domain.123/',
    'https://127.0.0.1/',
    'https://例子.测试:8443/',
  ])
    assert.throws(() => plan({ ...base, url }))
})

test('website runs flag query-dependent views without retaining query values', async (t) => {
  const page = ['text/html', '<html lang="en"><main><h1>Order review</h1><button>Continue</button></main></html>']
  site(t, {
    '/shop': page,
    '/shop?step=cart': page,
    '/start': ['text/html', '', 302, { location: '/shop?step=payment' }],
    '/shop?step=payment': page,
  })
  for (const path of ['/shop', '/shop?step=cart', '/start']) {
    const [result] = await run({ url: 'https://example.org' + path })
    assert.equal(result.finalUrl, 'https://example.org/shop')
    assert.equal(result.queryOmitted, path !== '/shop')
    assert.doesNotMatch(JSON.stringify(result), /step=cart|step=payment/)
  }
})
