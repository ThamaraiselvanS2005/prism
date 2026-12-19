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
  await p.press('#locale', 'End')
  await p.press('#filter', 'Home')
  assert.match(await p.innerText('#list'), /Tamil/)
  assert.doesNotMatch(await p.innerText('#list'), /English/)
  async function download() {
    const job = p.waitForEvent('download', { timeout: 3000 })
    await p.press('#save', 'Enter')
    return JSON.parse(await readFile(await (await job).path(), 'utf8'))
  }
  const { example, reverse, ...summary } = await download()
  assert.ok(example && reverse)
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
