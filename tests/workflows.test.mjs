import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import { createServer } from '../server.mjs'
import { snapshot } from '../scripts/snapshot.mjs'
import { execute, plan } from '../runner.mjs'
async function ui(t) {
  const server = createServer().listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  const b = await chromium.launch({ executablePath: process.env.CHROME_PATH })
  t.after(() => b.close())
  const p = await b.newPage({ viewport: { width: 390, height: 844 } })
  p.setDefaultTimeout(18000)
  await p.goto('http://127.0.0.1:' + server.address().port)
  return p
}
async function download(p) {
  const wait = p.waitForEvent('download')
  await p.getByText('Export JSON', { exact: true }).click()
  return JSON.parse(await readFile(await (await wait).path(), 'utf8'))
}
test('compare private nested dictionaries in the browser and clear them on close', async (t) => {
  const p = await ui(t)
  let posted = false
  p.on('request', (r) => {
    if (r.method() === 'POST') posted = true
  })
  await p.click('#catalogBtn')
  await p.setInputFiles('#sourceJson', 'examples/en.json')
  await p.setInputFiles('#targetJson', 'examples/de.json')
  await p.click('#compareJson')
  await p.waitForSelector('#jsonList li')
  assert.equal(await p.locator('#jsonList li').count(), 3)
  assert.match(await p.innerText('#jsonList'), /placeholder/)
  assert.match(await p.innerText('#jsonList'), /identical/)
  assert.match(await p.innerText('#jsonList'), /Empty/)
  assert.equal(
    await p.evaluate(() => compareDictionaries({ '<img>': { 'x.y': 'Title' } }, {}).items[0].reason),
    'Missing key',
  )
  assert.equal(
    await p.evaluate(
      () =>
        compareDictionaries(
          { id: 'a', url: 'https://example.org', brand: 'Prism' },
          { id: 'a', url: 'https://example.org', brand: 'Prism' },
        ).items.length,
    ),
    0,
  )
  await p.click('#closeJson')
  await p.waitForFunction(() => !document.querySelector('#sourceJson').value)
  assert(!posted)
})
test('React-rendered Tamil order snapshot shows a new clipping finding under enlarged text', async (t) => {
  const p = await ui(t)
  await p.getByText('HTML file', { exact: true }).click()
  await p.setInputFiles('#htmlFile', 'examples/react-orders-ta.html')
  await p.check('#filePermission')
  await p.selectOption('#expected', 'ta')
  await p.selectOption('#scale', '200')
  await p.check('#baseline')
  await p.check('#keyboard')
  await p.click('#run')
  await p.waitForSelector('#report h1')
  const data = await download(p)
  assert.equal(data.runs.length, 2)
  assert(data.runs.every((r) => r.language === 'ta' && r.status === 'Completed with limitations'))
  assert(
    data.changes[0].rows.some(
      (r) => r.change === 'New' && r.rule === 'text-clip' && r.selector === '#pay',
    ),
    JSON.stringify(data.changes),
  )
  assert(data.runs[0].focusOrder.some((f) => f.selector === '#pay'))
  assert(!JSON.stringify(data).includes('<div id="root">'))
})
test('snapshot helper strips test controls, embeds styles and renders Prism itself offline', async (t) => {
  const p = await ui(t)
  await p.evaluate(() =>
    document.body.insertAdjacentHTML(
      'beforeend',
      '<input type="password" value="PRIVATE_VALUE"><span data-prism-private>PRIVATE_VALUE</span>',
    ),
  )
  const html = await snapshot(p)
  assert(!html.includes('PRIVATE_VALUE'))
  assert(!html.includes('<script'))
  assert(html.includes('<style>'))
  const jobs = plan({
    source: 'snapshot',
    authorized: true,
    html,
    languages: ['en'],
    devices: [[390, 844]],
    settings: {
      accessibility: true,
      layout: true,
      spacing: false,
      rtl: false,
      expansion: 0,
      scale: 100,
    },
  })
  let result
  await execute(jobs, new AbortController().signal, (e) => {
    if (e.run) result = e.run
  })
  assert.equal(result.status, 'Completed with limitations')
  assert(result.screenshot)
  assert(!result.issues.some((i) => i.rule === 'page-width'))
})
test('stop after a completed dynamic example, preserve its report, then retest', async (t) => {
  const p = await ui(t)
  await p.selectOption('#scenario', 'store')
  await p.check('#keyboard')
  await p.selectOption('#scale', '200')
  await p.check('#baseline')
  await p.click('#run')
  await p.waitForFunction(() => document.querySelector('progress').value === 1)
  await p.click('#cancel')
  await p.waitForSelector('#report h1')
  const data = await download(p)
  assert(data.cancelled && data.runs.length >= 1 && data.statistics.skipped > 0)
  await p.waitForTimeout(500)
  await p.click('#again')
  // The retest scans all four states. Keep the shorter timeout for ordinary UI steps.
  await p.waitForSelector('#report h1', { timeout: 60000 })
  const complete = await download(p)
  assert.equal(complete.statistics.analyzed, 4)
  assert.equal(complete.statistics.skipped, 0)
  assert(complete.changes[0].rows.some((r) => r.rule === 'text-clip' && r.change === 'New'))
})

test('font sampling counts actual rendering without exposing fonts or page text', async (t) => {
  const { sampleFonts } = await import('../fonts.mjs')
  const p = await ui(t)
  await p.setContent('<main><p lang="ta">வணக்கம்</p><button>Continue</button><p hidden>Hidden</p></main>')
  const result = await sampleFonts(p)
  assert.equal(result?.sampled, 2)
  assert(Object.values(result).every(value=>Number.isInteger(value)&&value>=0&&value<=result.sampled))
  assert.deepEqual(Object.keys(result).sort(), ['mismatches', 'multiple', 'sampled', 'web'])
  assert(!JSON.stringify(result).includes('Continue'))
})
