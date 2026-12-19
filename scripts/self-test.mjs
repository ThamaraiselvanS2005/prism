// Uses only bundled fixtures and a fresh Playwright profile. Do not print raw
// browser diagnostics, report content, URLs, executable paths or stack traces.
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import { basename } from 'node:path'
import { browserPath, check } from '../browser.mjs'

const stages = []
let stage = 'Project files'
let repair = 'Extract the full ZIP again.'
let server, browser
function done() {
  stages.push(stage)
  console.log('PASS - ' + stage)
}
function requireResult(ok) {
  if (!ok) throw Error()
}
async function checkout(page, corrected) {
  const label = corrected ? 'Corrected checkout' : 'Checkout with known issues'
  stage = label + ' scan'
  repair = 'Run Use example settings manually. Inspect failed scans, fonts and browser permissions.'
  await page.click('#run')
  await page.waitForSelector('#report h1', { timeout: 145000 })
  requireResult((await page.locator('#runLog li').count()) === 4)
  stage = label + ' JSON export'
  repair = 'Allow downloads for the local workspace and rerun this check.'
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByText('Export JSON', { exact: true }).click(),
  ])
  let data
  try {
    data = JSON.parse(await readFile(await file.path(), 'utf8'))
  } finally {
    await file.delete()
  }
  requireResult(data.statistics.analyzed === 4 && data.runs.length === 4)
  done()
  stage = label + ' screenshots, keyboard and analysis'
  repair =
    'Open Use example settings and compare both languages. Check fonts, warnings and clipping manually.'
  for (const lang of ['en', 'ta'])
    for (const variant of ['Original', 'Adjusted']) {
      const run = data.runs.find((r) => r.lang === lang && r.variant === variant)
      requireResult(
        run?.source === (corrected ? 'lab-fixed' : 'lab') &&
          run.scenario === 'store' &&
          run.status === 'Completed' &&
          run.focusOrder.length > 0 &&
          run.screenshot.startsWith('data:image/jpeg;base64,/9j/'),
      )
      const rules = run.issues.map((i) => i.rule)
      if (corrected) requireResult(!rules.includes('label') && !rules.includes('text-clip'))
      else {
        requireResult(rules.includes('label'))
        if (lang === 'en' && variant === 'Adjusted') requireResult(rules.includes('text-clip'))
      }
    }
  done()
}
try {
  const { version } = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))
  requireResult(/^\d+\.\d+\.\d+$/.test(version))
  console.log(
    'Prism ' + version + ' / ' + process.platform + ' ' + process.arch + ' / Node ' + process.version,
  )
  stage = 'Browser and dependencies'
  repair = 'Run Check-System.bat. Check CHROME_PATH or run Setup-Prism.bat to repair the installation.'
  await check(() => {})
  const { chromium } = await import('playwright')
  const { createServer } = await import('../server.mjs')
  const executablePath = browserPath()
  browser = await chromium.launch({
    executablePath,
    chromiumSandbox: true,
    timeout: 15000,
    args: ['--disable-background-networking'],
  })
  const name = basename(executablePath || '').toLowerCase()
  console.log(
    ({ 'brave.exe': 'Brave', 'msedge.exe': 'Edge', 'chrome.exe': 'Chrome or Chromium' }[name] ||
      'Chromium-compatible') +
      ' engine ' +
      browser.version().replace(/[^0-9.]/g, ''),
  )
  done()
  stage = 'Local workspace'
  repair = 'Allow local loopback connections and verify the ZIP was fully extracted.'
  server = createServer().listen(0, '127.0.0.1')
  await once(server, 'listening')
  const origin = 'http://127.0.0.1:' + server.address().port
  const page = await browser.newPage({ serviceWorkers: 'block' })
  page.setDefaultTimeout(15000)
  await page.route('**/*', (route) =>
    new URL(route.request().url()).origin === origin ? route.continue() : route.abort(),
  )
  await page.goto(origin)
  await page.click('#preset')
  done()
  await checkout(page, false)
  stage = 'Selecting corrected example'
  await page.click('#edit')
  await page.selectOption('#version', 'fixed')
  await checkout(page, true)
  stage = 'Shutdown and restart'
  repair = 'Close other Prism processes and try again.'
  const port = server.address().port
  await new Promise((resolve) => {
    server.close(resolve)
    server.closeAllConnections()
  })
  server = createServer().listen(port, '127.0.0.1')
  await once(server, 'listening')
  await page.reload()
  await page.waitForSelector('#preset')
  done()
  console.log(
    'PASS - ' +
      stages.length +
      ' checks completed. Two English and Tamil batches used bundled examples only.',
  )
} catch {
  console.log('FAIL - ' + stage + '. ' + repair)
  process.exitCode = 1
} finally {
  await browser?.close().catch(() => {
    process.exitCode = 1
    console.log('FAIL - Browser cleanup. Close the test browser.')
  })
  server?.close()
  server?.closeAllConnections()
}
