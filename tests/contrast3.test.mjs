import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { analyze } from '../analysis.mjs'
import { sampleFonts } from '../fonts.mjs'
let browser
before(async () => {
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH })
})
after(() => browser.close())
async function examine(t, body) {
  const page = await browser.newPage()
  t.after(() => page.close())
  await page.setContent(
    '<!doctype html><html lang="ta"><title>Test</title><main><h1>மாற்றங்களைச் சேமிக்கவும்</h1>' +
      body +
      '</main></html>',
  )
  const result = await analyze(page, { layout: false, accessibility: true })
  return { page, result, contrast: result.issues.filter((i) => i.rule.includes('contrast')) }
}
test('opacity and translucent backgrounds on nested Tamil and Arabic labels are reviewable once', async (t) => {
  const { contrast } = await examine(
    t,
    '<div style="background:white"><div style="opacity:.2"><span id="ta" style="color:black">அறிவிப்புகள்</span></div><label lang="ar" dir="rtl" id="ar" style="background:rgba(0,0,0,.1);color:#bbb">متابعة الدفع</label></div>',
  )
  for (const selector of ['#ta', '#ar'])
    assert.equal(contrast.filter((i) => i.selector === selector).length, 1, JSON.stringify(contrast))
})
test('dark surfaces and disabled controls avoid secondary flags, gradients are for review', async (t) => {
  const { contrast, result } = await examine(
    t,
    '<div style="background:#141414;color:white"><p id="dark">அமைப்புகள்</p><button disabled style="color:#ddd">உங்கள் கணக்கை உருவாக்கவும்</button></div><p id="grad" style="background:linear-gradient(blue,orange)">மாற்றங்கள்</p>',
  )
  assert(!contrast.some((i) => i.selector === '#dark' || i.rule === 'solid-contrast'))
  assert(
    result.contrastNotes.length ||
      contrast.some((i) => i.selector === '#grad' && i.confidence === 'Manual'),
  )
})
test('font sampling records likely family substitutions without exposing family names', async (t) => {
  const { page } = await examine(t, '<p style="font-family:PrismMissingFace123,serif">அறிவிப்புகள்</p>')
  const summary = await sampleFonts(page)
  assert(summary.mismatches >= 1)
  assert(!JSON.stringify(summary).includes('PrismMissingFace'))
})
