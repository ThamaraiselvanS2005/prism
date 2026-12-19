import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { readFile } from 'node:fs/promises'
import axe from 'axe-core'

let browser
before(async () => {
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH })
})
after(async () => browser?.close())

async function fixture(t) {
  const p = await browser.newPage()
  t.after(() => p.close())
  p.setDefaultTimeout(5000)
  await p.setContent('<!doctype html><html lang="en"><title>Test report</title><main></main></html>')
  await p.addScriptTag({ path: 'public/report.js' })
  const style = await p.addStyleTag({ path: 'public/report.css' })
  await style.evaluate((el) => (el.id = 'prism-report'))
  const sample = await p.evaluate(() => document.createElement('canvas').toDataURL())
  const settings = { layout: true, keyboard: true, accessibility: true, focusLimit: 32, scale: 100 }
  const issue = (selector) => ({
    selector,
    rule: 'text-clip',
    title: 'Clipped sample',
    severity: 'High',
    confidence: 'Potential',
    category: 'Layout',
    description: 'PRIVATE description',
    fix: 'Check PRIVATE label',
  })
  const common = {
    url: 'https://example.org/PRIVATE',
    source: 'web',
    lang: 'ta',
    language: 'ta',
    width: 360,
    height: 800,
    screenshot: sample,
    settings,
    elapsedMs: 400,
    contrastNotes: ['PRIVATE contrast uncertainty'],
    keyboardNotes: ['PRIVATE traversal note'],
    fontSample: { sampled: 4, multiple: 2, web: 1, mismatches: 2 },
    focusOrder: [{ selector: '#PRIVATE', direction: 'Tab' }],
    passed: 5,
    failed: 1,
    review: 1,
  }
  const runs = [
    {
      ...common,
      variant: 'Original',
      structure: { controls: 3, elements: 40, textLength: 100 },
      issues: [issue('#PRIVATE'), issue('#both')],
    },
    {
      ...common,
      variant: 'Adjusted',
      focusOrder: [],
      settings: { ...settings, scale: 200 },
      status: 'Partially rendered',
      warnings: ['PRIVATE missing content'],
      structure: { controls: 1, elements: 14, textLength: 75 },
      issues: [issue('#both'), issue('#new')],
    },
  ]
  await p.evaluate((runs) => showReport(document.querySelector('main'), { runs, planned: 2 }), runs)
  return p
}
async function download(p, kind) {
  const wait = p.waitForEvent('download')
  await p.getByText('Export ' + kind, { exact: true }).click()
  return readFile(await (await wait).path(), 'utf8')
}
test('incomplete comparisons show structural changes, condition and uncertainty at narrow to wide sizes', async (t) => {
  const p = await fixture(t)
  assert.match(await p.innerText('.r-batch'), /Partial results/)
  assert.match(await p.innerText('.r-errors'), /contrast uncertainty/)
  await p.getByText('Screens', { exact: true }).click()
  assert.match(await p.innerText('.r-compare'), /Possible family fallback in 2 samples/)
  assert.match(await p.innerText('.r-compare'), /Glyph coverage is unknown/)
  await p.getByText('Changes', { exact: true }).click()
  assert.match(await p.innerText('.r-diff'), /Page structure or text length changed/)
  await p.getByText('No longer flagged · 1').click()
  await p.getByText('Clipped sample · #PRIVATE', { exact: true }).click()
  await p.waitForSelector('.r-change .r-compare')
  assert.match(await p.innerText('.r-diff'), /Element continuity unverified/)
  await p.evaluate(axe.source)
  for (const width of [320, 768, 1366]) {
    await p.setViewportSize({ width, height: 800 })
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    assert.deepEqual(
      await p.evaluate(async () => (await axe.run()).violations.map((v) => [v.id, v.nodes[0].target])),
      [],
    )
  }
  const report = JSON.parse(await download(p, 'JSON'))
  assert.equal(report.changes[0].limited, true)
  assert.equal(report.changes[0].adjustments, '200% text')
  assert.equal(report.statistics.occurrences, 4)
  assert.equal(report.statistics.uniqueIssues, 3)
  assert.equal(report.statistics.passedRules, 10)
})
test('private summary removes paths, selectors, notes and image data across HTML, JSON and CSV and preserves counts', async (t) => {
  const p = await fixture(t)
  await p.check('.r-private')
  const json = await download(p, 'JSON')
  const html = await download(p, 'HTML')
  const csv = await download(p, 'CSV')
  for (const output of [json, html, csv]) {
    assert(!output.includes('PRIVATE'))
    assert(!output.includes('data:image/png;base64,'))
  }
  const data = JSON.parse(json)
  assert(data.privateSummary && data.screenshotsOmitted)
  assert.equal(data.statistics.occurrences, 4)
  assert.equal(data.statistics.uniqueIssues, 3)
  assert.equal(new Set(data.runs.flatMap((run) => run.issues.map((i) => i.selector))).size, 3)
  assert.equal(csv.trim().split('\n').length, 5)
  assert(csv.includes('"3","4","2","2","false","true"'))
  const offline = await browser.newPage()
  t.after(() => offline.close())
  await offline.setContent(html)
  assert.deepEqual(await offline.locator('.r-stats strong').allTextContents(), [
    '3',
    '4',
    '10',
    '2',
    '2',
  ])
  const second = JSON.parse(await download(offline, 'JSON'))
  assert.deepEqual(second.statistics, data.statistics)
  assert.deepEqual(second.changes, data.changes)
  await p.uncheck('.r-private')
  assert((await download(p, 'JSON')).includes('PRIVATE'))
})

test('truncated evidence and unrelated pages cannot create fake issue groups or comparisons', async (t) => {
  const p = await fixture(t)
  await p.evaluate(() => {
    const base = { lang: 'de', width: 390, height: 844, source: 'web', passed: 1, failed: 0, review: 0 }
    showReport(document.querySelector('main'), {
      runs: [
        {
          ...base,
          url: 'https://example.org/a',
          variant: 'Original',
          issues: [{ rule: 'limit', title: '43 additional findings omitted' }],
        },
        { ...base, url: 'https://example.org/b', variant: 'Adjusted', issues: [] },
      ],
    })
  })
  const data = JSON.parse(await download(p, 'JSON'))
  assert.equal(data.statistics.uniqueIssues, 0)
  assert.equal(data.statistics.occurrences, 0)
  assert.equal(data.statistics.omittedOccurrences, 43)
  assert.equal(data.changes.length, 0)
  assert.match(await p.innerText('.r-errors'), /43 additional/)
  assert.equal(data.runs[0].issues.length, 0)
  const csv = await download(p, 'CSV')
  const columns = csv
    .trim()
    .split('\n')
    .map((r) => r.split('","').length)
  assert.equal(new Set(columns).size, 1)
})
