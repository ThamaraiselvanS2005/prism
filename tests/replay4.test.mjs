import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { chromium } from 'playwright'
import { createServer } from '../server.mjs'
import { browserPath } from '../browser.mjs'
import { snapshot } from '../scripts/snapshot.mjs'
import { verifyReplay } from '../scripts/fidelity.mjs'
async function context(t) {
  const b = await chromium.launch({ executablePath: browserPath(), chromiumSandbox: true })
  t.after(() => b.close())
  return b.newPage({ viewport: { width: 360, height: 800 } })
}
test('synthetic choices reproduce visual state without saving form values or a reference image', async (t) => {
  const p = await context(t)
  await p.setContent(
    '<!doctype html><html lang="en"><title>Review</title><style>label{display:block;height:90px}label:has(:checked){background:blue;color:white}</style><main><label><input type="checkbox" value="sensitive">Choose a plan</label><select><option>One</option><option>Two</option></select></main></html>',
  )
  await p.check('input')
  await p.selectOption('select', { index: 1 })
  await p.mouse.move(340, 750)
  await p.evaluate(() => document.activeElement.blur())
  await assert.rejects(verifyReplay(p), /permission/)
  assert.doesNotMatch(await snapshot(p), /sensitive| checked| selected/)
  const selected = await snapshot(p, { syntheticChoices: true })
  assert.match(selected, / checked/)
  assert.match(selected, / selected/)
  assert.doesNotMatch(selected, /sensitive/)
  const a = await verifyReplay(p, { authorized: true })
  const b = await verifyReplay(p, { authorized: true, syntheticChoices: true })
  assert.ok(a.differentPixels > 10000)
  assert.equal(b.differentPixels, 0)
  assert.doesNotMatch(JSON.stringify(b), /data:image|sensitive|Choose a plan/)
  await p.locator('main').evaluate((el) => el.setAttribute('data-prism-private', ''))
  await assert.rejects(verifyReplay(p, { authorized: true }), /private/)
})
test('invalid address and broken UTF-8 stay local with actionable guidance and keyboard focus', async (t) => {
  const s = createServer().listen(0, '127.0.0.1')
  await once(s, 'listening')
  t.after(() => s.close())
  const p = await context(t)
  let posts = 0
  p.on('request', (req) => {
    if (req.method() === 'POST') posts++
  })
  await p.goto('http://127.0.0.1:' + s.address().port)
  await p.check('[value=web]')
  await p.fill('#url', 'http://localhost')
  await p.click('#run')
  assert.match(await p.innerText('#warning'), /HTML file/)
  assert.equal(await p.evaluate(() => document.activeElement.id), 'warning')
  await p.check('[value=snapshot]')
  await p.setInputFiles('#htmlFile', {
    name: 'sample.html',
    mimeType: 'text/html',
    buffer: Buffer.from([255, 240]),
  })
  await p.check('#filePermission')
  await p.click('#run')
  await p.waitForFunction(() => document.querySelector('#warning').textContent.includes('UTF-8'))
  assert.equal(posts, 0)
})
