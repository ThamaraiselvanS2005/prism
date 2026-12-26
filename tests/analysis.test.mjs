import { before, after, test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { analyze } from '../analysis.mjs'

let browser
before(async () => {
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH })
})
after(() => browser?.close())

async function run(t, html, settings = {}) {
  const page = await browser.newPage({ viewport: { width: 360, height: 800 } })
  t.after(() => page.close())
  await page.setContent(
    '<!doctype html><html lang="en"><title>Test</title><main><h1>Example</h1>' +
      html +
      '</main></html>',
  )
  const result = await analyze(page, { layout: true, ...settings })
  return { page, ...result, rules: result.issues.map((i) => i.rule) }
}

test('skip hidden text and intentional scroll containers', async (t) => {
  const r = await run(
    t,
    '<p hidden>Hidden</p><div style="width:20px;overflow:auto">abcdefgh</div><button>Next</button>',
  )
  assert.deepEqual(r.rules, [])
  assert.equal(r.passed, 4)
})

test('distinguish clipping, visible overflow, page width and intentional ellipsis', async (t) => {
  const r = await run(
    t,
    '<div style="width:420px;height:5px"></div><p style="width:20px">abcdefgh</p><button id="cut" style="width:28px;overflow:hidden">Continue</button><p style="width:25px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">Hello</p>',
  )
  assert.deepEqual(r.rules, ['page-width', 'text-overflow', 'text-clip', 'text-clip'])
  assert.equal(r.issues[2].selector, '#cut')
  assert.equal(r.issues[2].rect.width, 28)
  assert.equal(r.issues[3].confidence, 'Manual')
  assert.equal(r.failed, 1)
  assert.equal(r.review, 2)
})

test('a German checkout button at 320px stops clipping when its label wraps', async (t) => {
  const page = await browser.newPage({ viewport: { width: 320, height: 800 } })
  t.after(() => page.close())
  const label = 'Zahlungsmethode auswählen'
  await page.setContent(`
    <!doctype html><html lang="de"><title>Kasse</title>
    <a href="#back">Zurück</a>
    <button id="payment" style="width: 120px; height: 40px; font: 16px sans-serif;
      white-space: nowrap; overflow: hidden">${label}</button>
  `)
  const button = page.getByRole('button', { name: label, exact: true })
  const check = async (clipped) => {
    const fit = await button.evaluate((el) => ({
      width: el.getBoundingClientRect().width,
      horizontal: el.scrollWidth > el.clientWidth,
      vertical: el.scrollHeight > el.clientHeight,
    }))
    assert.deepEqual(fit, { width: 120, horizontal: clipped, vertical: false })
    const { issues } = await analyze(page, { layout: true })
    assert.equal(issues.some((i) => i.selector === '#payment' && i.rule === 'text-clip'), clipped)
    await page.getByRole('link', { name: 'Zurück' }).focus()
    await page.keyboard.press('Tab')
    assert.equal(await button.evaluate((el) => el === document.activeElement), true)
  }

  await check(true)
  await button.evaluate((el) => {
    el.style.whiteSpace = 'normal'
    el.style.overflowWrap = 'anywhere'
    el.style.height = 'auto'
  })
  await check(false)
})

test('review two-line checkout notes until a keyboard disclosure reveals the full text', async (t) => {
  const note = 'The parcel will be held at the service counter until the next collection. Please keep the collection number from your receipt.'
  const { page } = await run(t, `
    <style>
      p { max-width: 18ch; }
      .clamped { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
    </style>
    <p id="delivery" class="clamped">${note}</p>
    <button aria-controls="delivery" aria-expanded="false">Delivery details</button>
    <p id="collection" class="clamped">${note}</p>
    <script>
      const button = document.querySelector('button')
      button.addEventListener('click', () => {
        const collapsed = document.getElementById(button.getAttribute('aria-controls')).classList.toggle('clamped')
        button.setAttribute('aria-expanded', String(!collapsed))
      })
    </script>
  `)
  const button = page.getByRole('button', { name: 'Delivery details' })
  const noteFindings = async (expanded) => {
    assert.equal(await button.getAttribute('aria-expanded'), String(expanded))
    assert.equal(await page.locator('#delivery').evaluate((el) => el.scrollHeight <= el.clientHeight), expanded)
    const result = await analyze(page, { layout: true })
    const clipped = result.issues.filter((i) => i.rule === 'text-clip')
    assert.deepEqual(
      clipped.map((i) => [i.selector, i.severity, i.confidence]).sort(),
      (expanded ? ['#collection'] : ['#collection', '#delivery']).map((id) => [id, 'Needs review', 'Manual']),
    )
    assert.equal(await button.evaluate((el) => el === document.activeElement), true)
  }

  await page.keyboard.press('Tab')
  await noteFindings(false)
  await page.keyboard.press('Enter')
  await noteFindings(true)
  await page.keyboard.press('Space')
  await noteFindings(false)
})

test('detect overlapping controls once per pair', async (t) => {
  const r = await run(t, '<button>A</button><button style="margin-left:-14px">B</button>')
  assert.deepEqual(r.rules, ['overlap'])
})

test('simulate Tamil expansion, 200% scaling, RTL and spacing', async (t) => {
  const r = await run(t, '<p style="font-size:14px"><span lang="ta">தமிழ்</span></p>', {
    expansion: 100,
    scale: 200,
    rtl: true,
    spacing: true,
  })
  const props = await r.page
    .locator('span')
    .evaluate((el) => [
      el.textContent,
      getComputedStyle(el).fontSize,
      getComputedStyle(el).lineHeight,
      document.dir,
    ])
  assert.deepEqual(props, ['தமிழ்தமிழ்', '28px', '42px', 'rtl'])
})

test('run real axe rules and preserve evidence for unnamed controls', async (t) => {
  const r = await run(t, '<button id="empty"></button><input>', { accessibility: true, layout: false })
  assert.ok(r.rules.includes('button-name'))
  assert.ok(r.rules.includes('label'))
  assert.ok(r.issues.find((i) => i.rule === 'button-name').rect)
  assert.ok(r.failed >= 2)
})

test('catch inline label collisions without counting ordinary inline wrapping', async (t) => {
  const r = await run(t, '<span>Seven</span><span style="margin-left:-18px">Eight</span>')
  assert.deepEqual(r.rules, ['overlap'])
})

test('expansion exposes clipping in a previously fitting button', async (t) => {
  const html =
    '<button style="font:16px monospace;width:80px;white-space:nowrap;overflow:hidden">Hello</button>'
  assert.deepEqual((await run(t, html)).rules, [])
  assert.deepEqual((await run(t, html, { expansion: 100 })).rules, ['text-clip'])
})

test('refuse pages beyond the DOM budget', async (t) => {
  await assert.rejects(run(t, '<i></i>'.repeat(10000)), /10,000 element limit/)
})

test('review solid contrast without duplicate findings, skip gradients and disabled controls', async (t) => {
  const r = await run(
    t,
    '<div style="background:white"><p id="dim" lang="ta" style="color:#bbb">கேரளா, இந்தியா</p><p id="fade" style="color:#ddd;background-image:linear-gradient(black,white)">Fade</p><button disabled style="color:#bbb;background:white">Disabled</button></div>',
    { accessibility: true },
  )
  const contrast = r.issues.filter((i) => ['solid-contrast', 'color-contrast'].includes(i.rule))
  assert.equal(contrast.filter((i) => i.selector === '#dim').length, 1)
  assert(!contrast.some((i) => i.rule === 'solid-contrast' && i.selector !== '#dim'))
})
