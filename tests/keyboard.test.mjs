import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { keyboard } from '../keyboard.mjs'
async function run(t, content) {
  const b = await chromium.launch({ executablePath: process.env.CHROME_PATH })
  t.after(() => b.close())
  const page = await b.newPage({ viewport: { width: 360, height: 800 } })
  await page.setContent(
    '<!doctype html><style>button{width:120px;height:44px}button:focus-visible{outline:3px solid blue}</style>' +
      content,
  )
  const result = await keyboard(page)
  return { page, ...result }
}
test('forward and reverse observation avoids activation and restores scroll', async (t) => {
  const { page, issues, focusOrder } = await run(
    t,
    '<form onsubmit="window.sent=true;return false"><button id="a">Send</button><div style="height:1300px"></div><button id="b">Next</button></form>',
  )
  assert.deepEqual(issues, [])
  assert.deepEqual(
    focusOrder.map((x) => x.selector),
    ['#a', '#b', '#b', '#a'],
  )
  assert.deepEqual(
    await page.evaluate(() => [scrollY, !!window.sent, document.activeElement.tagName]),
    [0, false, 'BODY'],
  )
})
test('detect covered focus, unchanged styles and bound traversal', async (t) => {
  const { issues, focusOrder } = await run(
    t,
    '<div style="position:fixed;top:0;left:0;width:135px;height:60px;background:white;z-index:10"></div><button id="blocked">Covered</button><button id="plain" style="outline:none">Plain</button>' +
      '<button>More</button>'.repeat(40),
  )
  assert(issues.some((i) => i.rule === 'focus-obscured' && i.selector === '#blocked'))
  assert(issues.some((i) => i.rule === 'focus-indicator' && i.selector === '#plain'))
  assert(focusOrder.length <= 32)
})
