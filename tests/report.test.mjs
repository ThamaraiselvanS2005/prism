import { before, after, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import axe from 'axe-core'

let browser
before(async () => {
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH })
})
after(async () => browser?.close())

const unsafe = '</script><script>window.untrusted=true</script>'
const issue = (selector) => ({
  selector,
  rule: 'example',
  category: 'Layout',
  severity: 'High',
  confidence: 'Potential',
  title: unsafe,
  description: '  =2+2',
  fix: 'Allow wrapping',
  rect: { x: 20, y: 800, width: 70, height: 35 },
})
async function fixture(t) {
  const p = await browser.newPage({ viewport: { width: 320, height: 700 } })
  t.after(() => p.close())
  p.setDefaultTimeout(4000)
  await p.setContent('<!doctype html><html lang="en"><title>Report</title><main></main></html>')
  await p.addScriptTag({ path: 'public/report.js' })
  await p.evaluate(
    (css) => {
      const style = document.createElement('style')
      style.id = 'prism-report'
      style.textContent = css
      document.head.append(style)
    },
    await readFile('public/report.css', 'utf8'),
  )
  const common = {
    lang: 'ta',
    source: 'snapshot',
    width: 360,
    height: 800,
    passed: 3,
    failed: 1,
    review: 1,
    screenshot: await p.evaluate(() => {
      const c = document.createElement('canvas')
      c.width = 360
      c.height = 1150
      return c.toDataURL()
    }),
    focusOrder: [
      {
        selector: '#covered',
        direction: 'Tab',
        obscured: true,
        rect: { x: 30, y: 50, width: 90, height: 40 },
      },
    ],
    settings: { accessibility: true, keyboard: true, layout: true },
  }
  const runs = [
    { ...common, variant: 'Original', issues: [issue('#old'), issue('#both')] },
    {
      ...common,
      variant: 'Adjusted',
      issues: [issue('#both'), issue('#new')],
      settings: { ...common.settings, scale: 200 },
    },
    { ...common, status: 'Unsupported page', error: 'Loading shell', issues: [] },
    { ...common, status: 'Partially rendered', warnings: ['Missing styles'], issues: [] },
  ]
  await p.evaluate(
    (runs) => showReport(document.querySelector('main'), { planned: 5, cancelled: true, runs }),
    runs,
  )
  return p
}
async function exportFile(page, type) {
  const wait = page.waitForEvent('download')
  await page.getByText('Export ' + type).click()
  return readFile(await (await wait).path(), 'utf8')
}
test('report groups occurrences, compares changes and keeps incomplete screenshots inspectable', async (t) => {
  const p = await fixture(t)
  assert.match(await p.innerText('.r-errors'), /Cancelled.*1 run has/s)
  assert.match(await p.innerText('.r-errors'), /Missing styles/)
  await p.selectOption('select[aria-label="Group findings"]', '1')
  assert.equal(await p.locator('.r-list button').count(), 3)
  await p.locator('.r-list button').filter({ hasText: '2 occurrences' }).click()
  await p.selectOption('select[aria-label="Occurrence"]', '1')
  assert.match(await p.innerText('.r-detail'), /Adjusted/)
  await p.getByText('Changes', { exact: true }).click()
  for (const status of ['New', 'Existing', 'No longer flagged'])
    assert((await p.innerText('.r-diff')).includes(status + ' · 1'))
  await p.locator('.r-change summary').first().click()
  await p.waitForSelector('.r-change .r-mark')
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await p.evaluate(axe.source)
  assert.deepEqual(
    await p.evaluate(async () => (await axe.run()).violations.map((v) => [v.id, v.nodes[0].target])),
    [],
  )
  await p.getByText('Screens', { exact: true }).click()
  await p.selectOption('select[aria-label="Screen 1"]', '2')
  assert.match(await p.innerText('.r-compare'), /Unsupported page/)
  await p.locator('.r-focus summary').first().click()
  assert.match(await p.innerText('.r-compare'), /#covered/)
  await p.locator('.r-focus button').first().click()
  await p.waitForSelector('section.r-compare .r-mark')
})
test('offline HTML escapes page text, CSV guards formulas, exports can omit screenshot bytes', async (t) => {
  const p = await fixture(t)
  const data = JSON.parse(await exportFile(p, 'JSON'))
  assert.equal(data.statistics.uniqueIssues, 3)
  assert.equal(data.statistics.occurrences, 4)
  assert.equal(data.statistics.skipped, 1)
  assert.equal(data.statistics.unsupported, 1)
  assert.equal(data.changes[0].rows.length, 3)
  const html = await exportFile(p, 'HTML')
  assert(!html.includes(unsafe))
  const offline = await browser.newPage()
  t.after(() => offline.close())
  await offline.setContent(html)
  await offline.waitForSelector('.r-mark', { timeout: 4000 })
  assert.equal(await offline.innerText('.r-detail h2'), unsafe)
  assert.equal(await offline.evaluate(() => window.untrusted), undefined)
  const csv = await exportFile(offline, 'CSV')
  assert(csv.includes('"\'  =2+2"'))
  assert(csv.includes('Loading shell'))
  await p.check('.r-downloads input')
  for (const format of ['HTML', 'JSON'])
    assert(!(await exportFile(p, format)).includes('data:image/png;base64,'))
})
