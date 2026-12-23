import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import axe from 'axe-core'
import { browserPath } from '../browser.mjs'
import { fixture } from '../fixtures.mjs'
test('public playground measures actual overflow, shares only preset values and stays local', async (t) => {
  const b = await chromium.launch({ executablePath: browserPath() })
  t.after(() => b.close())
  const p = await b.newPage({ offline: true })
  const requests = [],
    errors = []
  p.on('request', (r) => requests.push(r.url()))
  p.on('pageerror', (e) => errors.push(e.message))
  const url = new URL('../docs/index.html', import.meta.url).href
  await p.goto(url + '#lang=not-a-language&width=0&scale=xyz')
  assert.equal(await p.inputValue('#lang'), 'en')
  assert.match(await p.innerText('#first'), /overflow/)
  await p.addScriptTag({ content: axe.source })
  for (const width of [320, 768, 1440]) {
    await p.setViewportSize({ width, height: 850 })
    for (const lang of ['en', 'de', 'hi', 'ar', 'ta']) {
      await p.selectOption('#lang', lang)
      const text = await p.textContent('#broken')
      assert.ok(fixture(lang, 'store').includes(text) && text.length > 0)
      assert.equal(await p.getAttribute('#fixed', 'dir'), lang === 'ar' ? 'rtl' : 'ltr')
      assert.equal(await p.textContent('#fixed'), text)
      for (const scale of ['100', '150', '200']) {
        await p.selectOption('#scale', scale)
        for (const size of ['180', '232', '300']) {
          await p.selectOption('#width', size)
          const result = await p.evaluate(() =>
            ['broken', 'fixed'].map((id) => {
              const el = document.getElementById(id)
              return [
                el.scrollWidth - el.clientWidth,
                el.scrollHeight - el.clientHeight,
                document.documentElement.scrollWidth - innerWidth,
              ]
            }),
          )
          assert.deepEqual(result[1], [0, 0, 0])
          assert.equal(
            await p.innerText('#first'),
            result[0][0] > 0 ? result[0][0] + ' px of overflow' : 'Fits horizontally',
          )
        }
      }
    }
    const violations = await p.evaluate(async () =>
      (await window.axe.run()).violations.map((v) => [v.id, v.nodes[0].target]),
    )
    assert.deepEqual(violations, [])
  }
  assert.match(p.url(), /#lang=ta&scale=200&width=300$/)
  await p.reload()
  assert.equal(await p.inputValue('#lang'), 'ta')
  await p.press('#reset', 'Enter')
  assert.equal(await p.inputValue('#lang'), 'en')
  assert.equal(await p.inputValue('#width'), '232')
  assert.deepEqual(errors, [])
  // Local ZIP mode may load the bundled install metadata, but never a remote resource.
  const local = new Set(['index.html', 'manifest.webmanifest', 'icons/prism-180.png',
    'icons/prism-192.png', 'icons/prism-512.png'].map(name => new URL(name, url).href))
  for (const request of requests) assert.ok(local.has(request.split('#')[0]), request)
  assert.equal(await p.locator('form,iframe,input:not([type="file"])').count(), 0)
  assert.deepEqual(await p.locator('input').evaluateAll(inputs =>
    inputs.map(el => [el.id, el.accept, el.closest('dialog')?.id])),
    [['sourceJson', '.json', 'catalog'], ['targetJson', '.json', 'catalog']])
})
