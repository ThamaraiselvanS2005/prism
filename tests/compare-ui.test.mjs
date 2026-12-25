import { browserPath } from '../browser.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { spawnSync } from 'node:child_process'
import { chromium } from 'playwright'
import axe from 'axe-core'
import { createServer } from '../server.mjs'
const url = pathToFileURL('dist/Prism-Compare.html').href
async function setup(t) {
  const browser = await chromium.launch({ executablePath: browserPath() })
  t.after(() => browser.close())
  return browser.newPage()
}
test('offline keyboard workflow, Tamil filter, CLI parity and counts privacy', async (t) => {
  const p = await setup(t)
  const requests = [],
    errors = []
  p.on('request', (r) => requests.push(r.url()))
  p.on('pageerror', (e) => errors.push(e.message))
  await p.context().setOffline(true)
  await p.goto(url)
  await p.press('#sample', 'Enter')
  await p.press('#swap', 'Enter')
  // Native select navigation keys differ on macOS. Type ahead by label,
  // then move focus to commit the choice without opening a native popup.
  const locale = p.locator('#locale')
  assert.equal(await locale.inputValue(), '')
  assert.match(await p.innerText('#list'), /English/)
  await locale.press('t')
  await locale.press('Tab')
  assert.equal(await locale.inputValue(), 'ta', 'Keyboard should select Tamil')
  assert.equal(await p.inputValue('#filter'), '', 'Status should remain All changes')
  assert.match(await p.innerText('#list'), /Tamil/)
  assert.doesNotMatch(await p.innerText('#list'), /English/)
  async function download() {
    const job = p.waitForEvent('download', { timeout: 3000 })
    await p.press('#save', 'Enter')
    return JSON.parse(await readFile(await (await job).path(), 'utf8'))
  }
  const { example, reverse, simulated, ...summary } = await download()
  assert.ok(example && reverse && !simulated)
  const cli = spawnSync(process.execPath, [
    'scripts/compare.mjs',
    'examples/after.json',
    'examples/before.json',
  ])
  assert.deepEqual(summary, JSON.parse(cli.stdout))
  const data = JSON.parse(await readFile('examples/before.json', 'utf8'))
  data.runs[0].issues[0].selector = '<img src="https://example.org/PRIVATE" onerror="alert(1)">'
  data.runs[0].issues.push(...Array(20).fill(data.runs[0].issues[0]))
  await p.setInputFiles('#before', {
    name: 'PRIVATE.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(data)),
  })
  await p.setInputFiles('#after', 'examples/after.json')
  await p.click('#compare')
  await p.waitForSelector('#result', { timeout: 3000 })
  assert.match(await p.innerText('#list'), /PRIVATE/)
  assert.equal(await p.locator('#list img').count(), 0)
  assert.equal(await p.locator('.entry').count(), 20)
  await p.click('#next')
  assert.equal(await p.locator('.entry').count(), 19)
  assert.doesNotMatch(JSON.stringify(await download()), /PRIVATE|example.org|selector|screenshot/)
  await p.setInputFiles('#before', 'package.json')
  await p.click('#compare')
  await p.waitForSelector('#error', { timeout: 3000 })
  assert.ok(await p.isHidden('#result'))
  await p.click('#clear')
  assert.equal(await p.inputValue('#after'), '')
  assert.deepEqual(requests, [url])
  assert.deepEqual(errors, [])
  assert.deepEqual(await p.evaluate(() => [localStorage.length, sessionStorage.length]), [0, 0])
  assert.deepEqual(await p.context().cookies(), [])
})
test('responsive comparison with automated accessibility checks', async (t) => {
  const p = await setup(t)
  await p.goto(url)
  await p.addScriptTag({ content: axe.source })
  await p.click('#missing')
  for (const width of [320, 768, 1440]) {
    await p.setViewportSize({ width, height: 850 })
    assert.ok(
      await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      String(width),
    )
    const issues = await p.evaluate(async () =>
      (await window.axe.run()).violations.map((v) => [v.id, v.nodes[0].target]),
    )
    assert.deepEqual(issues, [])
  }
})
test('Prism opens hosted comparison in a separate tab', async (t) => {
  const p = await setup(t)
  const server = createServer()
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  t.after(() => server.close())
  await p.goto('http://127.0.0.1:' + server.address().port)
  const opened = p.context().waitForEvent('page', { timeout: 4000 })
  await p.locator('a[href="/compare.html"]').click({ timeout: 4000 })
  const tab = await opened
  await tab.waitForSelector('#stats b', { timeout: 4000 })
  assert.match(await tab.innerText('#notice'), /4 matched/)
})

test('demo distinguishes the same counts with and without the checkout button', async (t) => {
  const p = await setup(t)
  await p.context().setOffline(true)
  await p.goto(url)
  const counts = await p.locator('#stats b').allTextContents()
  await p.press('#missing', 'Enter')
  assert.deepEqual(await p.locator('#stats b').allTextContents(), counts)
  assert.match(await p.innerText('#notice'), /simulation.*Limited evidence/)
  assert.match(await p.innerText('#bars'), /number of controls changed.*keyboard path changed/)
  const job = p.waitForEvent('download', { timeout: 5000 })
  await p.press('#save', 'Enter')
  const data = JSON.parse(await readFile(await (await job).path(), 'utf8'))
  assert.ok(data.simulated && data.limited && data.exit === 2)
  assert.doesNotMatch(JSON.stringify(data), /#action|#qty/)
  await p.press('#swap', 'Enter')
  assert.match(await p.innerText('#direction'), /After → Before/)
  await p.press('#sample', 'Enter')
  assert.match(await p.innerText('#direction'), /Before → After/)
  assert.doesNotMatch(await p.innerText('#notice'), /simulation|Limited evidence/)
  assert.equal(await p.locator('.advice').count(), 0)
  await p.click('#clear')
  assert.equal(await p.textContent('#direction'), '')
})

test('real captures of the same form with one action removed require manual review', async () => {
  const { scanSnapshot } = await import('../scripts/audit.mjs')
  const { default: engine } = await import('../public/compare.js')
  const capture = (button) =>
    scanSnapshot(
      `<!doctype html><html lang="en"><title>Order</title><main><h1>Check your order</h1><p>Review the quantity and shipping address before continuing to payment.</p><label>Quantity <input id="qty" type="number" value="1"></label>${button}</main></html>`,
      { authorized: true, baseline: false, settings: { scale: 100 } },
    )
  const a = await capture('<button id="pay">Continue to payment</button>')
  const b = await capture('')
  const { summary } = engine.compare(a, b, { sameView: true })
  assert.equal(summary.exit, 2)
  for (const reason of ['control-count', 'focus-path', 'snapshot'])
    assert.ok(summary.runs[0].reasons.includes(reason), reason)
})
