import { test } from 'node:test'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { createServer } from '../server.mjs'
import { browserPath } from '../browser.mjs'
async function workspace(t) {
  const s = createServer().listen(0, '127.0.0.1')
  await once(s, 'listening')
  t.after(() => s.close())
  const b = await chromium.launch({ executablePath: browserPath() })
  t.after(() => b.close())
  const p = await b.newPage()
  p.setDefaultTimeout(15000)
  await p.goto('http://127.0.0.1:' + s.address().port)
  return p
}
async function proof(p, stage) {
  for (const width of [320, 360, 768, 1366, 1920]) {
    await p.setViewportSize({ width, height: 850 })
    if (process.env.PRISM_UI_PROOF)
      await p.screenshot({ path: '/tmp/p5-' + stage + width + '.png', fullPage: true })
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), width)
  }
}
test('individual addresses use selected locales only, reject templates and reset before examples', async (t) => {
  const p = await workspace(t)
  const sent = []
  await p.route('**/run', (route) => {
    sent.push(route.request().postDataJSON())
    return route.fulfill({ status: 400, body: 'Stopped locally' })
  })
  await p.check('[value=web]')
  await p.click('#overrides summary')
  await p.fill('#url-en', 'https://example.org/english')
  await p.fill('#url-ta', 'https://example.org/{lang}/')
  await p.check('#permission')
  await p.click('#run')
  assert.match(await p.innerText('#warning'), /specific address/)
  assert.equal(sent.length, 0)
  await p.fill('#url-ta', 'https://example.org/tamil')
  await p.click('#fontOptions summary')
  await p.selectOption('#fontLimit', '32')
  await proof(p, 'website')
  async function submit() {
    await p.click('#run')
    await p.waitForFunction(() => document.querySelector('#warning').textContent === 'Stopped locally')
  }
  await submit()
  assert.deepEqual(sent[0].urlMap, {
    en: 'https://example.org/english',
    ta: 'https://example.org/tamil',
  })
  assert.equal(sent[0].settings.fontLimit, 32)
  await p.locator('label:has(input[name="lang"][value="ta"])').click()
  await submit()
  assert.deepEqual(sent[1].urlMap, { en: 'https://example.org/english' })
  await p.check('[value=demo]')
  await p.click('#preset')
  await submit()
  assert.equal(sent[2].urlMap, undefined)
  assert.equal(sent[2].settings.fontLimit, 8)
})
test('setup and report fit narrow widths, filters reset and export metrics remain visible', async (t) => {
  const p = await workspace(t)
  await proof(p, 'setup')
  await p.click('#preset')
  await p.click('#run')
  // A complete multi-viewport scan can outlast the UI interaction timeout on shared runners.
  await p.waitForSelector('#report h1', { timeout: 60000 })
  await proof(p, 'report')
  const search = p.locator('.r-tools input')
  await search.fill('missing-search-result-123')
  assert.equal(await p.locator('.r-list button').count(), 0)
  await p.click('.r-reset')
  assert.equal(await search.inputValue(), '')
  assert.ok((await p.locator('.r-list button').count()) > 0)
  await p.locator('.r-list button').filter({ hasText: 'Possible text clipping' }).first().click()
  await p.click('.r-css summary')
  assert.match(await p.innerText('.r-css code'), /overflow-wrap/)
  const dl = p.waitForEvent('download')
  await p.getByText('Export CSV', { exact: true }).click()
  const { readFile } = await import('node:fs/promises')
  const csv = await readFile(await (await dl).path(), 'utf8')
  assert.match(csv, /Batch review rules/)
  assert.match(csv, /Prism version/)
  assert.match(csv, /0\.5\.0/)
})
