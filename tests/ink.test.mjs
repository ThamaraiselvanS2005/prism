import { before, after, test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { browserPath } from '../browser.mjs'
import { analyze } from '../analysis.mjs'

const label = 'பணம் செலுத்தத் தொடரவும்'
let browser
before(async () => {
  browser = await chromium.launch({ executablePath: browserPath() })
})
after(async () => browser?.close())

async function scan(t, html, settings = {}) {
  const page = await browser.newPage({ offline: true })
  t.after(() => page.close())
  await page.setContent(`<!doctype html><html lang="ta"><title>Ink</title>
    <style>.label{display:block;width:232px;font:32px/.7 sans-serif;
      padding:0;border:0;overflow:hidden;overflow-wrap:anywhere}</style>
    <body>${html}</body></html>`)
  const result = await analyze(page, { layout: true, accessibility: false, ...settings })
  const ink = result.issues.filter((i) => i.rule === 'glyph-clip')
  return { page, ink, result }
}

test('Tamil checkout fits horizontally but ink can cross the first or last line', async (t) => {
  const { page, ink, result } = await scan(t, `<button class="label" id="pay">${label}</button>`)
  assert.equal(await page.locator('#pay').evaluate((e) => e.scrollWidth - e.clientWidth), 0)
  assert.equal(ink.length, 1)
  assert.equal(ink[0].selector, '#pay')
  assert.equal(ink[0].confidence, 'Potential')
  assert.equal(ink[0].severity, 'Needs review')
  assert.match(ink[0].description, /top.*px.*bottom.*px/)
  assert.ok(!result.issues.some((i) => i.rule === 'tight-script-lines'))
  assert.ok(!JSON.stringify(ink).includes(label))
  assert.ok(result.review > 0)
})

test('normal wrapping, padding, visible ink and scroll containers avoid glyph warnings', async (t) => {
  const styles = [
    'line-height:1.6',
    'padding-block:36px',
    'overflow:visible',
    'overflow:auto',
    'overflow:clip;overflow-clip-margin:40px',
    'display:none',
  ]
  const { ink } = await scan(
    t,
    styles.map((style) => `<div class="label" style="${style}">${label}</div>`).join(''),
  )
  assert.deepEqual(ink, [])
})

test('a clipping ancestor counts, even when the leaf permits visible overflow', async (t) => {
  const { ink } = await scan(
    t,
    `<div style="overflow:clip"><span class="label" id="child"
    style="overflow:visible">${label}</span></div>`,
  )
  assert.deepEqual(
    ink.map((i) => i.selector),
    ['#child'],
  )
})

test('a tall middle line is not mistaken for a clipped outer line', async (t) => {
  const { ink } = await scan(
    t,
    `<div class="label" style="white-space:pre;line-height:.9;padding:8px">x\nம்\nx</div>`,
  )
  assert.deepEqual(ink, [])
})

test('respect disabled layout, hidden labels and unsupported vertical writing', async (t) => {
  const html = `<div class="label">${label}</div>`
  assert.deepEqual((await scan(t, html, { layout: false })).ink, [])
  assert.deepEqual(
    (
      await scan(
        t,
        `<div aria-hidden="true">${html}</div>
    <div class="label" style="writing-mode:vertical-rl">${label}</div>`,
      )
    ).ink,
    [],
  )
})

test('the live demo fixture clips visible pixels only after tightening the wrapping control', async (t) => {
  const p = await browser.newPage({ offline: true })
  t.after(() => p.close())
  await p.goto(new URL('../docs/index.html#lang=ta&scale=200&width=232', import.meta.url).href)
  const element = p.locator('#fixed')
  const detect = async () =>
    (await analyze(p, { layout: true })).issues.filter(
      (issue) => issue.selector === '#fixed' && issue.rule === 'glyph-clip',
    )
  const overflow = async (value) =>
    element.evaluate((el, v) => {
      el.style.overflow = v
    }, value)
  const crop = async () => {
    const { x, y, width, height } = await element.boundingBox()
    return p.screenshot({ clip: { x, y: y - 16, width, height: height + 32 } })
  }
  await overflow('hidden')
  assert.equal((await detect()).length, 0)
  const normal = await crop()
  await overflow('visible')
  assert.ok(normal.equals(await crop()))
  await element.evaluate((el) =>
    Object.assign(el.style, { lineHeight: '.7', padding: '0', overflow: 'hidden' }),
  )
  assert.equal((await detect()).length, 1)
  const tight = await crop()
  await overflow('visible')
  assert.ok(!tight.equals(await crop()))
  assert.equal((await detect()).length, 0)
})

test('bounded ink measurement leaves the fallback review available', async (t) => {
  const { ink, result } = await scan(t, '<p class="label">' + label.repeat(30) + '</p>')
  assert.deepEqual(ink, [])
  assert.ok(result.issues.some((i) => i.rule === 'tight-script-lines'))
})
