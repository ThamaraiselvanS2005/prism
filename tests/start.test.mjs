import test from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { browserPath } from '../browser.mjs'

test('build a translation workflow offline without stale or unsafe output', async t => {
  const browser = await chromium.launch({ executablePath: browserPath() })
  t.after(() => browser.close())
  const page = await browser.newPage({ offline: true })
  await page.goto(new URL('../docs/start.html', import.meta.url).href)
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 800 })
    await page.fill('#source', 'src/i18n/en-US.json')
    for (const policy of ['default', 'tokens', 'strict']) {
      await page.selectOption('#policy', policy)
      await page.click('#build')
      const content = await page.textContent('#preview')
      assert.ok(content.includes("source: 'src/i18n/en-US.json'"))
      assert.ok(content.includes("fail_placeholders: '" + (policy === 'tokens') + "'"))
      assert.ok(content.includes("strict: '" + (policy === 'strict') + "'"))
      assert.match(content, /prism@[a-f0-9]{40}\n/)
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      const download = page.waitForEvent('download', { timeout: 5000 })
      await page.click('#save')
      const file = await download
      assert.equal(file.suggestedFilename(), 'translations.yml')
      assert.equal(await file.failure(), null)
    }
    for (const path of ['../x.json', 'locales/ta.json', 'x: y.json', '/abs.json', 'bad#.json', 'a.yml']) {
      await page.fill('#source', path)
      assert.ok(await page.isHidden('#save'))
      await page.click('#build')
      assert.equal(await page.textContent('#preview'), '')
      assert.equal(await page.getAttribute('#save', 'href'), null)
    }
  }
})
