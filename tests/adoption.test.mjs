import test from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { once } from 'node:events'
import { readFile, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer } from '../server.mjs'
import { scanState, saveReports } from '../scripts/audit.mjs'
import { browserPath } from '../browser.mjs'
test('developer capture requires authorization and saves private summaries', async (t) => {
  const b = await chromium.launch({ executablePath: browserPath() })
  t.after(() => b.close())
  const p = await b.newPage()
  await p.setContent(
    '<html lang="de"><title>Test</title><main><script>setTimeout(()=>document.querySelector("main").innerHTML="<button id=secretvalue>Save and continue</button>",40)</script></main></html>',
  )
  await p.waitForSelector('button')
  await assert.rejects(scanState(p, {}), /permission/)
  const data = await scanState(p, { authorized: true, lang: 'de' })
  assert.equal(data.runs.length, 2)
  assert.ok(data.runs.every((r) => r.issues.some((i) => i.selector === '#secretvalue')))
  const parent = await mkdtemp(join(tmpdir(), 'prism-'))
  t.after(() => rm(parent, { recursive: true, force: true }))
  const folder = await saveReports(data, { parent })
  for (const ext of ['html', 'csv', 'json'])
    assert.doesNotMatch(
      await readFile(join(folder, 'report.' + ext), 'utf8'),
      /secretvalue|Save and continue|data:image\/jpeg;base64,\/9j/,
    )
})
test('preset, keyboard depth, progress, responsive workspace and reset', async (t) => {
  const s = createServer().listen(0, '127.0.0.1')
  await once(s, 'listening')
  t.after(() => s.close())
  const b = await chromium.launch({ executablePath: browserPath() })
  t.after(() => b.close())
  const p = await b.newPage()
  await p.goto('http://127.0.0.1:' + s.address().port)
  async function widths(stage) {
    for (const width of [360, 768, 1366]) {
      await p.setViewportSize({ width, height: 850 })
      if (process.env.PRISM_PROOF) await p.screenshot({ path: '/tmp/' + stage + width + '.png' })
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), width)
    }
  }
  await widths('setup')
  await p.click('#preset')
  await p.selectOption('#focusLimit', '8')
  await p.click('#run')
  await p.waitForSelector('#report h1')
  assert.equal(await p.locator('#runLog li').count(), 4)
  await widths('dashboard')
  await p.click('#help')
  await p.click('#clearAll')
  assert.equal(await p.locator('#report').innerText(), '')
  assert.equal(await p.inputValue('#scenario'), 'booking')
})
