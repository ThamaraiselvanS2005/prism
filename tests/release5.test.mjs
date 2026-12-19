import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { scanSnapshot } from '../scripts/audit.mjs'
import { runBatch } from '../batch.mjs'
import { chromium } from 'playwright'
import { browserPath } from '../browser.mjs'
const payload = {
  source: 'demo',
  languages: ['ta', 'de'],
  devices: [[360, 800]],
  settings: {
    layout: true,
    accessibility: false,
    scale: 100,
    spacing: false,
    expansion: 0,
    rtl: false,
  },
}
test('a cancelled subprocess and a rejected request release the next batch', async () => {
  const first = new AbortController()
  let n = 0
  await runBatch(payload, first.signal, (e) => {
    if (e.run) {
      n++
      first.abort()
    }
  })
  assert.equal(n, 1)
  await assert.rejects(
    runBatch({ ...payload, source: 'invalid' }, new AbortController().signal, () => {}),
    /stopped early/,
  )
  const runs = []
  await runBatch(payload, new AbortController().signal, (e) => {
    if (e.run) runs.push(e.run)
  })
  assert.deepEqual(
    runs.map((r) => r.status),
    ['Completed', 'Completed'],
  )
})
test('new captured states replay in the correct locale and retain expanded controls', async () => {
  for (const [kind, lang] of [
    ['angular', 'ta'],
    ['next', 'ar'],
  ]) {
    const html = await readFile(
      new URL('../examples/' + kind + '-' + lang + '.html', import.meta.url),
      'utf8',
    )
    assert.match(html, /aria-expanded="true"/)
    assert.doesNotMatch(html, /<script\b/i)
    const { runs } = await scanSnapshot(html, { authorized: true, lang })
    assert.equal(runs.length, 2)
    for (const r of runs) {
      assert.equal(r.status, 'Completed with limitations')
      assert.equal(r.language, lang)
      assert(r.screenshot?.startsWith('data:image/jpeg'))
      assert(r.focusOrder.length >= 3)
      assert(!r.contentChanged)
    }
  }
})
test('the corrected Tamil dashboard label fits at double size with spacing', async () => {
  const outcomes = []
  await runBatch(
    {
      ...payload,
      source: 'lab-fixed',
      scenario: 'dashboard',
      languages: ['ta'],
      settings: { ...payload.settings, spacing: true, scale: 200 },
    },
    new AbortController().signal,
    (e) => {
      if (e.run) outcomes.push(e.run)
    },
  )
  assert.equal(outcomes[0].status, 'Completed')
  assert.equal(outcomes[0].issues.length, 0)
})
test('packaged HTML report is self-contained and responsive at phone and desktop sizes', async (t) => {
  const browser = await chromium.launch({ executablePath: browserPath(), chromiumSandbox: true })
  t.after(() => browser.close())
  const page = await browser.newPage({ offline: true })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push('remote request')
  })
  await page.goto(new URL('../docs/Prism-Report.html', import.meta.url).href)
  const data = JSON.parse(await readFile(new URL('../docs/Prism-Report.json', import.meta.url)))
  assert.equal(data.version, JSON.parse(await readFile('package.json')).version)
  assert.equal(await page.locator('.r-list button').count(), data.statistics.occurrences)
  for (const width of [320, 360, 768, 1366]) {
    await page.setViewportSize({ width, height: 820 })
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width)
  }
  assert.deepEqual(errors, [])
})

test('capture recipe saves a replay file and private reports outside tracked source', async (t) => {
  const { captureView } = await import('../examples/capture.mjs')
  const { rm } = await import('node:fs/promises')
  const { dirname, join } = await import('node:path')
  const b = await chromium.launch({ executablePath: browserPath(), chromiumSandbox: true })
  t.after(() => b.close())
  const p = await b.newPage({ offline: true, viewport: { width: 360, height: 800 } })
  await p.setContent(
    '<!doctype html><html lang="de"><title>Test</title><main><button id="ready">Proceed to secure checkout</button></main></html>',
  )
  const result = await captureView(p, { lang: 'de', authorized: true, ready: '#ready' })
  const parent = dirname(result.folder)
  t.after(() => rm(parent, { recursive: true, force: true }))
  assert.equal(result.status.length, 2)
  assert.equal(result.comparison.differentPixels, 0)
  assert.match(await readFile(join(parent, 'view.html'), 'utf8'), /Proceed to secure/)
  const report = await readFile(join(result.folder, 'report.json'), 'utf8')
  assert.doesNotMatch(report, /Proceed to secure|#ready|data:image/)
  assert.equal(JSON.parse(report).statistics.occurrences, 2)
})
