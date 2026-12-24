import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { runInNewContext } from 'node:vm'

const read = path => readFileSync(new URL('../docs/' + path, import.meta.url))
const manifest = JSON.parse(read('manifest.webmanifest'))
const assets = ['index.html', 'manifest.webmanifest', 'icons/prism-180.png',
  'icons/prism-192.png', 'icons/prism-512.png']

test('Prism shell is current and standalone at the repository subpath', () => {
  execFileSync(process.execPath, ['scripts/sync-pwa.mjs', '--check'])
  assert.equal(manifest.display, 'standalone')
  for (const key of ['id', 'scope', 'start_url']) assert.equal(manifest[key], './')
  for (const size of [180, 192, 512]) {
    const src = 'icons/prism-' + size + '.png'
    const png = read(src)
    assert.equal(png.readUInt32BE(16), size)
    assert.equal(png.readUInt32BE(20), size)
    if (size !== 180) assert.ok(manifest.icons.some(i => i.src === src && i.sizes === size + 'x' + size))
  }
  for (const script of read('index.html').toString().matchAll(/<script>([\s\S]*?)<\/script>/g)) {
    new Function(script[1])
  }
})

test('worker only serves the explicit shell and preserves sibling caches', async () => {
  const scope = 'https://example.org/prism/'
  const handlers = {}
  const deleted = []
  let urls
  const caches = {
    open: async () => ({ addAll: requests => { urls = requests.map(r => r.url) } }),
    keys: async () => ['another-app', 'prism-checkout:' + scope + ':previous'],
    delete: key => deleted.push(key),
  }
  const self = { registration: { scope }, clients: { claim() {} },
    addEventListener: (name, handler) => { handlers[name] = handler } }
  runInNewContext(read('sw.js').toString(), { URL, Request, self, caches })
  for (const phase of ['install', 'activate']) {
    let task
    handlers[phase]({ waitUntil: promise => { task = promise } })
    await task
  }
  assert.deepEqual([...urls].sort(), assets.map(path => scope + path).sort())
  assert.deepEqual(deleted, ['prism-checkout:' + scope + ':previous'])
  for (const path of ['?query=test', '../other/', 'report.json', 'https://example.com/']) {
    handlers.fetch({ request: { method: 'GET', mode: 'navigate', url: new URL(path, scope).href },
      respondWith: () => assert.fail('Intercepted ' + path) })
  }
})

test('mobile checkout and JSON comparison work after offline reload', async t => {
  const { chromium } = await import('playwright')
  const server = createServer((req, res) => {
    const path = req.url === '/prism/' ? 'index.html' : req.url.slice('/prism/'.length)
    if (!req.url.startsWith('/prism/') || ![...assets, 'sw.js'].includes(path))
      return res.writeHead(404).end()
    const mime = { html: 'text/html', webmanifest: 'application/manifest+json',
      js: 'text/javascript', png: 'image/png' }
    res.setHeader('Content-Type', mime[path.split('.').pop()])
    res.end(read(path))
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  const base = 'http://127.0.0.1:' + server.address().port + '/prism/'
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH })
  t.after(() => browser.close())
  const context = await browser.newContext({ viewport: { width: 360, height: 800 } })
  const page = await context.newPage()
  await page.goto(base + '#lang=ta&scale=200&width=232')
  await page.waitForFunction(() => navigator.serviceWorker.controller &&
    document.getElementById('offline').textContent === 'Ready offline')
  const session = await context.newCDPSession(page)
  const app = await session.send('Page.getAppManifest')
  assert.deepEqual(app.errors.filter(e => e.critical), [])
  assert.equal(JSON.parse(app.data).short_name, 'Prism')
  await context.setOffline(true)
  const response = await page.reload({ waitUntil: 'domcontentloaded' })
  assert.equal(response.fromServiceWorker(), true)
  assert.equal(await page.inputValue('#lang'), 'ta')
  for (const lang of ['en', 'de', 'hi', 'ar', 'ta']) {
    await page.selectOption('#lang', lang)
    assert.equal(await page.getAttribute('#fixed', 'dir'), lang === 'ar' ? 'rtl' : 'ltr')
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
  }
  await page.click('#catalogBtn')
  await page.locator('#sampleJson').press('Enter')
  assert.equal(await page.locator('#jsonList li').count(), 3)
  assert.match(await page.textContent('#jsonStatus'), /Sample only/)
  const file = (selector, json) => page.setInputFiles(selector, {
    name: 'example.json', mimeType: 'application/json', buffer: Buffer.from(json),
  })
  await file('#sourceJson', '{"cart":{"pay":"Pay {amount}"}}')
  await file('#targetJson', '{"cart":{"pay":"Bezahlen"}}')
  await page.click('#compareJson')
  await page.waitForSelector('#jsonList li')
  assert.match(await page.textContent('#jsonList'), /pay/)
  assert.equal(await page.locator('#jsonList li').count(), 1)
  assert.doesNotMatch(await page.textContent('#jsonStatus'), /Sample only/)
  await file('#targetJson', '{')
  await page.click('#compareJson')
  await page.waitForFunction(() => document.getElementById('jsonStatus').textContent.length > 0)
  assert.equal(await page.locator('#jsonList li').count(), 0)
  await page.click('#closeJson')
  await page.waitForFunction(() => !document.getElementById('sourceJson').files.length)
  await page.goto(base + "index.html#catalog-demo")
  await page.locator("#catalog[open]").waitFor({timeout:5000})
  assert.equal(await page.locator("#jsonList li").count(), 3)
  assert.equal(await page.evaluate(() => document.activeElement.id), "jsonStatus")
  await page.keyboard.press("Escape")
  await page.locator("#catalog").waitFor({state:"hidden"})
  const cached = await page.evaluate(async () => {
    const cache = await caches.open((await caches.keys())[0])
    return (await cache.keys()).map(r => r.url)
  })
  assert.deepEqual(cached.sort(), assets.map(path => base + path).sort())
})
