// Local diagnostic only. Read the rendered faces for the bundled fixture,
// never a user URL. Do not include these machine-specific names in exports.
import { chromium } from 'playwright'
import { createHash } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { browserPath } from '../browser.mjs'
import { analyze } from '../analysis.mjs'

const browser = await chromium.launch({ executablePath: browserPath(), chromiumSandbox: true })
try {
  const page = await browser.newPage({ offline: true, viewport: { width: 1280, height: 850 } })
  const url = new URL('../docs/index.html#lang=ta&scale=200&width=232', import.meta.url)
  await page.goto(url.href)
  await page.evaluate(() => document.fonts.ready)
  const session = await page.context().newCDPSession(page)
  await session.send('DOM.enable')
  await session.send('CSS.enable')
  const { root } = await session.send('DOM.getDocument')
  const { nodeId } = await session.send('DOM.querySelector', {
    nodeId: root.nodeId,
    selector: '#fixed',
  })
  const { fonts } = await session.send('CSS.getPlatformFontsForNode', { nodeId })
  const faces = fonts
    .filter((f) => f.glyphCount)
    .map((f) => f.postScriptName || f.familyName)
    .sort()
  if (!faces.length) throw Error('No rendered font detected for the Tamil label.')
  const key = createHash('sha256').update(JSON.stringify(faces)).digest('hex').slice(0, 16)
  const dir = 'reports/ink-' + key
  await mkdir(dir, { recursive: true })
  const label = page.locator('#fixed')
  const record = { faces, browser: browser.version(), cases: [] }
  for (const name of ['normal', 'tight']) {
    if (name === 'tight')
      await label.evaluate((el) =>
        Object.assign(el.style, { lineHeight: '.7', padding: '0', overflow: 'hidden' }),
      )
    const { issues } = await analyze(page, { layout: true })
    const issue = issues.find((i) => i.rule === 'glyph-clip' && i.selector === '#fixed')
    const details = await label.evaluate((el) => ({
      lineHeight: getComputedStyle(el).lineHeight,
      horizontalOverflow: el.scrollWidth - el.clientWidth,
    }))
    record.cases.push({ name, ...details, estimate: issue?.description ?? null })
    const { x, y, width, height } = await label.boundingBox()
    const png = await page.screenshot({ clip: { x, y: y - 16, width, height: height + 32 } })
    await writeFile(dir + '/' + name + '.png', png)
    // Preserve the first reference for each font set and case on repeated runs.
    try {
      await writeFile(dir + '/' + name + '-baseline.png', png, { flag: 'wx' })
    } catch (e) {
      if (e.code !== 'EEXIST') throw e
    }
  }
  await writeFile(dir + '/metrics.json', JSON.stringify(record, null, 2) + '\n')
  console.log('Local font details and screenshots saved under ' + dir + '. Review before sharing.')
} finally {
  await browser.close()
}
