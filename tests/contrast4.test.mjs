import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { analyze } from '../analysis.mjs'
import { browserPath } from '../browser.mjs'
let browser
before(async () => {
  browser = await chromium.launch({ executablePath: browserPath() })
})
after(() => browser.close())
async function check(t, html) {
  const page = await browser.newPage({ offline: true })
  t.after(() => page.close())
  await page.setContent(
    '<!doctype html><html lang="en"><title>Contrast</title><main><h1>Review</h1>' +
      html +
      '</main></html>',
  )
  return analyze(page, { layout: false, accessibility: true })
}
test('gradient contrast gives a manual threshold and one location without inventing a measured ratio', async (t) => {
  const result = await check(
    t,
    '<section style="background:linear-gradient(black,white)"><p id="small">Checkout</p><p id="large" style="font-size:24px">Continue</p></section>',
  )
  for (const [id, target] of [
    ['#small', '4.5:1'],
    ['#large', '3:1'],
  ]) {
    const issues = result.issues.filter((i) => i.selector === id && i.rule.includes('contrast'))
    assert(issues.every((i) => i.confidence === 'Manual'))
    const notes = [
      ...issues.map((i) => i.description),
      ...result.contrastNotes.filter((s) => s.includes(id)),
    ]
    assert.equal(notes.length, 1)
    assert.match(notes[0], /gradient/)
    assert(notes[0].includes(target))
    assert(!notes[0].includes('Estimated contrast'))
  }
})
test('opaque surfaces block gradient evidence while translucent panels need review', async (t) => {
  const result = await check(
    t,
    '<section style="background:linear-gradient(blue,white)"><p style="background:white" id="solid">Delivery</p><p style="background:rgba(255,255,255,.2)" id="clear">Payment</p></section>',
  )
  const notes = result.contrastNotes.join(' ')
  assert(!notes.includes('#solid'))
  assert(
    notes.includes('#clear') ||
      result.issues.some((i) => i.selector === '#clear' && i.description.includes('gradient')),
  )
})
test('manual warnings point to filtered labels without leaking page text or overwhelming a report', async (t) => {
  const result = await check(
    t,
    Array.from(
      { length: 10 },
      (_, i) => '<p id="label' + i + '" style="filter:blur(1px)">Sensitive text</p>',
    ).join(''),
  )
  assert.equal(result.contrastNotes.length, 7)
  assert.match(result.contrastNotes[0], /#label0.*Filter/)
  assert.match(result.contrastNotes.at(-1), /4 more/)
  assert(!result.contrastNotes.join(' ').includes('Sensitive text'))
})
