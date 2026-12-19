import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { browserPath } from '../browser.mjs'
import { sampleFonts } from '../fonts.mjs'
import { analyze } from '../analysis.mjs'
import { keyboard } from '../keyboard.mjs'
let browser
before(async () => {
  browser = await chromium.launch({ executablePath: browserPath() })
})
after(async () => browser?.close())
async function setup(t, body) {
  const p = await browser.newPage({ viewport: { width: 360, height: 800 }, offline: true })
  t.after(() => p.close())
  await p.setContent(
    '<!doctype html><html lang="en"><title>Check</title><main>' + body + '</main></html>',
  )
  return p
}
test('font budget prioritizes later Indic and Arabic samples over repeated Latin variants', async (t) => {
  const p = await setup(
    t,
    Array.from(
      { length: 34 },
      (_, i) => '<p style="font-family:system-ui,Font' + i + '">Label</p>',
    ).join('') +
      ['மாற்றங்களைச் சேமிக்கவும்', 'إعدادات الحساب', 'शुल्क', 'തുക', 'ధర', 'ಬೆಲೆ']
        .map((v) => '<p style="font-family:MissingTestFace,sans-serif">' + v + '</p>')
        .join(''),
  )
  await assert.rejects(sampleFonts(p, 100), /Choose/)
  for (const n of [8, 16, 32]) {
    const summary = await sampleFonts(p, n)
    assert.equal(summary.sampled, n)
    assert.equal(summary.mismatches, 6)
    assert.ok(Object.values(summary).every(Number.isInteger))
  }
})
test('Indic, Arabic, emoji and combined marks survive expansion at the boundary', async (t) => {
  const clusters = ['கி', 'कि', 'കി', 'కి', 'ಕಿ', 'عَ', '👩🏾‍💻', 'é']
  const p = await setup(t, clusters.map((c) => '<p>' + c + 'Z</p>').join(''))
  await analyze(p, { layout: true, expansion: 50, spacing: true })
  assert.deepEqual(
    await p.locator('p').allTextContents(),
    clusters.map((c) => c + 'Z' + c),
  )
})
test('a clipped native choice is distinguished from a listbox and an intentionally cropped thumbnail', async (t) => {
  const p = await setup(
    t,
    '<select id="small" style="width:50px"><option>அனைத்துத் திட்டங்களும்</option></select><select multiple style="width:50px"><option id="long" selected>Subscription options</option></select><a href="#" style="overflow:hidden;display:block;width:90px">Sale<img style="width:240px;height:40px;display:block" alt=""></a>',
  )
  const { issues } = await analyze(p, { layout: true })
  assert.deepEqual(
    issues.map((i) => [i.rule, i.selector]),
    [
      ['select-fit', '#small'],
      ['text-overflow', '#long'],
    ],
  )
})
test('semantic checks separate heading advice from axe evidence and ignore hidden headings', async (t) => {
  const p = await setup(
    t,
    '<h1>Account</h1><h2 hidden>Hidden</h2><h3>Payment</h3><img src="data:,"><button></button><a href="#address"></a><input id="address"><button aria-expanded="sometimes">Expand</button>',
  )
  const { issues } = await analyze(p, { accessibility: true })
  for (const rule of [
    'heading-sequence',
    'image-alt',
    'button-name',
    'link-name',
    'label',
    'aria-valid-attr-value',
  ])
    assert(
      issues.some((i) => i.rule === rule),
      rule,
    )
  assert.equal(issues.find((i) => i.rule === 'heading-sequence').confidence, 'Potential')
})
test('unreachable standalone sliders get a warning while roving radio groups require arrow review', async (t) => {
  const p = await setup(
    t,
    '<div id="amount" role="slider" aria-label="Amount">5</div><div role="radiogroup"><div role="radio" tabindex="0">A</div><div role="radio" tabindex="-1">B</div></div>',
  )
  const { issues, keyboardNotes } = await keyboard(p)
  assert.deepEqual(
    issues.filter((i) => i.rule === 'tab-excluded').map((i) => i.selector),
    ['#amount'],
  )
  assert(keyboardNotes.some((v) => v.includes('arrow-key movement')))
})
