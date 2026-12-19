import { before, after, test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { keyboard } from '../keyboard.mjs'

let browser
before(async () => {
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH })
})
after(async () => browser?.close())

async function view(t, content) {
  const p = await browser.newPage({ viewport: { width: 360, height: 640 }, offline: true })
  t.after(() => p.close())
  await p.setContent(`<!doctype html><style>
  button{display:block;width:180px;height:48px}
  button:focus-visible{outline:3px solid blue}
  aside{position:fixed;inset:0 0 auto;height:64px;z-index:20;background:white}
  </style>${content}`)
  return p
}

test('keyboard visibility follows opaque paint even when pointer events pass through', async (t) => {
  const p = await view(
    t,
    '<button id="pay">Pay invoice</button><aside id="bar" style="pointer-events:none">Cart</aside>',
  )
  const { issues } = await keyboard(p)
  const covered = issues.filter((i) => i.rule === 'focus-obscured')
  assert.equal(covered.length, 1)
  assert.match(covered[0].description, /#bar/)
  assert.equal(await p.evaluate(() => document.adoptedStyleSheets.length), 0)
  assert.equal(await p.evaluate(() => document.elementFromPoint(25, 25).id), 'pay')
})
test('transparent layers and an intentionally keyboard-only action do not imply obscured focus', async (t) => {
  const p = await view(
    t,
    '<button id="copy" style="pointer-events:none">Copy</button><aside style="opacity:0"></aside><aside style="background:transparent"></aside>',
  )
  const result = await keyboard(p)
  assert.equal(result.focusOrder.length, 2)
  assert.deepEqual(result.issues, [])
})
test('a partially covered checkout action is distinguished from a fully hidden control', async (t) => {
  const p = await view(
    t,
    '<button id="pay">கட்டணம் செலுத்தவும்</button><aside id="banner" style="height:27px"></aside>',
  )
  const { issues, focusOrder } = await keyboard(p)
  assert.deepEqual(
    issues.map((i) => i.rule),
    ['focus-partial'],
  )
  assert.match(issues[0].description, /#banner/)
  assert.ok(focusOrder.every((i) => !i.obscured))
})
test('an autofocused field does not skip earlier stops and its initial focus is restored', async (t) => {
  const p = await view(
    t,
    '<a href="#cart" id="back">Back</a><input id="email" type="email"><button id="save">Save</button>',
  )
  await p.focus('#email')
  const { focusOrder } = await keyboard(p)
  assert.deepEqual(
    focusOrder.map((i) => i.selector),
    ['#back', '#email', '#save', '#save', '#email', '#back'],
  )
  assert.equal(await p.evaluate(() => document.activeElement.id), 'email')
})
