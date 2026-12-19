import { before, after, test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { analyze } from '../analysis.mjs'

let browser
before(async () => {
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH })
})
after(() => browser?.close())

async function actions(t, body, language = 'de-DE') {
  const page = await browser.newPage()
  t.after(() => page.close())
  await page.setContent(
    '<!doctype html><html lang="' +
      language +
      '"><title>Labels</title><body>' +
      body +
      '</body></html>',
  )
  const { issues } = await analyze(page, { layout: true })
  const results = issues.filter((i) => i.rule === 'english-candidate')
  assert(results.every((i) => i.confidence === 'Potential' && i.severity === 'Needs review' && i.rect))
  return results.map((i) => i.selector)
}

test('SVG title and decorative paths do not hide an English Save control', async (t) => {
  const selectors = await actions(
    t,
    '<button id="save"><svg width="20" height="20"><title>Disk</title><path d="M0 0H5V5Z"/></svg> Save</button><button id="next">Save and continue</button>',
  )
  assert.deepEqual(selectors, ['#save', '#next'])
})

test('full English action regression inventory including punctuation', async (t) => {
  const examples = [
    'Save',
    'Save changes',
    'Save and continue',
    'Continue to payment',
    'Add to cart',
    'Proceed to checkout',
    'Create your account',
    'Forgot your password?',
    'Sign in with email',
    'Download report',
    'Back to dashboard',
  ]
  const selectors = await actions(
    t,
    examples.map((text, i) => '<button id="a' + i + '">' + text + '</button>').join(''),
  )
  assert.deepEqual(
    selectors,
    examples.map((_, i) => '#a' + i),
  )
})

test('group nested text and hidden icons once per control or menu item', async (t) => {
  const selectors = await actions(
    t,
    `<button id="one"><span aria-hidden="true">Icon</span><span><span>Save</span> and <b>continue</b></span></button>
 <button id="two"><svg></svg><span>Save</span><span>changes</span></button>
 <a href="#" id="three"><span>Down</span><em>load</em> report</a>
 <nav><div role="menuitem" id="four"><span>Back to</span> <b>dashboard</b></div></nav>
 <dialog open><button id="five"><i class="material-icons">abc</i>Close</button></dialog>`,
  )
  assert.deepEqual(selectors, ['#one', '#two', '#three', '#four', '#five'])
})

test('English nested form labels, placeholders, selected options and icon-only accessible names', async (t) => {
  const selectors = await actions(
    t,
    `<label id="l"><b>First</b> name<input id="p" placeholder="Enter your name"></label>
 <input placeholder="Enter your name" value="entered value">
 <button aria-label="Open menu" id="m"><svg></svg></button>
 <select id="s"><option>Choose file</option><option>Submit</option></select>`,
    'ta',
  )
  assert.deepEqual(selectors.sort(), ['#l', '#m', '#p', '#s'])
})

test('inherited English, opt-outs, hidden text and decorative content are excluded', async (t) => {
  const selectors = await actions(
    t,
    `<button translate="no"><span>Save</span></button>
 <section lang="en-US"><button>Save</button><button id="de" lang="de">Save</button></section>
 <button class="notranslate">Submit</button><button><span lang="en">Continue to payment</span></button>
 <button>Speichern <span hidden>Save</span></button><button hidden>Save</button><button style="opacity:0">Save</button>
 <button><span style="visibility:hidden">Save</span></button><button><i aria-hidden="true">Save</i></button>
 <button><span style="position:absolute;width:1px;height:1px;overflow:hidden">Save</span></button>
 <button>Speichern <span lang="en">and continue</span></button>`,
  )
  assert.deepEqual(selectors, ['#de'])
})

test('correct translations, names, brands, numbers, email, URLs, files and technical labels stay clear', async (t) => {
  const list = [
    'Speichern',
    'Weiter zur Zahlung',
    'Zur Kasse',
    'Prism',
    'Ada Lovelace',
    'OpenAI',
    'Visual Studio Code',
    'JavaScript',
    'Python',
    'API',
    'CSS Grid',
    'HTML',
    'TypeScript',
    '/submit',
    'test@example.org',
    'https://example.org/Save',
    'Save.pdf',
    'download report.txt',
    '1234',
    'OK',
    'Download',
    'Dashboard',
    'PDF',
    'USB',
  ]
  assert.deepEqual(
    await actions(
      t,
      list.map((text) => '<button>' + text + '</button>').join('') +
        '<pre>Submit</pre><code>Save</code>',
    ),
    [],
  )
  assert.deepEqual(await actions(t, '<button>சேமி</button><a>பணம் செலுத்தத் தொடரவும்</a>', 'ta-IN'), [])
})
