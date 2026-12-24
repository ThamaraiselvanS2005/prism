import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { createServer } from '../server.mjs'
import { target, publicIP } from '../network.mjs'
import { plan, execute } from '../runner.mjs'
import { once } from 'node:events'
import axe from 'axe-core'
import { pathToFileURL } from 'node:url'
import { readFile } from 'node:fs/promises'
const payload = {
  source: 'demo',
  languages: ['en', 'ta', 'de', 'ar', 'hi'],
  devices: [[360, 800]],
  settings: { scale: 100, rtl: false, spacing: false, layout: true, accessibility: true, expansion: 0 },
}
test('reject unsafe URLs and nonpublic addresses', () => {
  for (const url of [
    'file:///etc',
    'https://localhost/',
    'https://2130706433',
    'https://[::1]',
    'https://a:b@example.com',
    'https://test.local',
    'http://example.org',
    'https://example.org:8080',
  ])
    assert.throws(() => target(url))
  for (const ip of [
    '127.0.0.1',
    '10.0.0.1',
    '169.254.169.254',
    '100.64.1.1',
    '192.168.1.1',
    '0.0.0.0',
    '::1',
    '172.16.0.1',
    '224.1.1.1',
  ])
    assert.equal(publicIP(ip), false)
  assert(publicIP('8.8.8.8'))
})
test('validate permissions, language URL, run limits and settings', () => {
  const web = { ...payload, source: 'web', url: 'https://example.org/{lang}/' }
  assert.throws(() => plan(web))
  assert.equal(plan({ ...web, authorized: true })[1].url, 'https://example.org/ta/')
  for (const part of [
    { languages: ['xx'] },
    { devices: [[1, 1]] },
    { devices: Array(3).fill([320, 568]) },
    { settings: { ...payload.settings, expansion: 120 } },
  ])
    assert.throws(() => plan({ ...payload, ...part }))
})
async function serve(t) {
  const server = createServer().listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  return 'http://127.0.0.1:' + server.address().port
}
test('reject unsolicited runs and file access', async (t) => {
  const url = await serve(t)
  assert.equal((await fetch(url + '/run', { method: 'POST' })).status, 403)
  assert.equal((await fetch(url + '/server.mjs')).status, 404)
})
test('five scripts, broken versus corrected at 200% with spacing', async () => {
  for (const source of ['demo', 'fixed']) {
    const results = []
    const jobs = plan({
      ...payload,
      source,
      settings: { ...payload.settings, spacing: true, scale: 200 },
    })
    await execute(jobs, new AbortController().signal, (e) => {
      if (e.run) results.push(e.run)
    })
    assert.equal(results.length, 5)
    for (const r of results) {
      assert(!r.error, r.error)
      assert(r.screenshot.startsWith('data:image/jpeg'))
      if (source === 'fixed') assert.deepEqual(r.issues, [])
      else
        for (const rule of ['text-clip', 'label'])
          assert(
            r.issues.some((i) => i.rule === rule),
            r.lang + rule,
          )
    }
  }
})
test('browser workflow, narrow screen, exports and cancellation', async (t) => {
  const url = await serve(t)
  const b = await chromium.launch({ executablePath: process.env.CHROME_PATH })
  t.after(() => b.close())
  const p = await b.newPage({ viewport: { width: 1366, height: 920 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.setDefaultTimeout(12000)
  await p.goto(url)
  const shot = async (name) => {
    if (process.env.CAPTURE) await p.screenshot({ path: 'docs/booking-' + name + '.png', fullPage: true })
  }
  async function checkUI() {
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    await p.evaluate(axe.source)
    const failures = await p.evaluate(async () =>
      (await axe.run()).violations.map((v) => [v.id, v.nodes[0].target]),
    )
    assert.deepEqual(failures, [])
  }
  await shot('setup')
  await checkUI()
  await p.selectOption('#scale', '200')
  await p.check('#spacing')
  await p.check('#baseline')
  await p.click('#run')
  // A complete multi-viewport scan can outlast the UI interaction timeout on shared runners.
  await p.waitForSelector('#report h1', { timeout: 60000 })
  await p.selectOption('select[aria-label="All languages"]', { label: 'Tamil' })
  await p.waitForSelector('.r-mark')
  await p.locator('.r-list button').filter({ hasText: 'Possible text clipping' }).last().click()
  await p.waitForSelector('.r-mark')
  await p.waitForTimeout(300)
  assert(
    await p.locator('.r-mark').evaluate((m) => {
      const r = m.getBoundingClientRect(),
        p = m.closest('.r-preview').getBoundingClientRect()
      return r.top >= p.top && r.bottom <= p.bottom
    }),
  )
  await shot('results')
  await checkUI()
  await p.click('.r-preview button')
  await p.click('dialog[open] button:last-child')
  await p.getByText('Screens', { exact: true }).click()
  await p.waitForSelector('.r-compare img')
  await p.selectOption('select[aria-label="Screen 1"]', '2')
  await p.selectOption('select[aria-label="Screen 2"]', '3')
  await shot('compare')
  await p.setViewportSize({ width: 320, height: 700 })
  await checkUI()
  await p.getByText('Findings', { exact: true }).last().click()
  await checkUI()
  for (const type of ['JSON', 'HTML']) {
    const wait = p.waitForEvent('download')
    await p.getByText('Export ' + type).click()
    const file = await wait
    if (type === 'JSON') assert.equal(JSON.parse(await readFile(await file.path())).runs.length, 4)
    else {
      if (process.env.CAPTURE) await file.saveAs('docs/booking-report.html')
      const offline = await b.newPage()
      await offline.setContent(await readFile(await file.path(), 'utf8'))
      await offline.waitForSelector('.r-mark')
      await offline.close()
    }
  }
  await p.click('#edit')
  await checkUI()
  await p.click('#run')
  await p.click('#cancel')
  await p.waitForSelector('#setup:visible')
  assert.match(await p.innerText('#warning'), /cancelled/)
  assert.deepEqual(errors, [])
})
