import { before, after, test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { keyboard } from '../keyboard.mjs'
import { fixture } from '../fixtures.mjs'

let browser
before(async () => {
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH })
})
after(async () => browser?.close())
async function setup(t, markup) {
  const p = await browser.newPage({ viewport: { width: 360, height: 640 }, offline: true })
  t.after(() => p.close())
  await p.setContent(markup)
  return p
}

test('bounded trace discloses incomplete paths and rejects unsafe settings', async (t) => {
  const p = await setup(t, '<main>' + '<button>View</button>'.repeat(21) + '</main>')
  await assert.rejects(keyboard(p, 200), /Choose/)
  const { focusOrder, keyboardNotes, issues } = await keyboard(p, 8)
  assert.match(focusOrder.find((s) => s.direction === 'Shift+Tab').selector, /button:nth-child\(21\)$/)
  assert.equal(await p.locator('body > span').count(), 0)
  assert.equal(focusOrder.filter((s) => s.direction === 'Tab').length, 8)
  assert(keyboardNotes.some((s) => s.includes('8-step limit')))
  assert(!issues.some((i) => i.rule === 'tab-excluded'))
  const full = await keyboard(p, 32)
  assert.equal(full.focusOrder.filter((s) => s.direction === 'Tab').length, 21)
})
test('positive tabindex and removed stops are flagged with hidden, disabled and composite exclusions', async (t) => {
  const p = await setup(
    t,
    '<button id="first" tabindex="3">First</button><button id="before" tabindex="1">Before</button><button hidden tabindex="-1">Hidden</button><button disabled tabindex="-1">Disabled</button><div role="toolbar"><button tabindex="-1">Roving</button></div><div role="button" id="absent">Missing</div>',
  )
  const { focusOrder, issues } = await keyboard(p)
  assert.deepEqual(
    focusOrder.slice(0, 2).map((i) => i.selector),
    ['#before', '#first'],
  )
  assert.deepEqual(
    issues.filter((i) => i.rule === 'tab-excluded').map((i) => i.selector),
    ['#absent'],
  )
  assert.equal(issues.filter((i) => i.rule === 'positive-tabindex').length, 2)
})
test('repeating path produces a single potential trap without activating any control', async (t) => {
  const p = await setup(
    t,
    `<button id="a" onclick="window.sent=true">A</button><button id="b">B</button><button id="c">Exit</button>
 <script>document.addEventListener('keydown',e=>{if(e.key==='Tab'&&document.activeElement.id==='b'){e.preventDefault();document.querySelector('#a').focus()}})</script>`,
  )
  const { issues, keyboardNotes } = await keyboard(p)
  assert.equal(issues.filter((i) => i.rule === 'focus-cycle').length, 1)
  assert(keyboardNotes.some((s) => s.includes('repeated')))
  assert.equal(await p.evaluate(() => !!window.sent), false)
})
test('controlled registration modal contains focus and restores the opener in Tamil', async (t) => {
  const p = await setup(t, fixture('ta', 'account', false))
  await p.waitForFunction(() => window.prismReady === true)
  await p.locator('#register').click()
  const initial = await p.evaluate(() => document.activeElement.id)
  assert.equal(initial, 'name')
  const { issues, focusOrder, keyboardNotes } = await keyboard(p)
  assert(focusOrder.length > 0)
  assert(issues.every((i) => !['modal-focus-escape', 'focus-cycle'].includes(i.rule)))
  assert(keyboardNotes.some((s) => s.includes('modal')))
  assert(
    await p.evaluate(
      (list) =>
        list.every((s) =>
          document.querySelector('dialog').contains(document.querySelector(s.selector)),
        ),
      focusOrder,
    ),
  )
  assert.equal(await p.evaluate(() => document.activeElement.id), initial)
  await p.locator('#close').click()
  assert.equal(await p.evaluate(() => document.activeElement.id), 'register')
})
test('an ARIA modal leaking focus produces a review finding', async (t) => {
  const p = await setup(
    t,
    '<div role="dialog" aria-modal="true"><button>Inside</button></div><button id="outside">Outside</button>',
  )
  const result = await keyboard(p)
  assert(result.issues.some((i) => i.rule === 'modal-focus-escape' && i.selector === '#outside'))
})
test('offscreen focus and fixed overlays are separate from restored screenshot coordinates', async (t) => {
  const p = await setup(
    t,
    `<button id="off" style="position:fixed;left:-160px">Action</button>
 <div style="height:1300px"></div><button>Last</button>
 <button id="fixed" style="position:fixed;top:10px;left:60px">Save</button>
 <header id="cover" style="position:fixed;inset:0 0 auto;height:60px;background:white;z-index:2"></header>`,
  )
  const { issues, focusOrder } = await keyboard(p)
  const fixed = issues.find((i) => i.rule === 'focus-obscured' && i.selector === '#fixed')
  assert.match(fixed.description, /#cover/)
  assert.equal(fixed.rect.y, 10)
  assert(focusOrder.filter((f) => f.selector === '#fixed').every((f) => f.rect.y === 10))
  assert(issues.some((i) => i.selector === '#off' && i.title.includes('viewport')))
  assert.equal(await p.evaluate(() => scrollY), 0)
})
