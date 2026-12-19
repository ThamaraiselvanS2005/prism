// For application owners using an existing Playwright test with synthetic data.
// Never send the live screenshot to the inspected document or to the local server.
import { scanSnapshot } from './audit.mjs'
import { snapshot } from './snapshot.mjs'
import { createServer } from '../server.mjs'
import { browserPath } from '../browser.mjs'
import { chromium } from 'playwright'
import { once } from 'node:events'
import { fileURLToPath } from 'node:url'

export async function verifyReplay(
  page,
  { authorized = false, lang = 'en', syntheticChoices = false, syntheticImages = false } = {},
) {
  if (authorized !== true)
    throw Error('Confirm permission with authorized: true before comparing a synthetic view.')
  const browser = page.context().browser()
  const size = page.viewportSize()
  if (
    !browser ||
    !size ||
    size.width < 320 ||
    size.width > 1920 ||
    size.height < 480 ||
    size.height > 1200
  )
    throw Error('Use a desktop browser context with a supported fixed viewport.')
  const unsupported = await page.evaluate(
    () =>
      scrollX !== 0 ||
      scrollY !== 0 ||
      !!document.querySelector('[data-prism-private],input[type=password]') ||
      document.documentElement.scrollWidth > 4096 ||
      document.documentElement.scrollHeight > 12000 ||
      document.documentElement.scrollWidth * document.documentElement.scrollHeight > 14000000,
  )
  if (unsupported)
    throw Error(
      'Use a small synthetic view at the top of the page without password fields or marked private data.',
    )
  const html = await snapshot(page, { syntheticChoices, syntheticImages })
  const ref = await page.screenshot({
    type: 'jpeg',
    quality: 84,
    fullPage: true,
    scale: 'css',
    animations: 'disabled',
    timeout: 6000,
  })
  const [run] = (
    await scanSnapshot(html, {
      ...size,
      lang,
      authorized,
      baseline: false,
      settings: { keyboard: false, scale: 100, accessibility: false },
    })
  ).runs
  if (!run?.screenshot || run.error)
    throw Error('No usable baseline. Check the snapshot in Prism before comparing.')
  const compare = await browser.newPage({ offline: true, serviceWorkers: 'block' })
  try {
    const result = await compare.evaluate(
      async (urls) => {
        const images = await Promise.all(
          urls.map(async (url) => {
            const i = new Image()
            i.src = url
            await i.decode()
            return i
          }),
        )
        const [a, b] = images
        const dims = images.map((i) => [i.width, i.height])
        if (a.width !== b.width || a.height !== b.height)
          return { dims, differentPixels: null, comparison: 'size mismatch' }
        const canvas = document.createElement('canvas')
        canvas.width = a.width
        canvas.height = a.height
        const ctx = canvas.getContext('2d', { willReadFrequently: true })
        const [src, dest] = images.map((i) => {
          ctx.drawImage(i, 0, 0)
          return ctx.getImageData(0, 0, i.width, i.height).data
        })
        let differentPixels = 0
        for (let i = 0; i < src.length; i += 4) {
          if (
            Math.max(
              Math.abs(src[i] - dest[i]),
              Math.abs(src[i + 1] - dest[i + 1]),
              Math.abs(src[i + 2] - dest[i + 2]),
            ) > 20
          )
            differentPixels++
        }
        return {
          dims,
          differentPixels,
          totalPixels: a.width * a.height,
          comparison: differentPixels ? 'inspect differences' : 'within tolerance',
        }
      },
      ['data:image/jpeg;base64,' + ref.toString('base64'), run.screenshot],
    )
    return { ...result, status: run.status, warningCount: run.warnings.length }
  } finally {
    await compare.close()
  }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const s = createServer().listen(0, '127.0.0.1')
  await once(s, 'listening')
  let browser
  try {
    browser = await chromium.launch({ executablePath: browserPath(), chromiumSandbox: true })
    const page = await browser.newPage()
    for (const width of [360, 768, 1366]) {
      await page.setViewportSize({ width, height: 850 })
      await page.goto('http://127.0.0.1:' + s.address().port)
      await page.waitForSelector('#languages label')
      for (const syntheticChoices of [false, true])
        console.log(
          width,
          syntheticChoices,
          JSON.stringify(await verifyReplay(page, { authorized: true, syntheticChoices })),
        )
    }
  } finally {
    await browser?.close()
    s.close()
  }
}
