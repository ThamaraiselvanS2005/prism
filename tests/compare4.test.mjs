import { test, before, after } from 'node:test'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
let browser
before(async () => (browser = await chromium.launch({ executablePath: process.env.CHROME_PATH })))
after(() => browser?.close())
const issue = (selector, rect) => ({
  selector,
  rect,
  rule: 'text-clip',
  category: 'Layout',
  title: 'Clipping',
  severity: 'High',
  confidence: 'Potential',
  description: 'Check text',
  fix: 'Allow wrapping',
})
async function fixture(t) {
  const p = await browser.newPage({ viewport: { width: 360, height: 820 } })
  t.after(() => p.close())
  p.setDefaultTimeout(4000)
  await p.setContent('<!DOCTYPE html><html lang="en"><title>Verification</title><main></main></html>')
  await p.addScriptTag({ path: 'public/report.js' })
  await p.addStyleTag({ path: 'public/report.css' })
  return p
}
async function draw(p, original, adjusted, extra = {}, screenshot) {
  const base = {
    lang: 'en',
    source: 'web',
    url: 'https://example.org',
    settings: { layout: true },
    width: 800,
    height: 600,
    passed: 1,
    failed: 0,
    review: 0,
    status: 'Completed',
    screenshot,
  }
  const runs = [
    { ...base, variant: 'Original', issues: original },
    { ...base, variant: 'Adjusted', issues: adjusted, ...extra },
  ]
  await p.evaluate((runs) => showReport(document.querySelector('main'), { runs }), runs)
}
async function save(p, format) {
  const wait = p.waitForEvent('download')
  await p.getByText('Export ' + format).click()
  return readFile(await (await wait).path(), 'utf8')
}
test('renamed selectors and equal-sized content changes warn in the UI and exports', async (t) => {
  const p = await fixture(t)
  await draw(p, [issue('#old')], [issue('#renamed')], { contentChanged: true })
  await p.getByText('Changes', { exact: true }).click()
  assert.match(await p.innerText('.r-diff'), /Visible text or control identity changed/)
  assert.match(await p.innerText('.r-diff'), /renamed or reordered/)
  await p.check('.r-private')
  const data = JSON.parse(await save(p, 'JSON'))
  assert(data.changes[0].limited)
  assert(data.changes[0].rows.every((r) => r.possibleSelectorChange))
  assert(!JSON.stringify(data).includes('#renamed'))
  assert.match(await save(p, 'CSV'), /renamed or reordered/)
})
test('disappearing controls and empty adjusted runs keep uncertainty in CSV', async (t) => {
  const p = await fixture(t)
  await draw(p, [issue('#delete')], [])
  const csv = await save(p, 'CSV')
  assert(
    csv
      .trim()
      .split('\n')
      .slice(1)
      .every((row) => row.includes('still present and visible')),
  )
})
test('overlay tracks transformed, sticky and clipped boxes through zoom and responsive resize', async (t) => {
  const p = await fixture(t)
  const source = await browser.newPage({ viewport: { width: 800, height: 600 } })
  t.after(() => source.close())
  await source.setContent(
    '<style>body{margin:0;height:1800px}header{position:sticky;top:0;width:100px;height:45px;background:blue}button{position:absolute;top:1400px;left:-10px;width:140px;height:70px;transform:translateY(30px);background:red}</style><header>Top</header><button>Save</button>',
  )
  const screenshot =
    'data:image/png;base64,' + (await source.screenshot({ fullPage: true })).toString('base64')
  const rect = await source.locator('button').boundingBox()
  const header = await source.locator('header').boundingBox()
  await draw(p, [issue('button', rect), issue('header', header)], [], {}, screenshot)
  async function check(selector, box) {
    await p.waitForFunction(
      ({ selector, box }) => {
        const mark = document.querySelector(selector + ' .r-mark')
        if (!mark) return false
        const r = mark.getBoundingClientRect(),
          img = mark.previousElementSibling.getBoundingClientRect()
        return (
          Math.abs(r.left - img.left - (Math.max(box.x, 0) * img.width) / 800) < 1 &&
          Math.abs(r.top - img.top - (box.y * img.height) / 1800) < 1 &&
          Math.abs(r.width - ((box.width + Math.min(box.x, 0)) * img.width) / 800) < 1 &&
          Math.abs(r.height - (box.height * img.height) / 1800) < 1
        )
      },
      { selector, box },
    )
  }
  await check('.r-detail', rect)
  assert.match(await p.innerText('.r-detail'), /Only the visible portion/)
  await p.locator('.r-detail .r-shot').click()
  await check('.r-zoom', rect)
  await p.getByText('Fit width', { exact: true }).click()
  await check('.r-zoom', rect)
  await p.getByText('Close', { exact: true }).click()
  await p.setViewportSize({ width: 1366, height: 820 })
  await check('.r-detail', rect)
  await p.locator('.r-list button').last().click()
  await check('.r-detail', header)
})
