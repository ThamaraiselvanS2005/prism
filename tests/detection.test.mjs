import { before, after, test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { analyze } from '../analysis.mjs'

let browser
before(async () => {
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH })
})
after(() => browser?.close())

async function scan(t, html, lang = 'en', settings = {}) {
  const page = await browser.newPage({ viewport: { width: 360, height: 800 } })
  t.after(() => page.close())
  await page.setContent(
    '<!doctype html><html lang="' + lang + '"><title>Preview</title><main>' + html + '</main></html>',
  )
  const result = await analyze(page, { layout: true, ...settings })
  return { ...result, page, rules: result.issues.map((i) => i.rule) }
}

test('localized actions are candidates and survive expansion while protected labels are skipped', async (t) => {
  const r = await scan(
    t,
    '<button>Submit</button><button><span>Save</span></button><a href="#">Login</a><button lang="en">Save</button><button translate="no">Submit</button><button>Prism</button><a href="#">support@example.com</a><button>Speichern</button><a href="#">https://example.com</a><button hidden>Save</button>',
    'de',
    { expansion: 20 },
  )
  assert.equal(r.rules.filter((i) => i === 'english-candidate').length, 3)
  assert(
    r.issues
      .filter((i) => i.rule === 'english-candidate')
      .every((i) => i.confidence === 'Potential' && i.category === 'Localization' && i.rect),
  )
})

test('detect key, unresolved placeholder, replacement glyph and direction without reporting code samples', async (t) => {
  const r = await scan(
    t,
    '<b>checkout.submit</b><p>مرحباً {{name}}</p><p>New �</p><pre>checkout.submit</pre><p>app.example.com</p>',
    'ar',
  )
  assert.deepEqual(r.rules.sort(), [
    'arabic-direction',
    'placeholder-token',
    'replacement-character',
    'translation-key',
  ])
  const correct = await scan(t, '<p dir="rtl">مرحباً</p>', 'ar', { rtl: true })
  assert.deepEqual(correct.rules, [])
})

test('preserve graphemes, form values, code and translate=no during expansion', async (t) => {
  const r = await scan(
    t,
    '<p>👨‍👩‍👧‍👦A</p><p>கிB</p><p>किC</p><input value="Hello"><select><option>One</option></select><code>const code</code><b translate="no">Prism</b>',
    'ta',
    { expansion: 50 },
  )
  assert.deepEqual(await r.page.locator('p').allTextContents(), ['👨‍👩‍👧‍👦A👨‍👩‍👧‍👦', 'கிBகி', 'किCकि'])
  assert.equal(await r.page.locator('input').inputValue(), 'Hello')
  assert.equal(await r.page.locator('select').inputValue(), 'One')
  assert.equal(await r.page.locator('code').textContent(), 'const code')
  assert.equal(await r.page.locator('b').textContent(), 'Prism')
})

test('detect narrow placeholder without reporting wide fields or scrollable values', async (t) => {
  const r = await scan(
    t,
    '<input id="cut" style="width:54px" placeholder="Enter your full name"><input style="width:175px" placeholder="Name"><input style="width:36px" value="A long editable field">',
  )
  assert.deepEqual(r.rules, ['placeholder-fit'])
  assert.equal(r.issues[0].selector, '#cut')
})

test('nested grid clipping is grouped once per wrapper and intentional scrolling is excluded', async (t) => {
  const content =
    '<section style="display:grid;grid-template-columns:180px 180px"><p>Desk</p><p>Personal organizer</p></section>'
  const r = await scan(
    t,
    '<div id="cut" style="width:120px;overflow:hidden">' +
      content +
      '</div><div style="width:120px;overflow:auto">' +
      content +
      '</div><div style="width:15px;overflow:hidden"><div style="width:180px" aria-hidden="true">Decoration</div></div>',
  )
  assert.deepEqual(r.rules, ['nested-clip'])
  assert.equal(r.issues[0].selector, '#cut')
  assert.equal(r.issues[0].rect.width, 120)
})

test('nested flex and absolute controls overlap across wrappers but labels and children do not', async (t) => {
  const r = await scan(
    t,
    '<nav style="display:flex"><div><button>Home</button></div><div style="transform:translateX(-16px)"><button>Pricing</button></div></nav><label>Name <input></label>',
  )
  assert.deepEqual(r.rules, ['overlap'])
})

test('review offscreen controls and unusually tight Indic text with adjacent normal content', async (t) => {
  const r = await scan(
    t,
    '<p style="font:20px/12px sans-serif">தமிழ்</p><p style="font:20px/30px sans-serif">தமிழ்</p><button style="transform:translateX(-22px)">அடுத்தது</button>',
    'ta',
  )
  assert.equal(r.rules.filter((i) => i === 'tight-script-lines').length, 1)
  assert(r.rules.includes('offscreen-control'))
})

test('missing language warning without axe and no duplicate with axe', async (t) => {
  const first = await scan(t, '<p>Welcome</p>', '')
  assert.deepEqual(first.rules, ['missing-language'])
  const second = await scan(t, '<p>Welcome</p>', '', { accessibility: true })
  assert(second.rules.includes('html-has-lang'))
  assert(!second.rules.includes('missing-language'))
})

test('common static English phrases and submit labels are flagged without inspecting entered values', async (t) => {
  const r = await scan(
    t,
    '<p>Hello world</p><input type="submit" value="Save"><input value="Submit"><span>example.co.uk</span><code>Submit</code><p>OpenAI</p>',
    'de',
  )
  assert.deepEqual(r.rules, ['english-candidate', 'english-candidate'])
})

test('review missing directional isolate terminators without penalizing mixed scripts', async (t) => {
  const r = await scan(
    t,
    '<p>التكلفة \u2066123 USD</p><p>التكلفة \u2066123 USD\u2069</p><p>المجموع <bdi>450 USD</bdi></p>',
    'ar',
    { rtl: true },
  )
  assert.deepEqual(r.rules, ['direction-isolation'])
})

test('fixed and absolute controls collide only in the broken example', async (t) => {
  const markup = (x) =>
    '<nav><button style="position:fixed;top:24px;left:10px">Account</button></nav><div><button style="position:absolute;top:24px;left:' +
    x +
    'px">Search</button></div>'
  assert.deepEqual((await scan(t, markup(30))).rules, ['overlap'])
  assert.deepEqual((await scan(t, markup(180))).rules, [])
})
