// Keep the prerequisite check usable before any npm packages have been installed.
import { readFileSync, statSync, openSync, closeSync, unlinkSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { isAbsolute, join, win32 } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

function fileExists(path) {
  try {
    return statSync(path).isFile()
  } catch {
    return false
  }
}

export function checkFolder(directory) {
  const probe = join(directory, '.prism-check-' + randomUUID())
  try {
    const fd = openSync(probe, 'wx', 0o600)
    closeSync(fd)
    unlinkSync(probe)
  } catch {
    throw Error(
      'Cannot write in this folder. Extract Prism to a new folder in your Documents, then try again.',
    )
  }
}

// Check shipped files before npm ci can replace the local installation.
// This is a completeness check. npm ci separately verifies package integrity.
function checkProject() {
  const directory = fileURLToPath(new URL('.', import.meta.url))
  let manifest, lock
  try {
    manifest = JSON.parse(readFileSync(join(directory, 'package.json'), 'utf8'))
    lock = JSON.parse(readFileSync(join(directory, 'package-lock.json'), 'utf8'))
  } catch {
    throw Error('Missing or invalid package files. Extract the complete ZIP into a fresh folder.')
  }
  if (
    !manifest?.version ||
    manifest.version !== lock?.version ||
    manifest.version !== lock?.packages?.['']?.version
  )
    throw Error(
      'Project version mismatch. Extract the complete ZIP into a new folder. Keep exports separate.',
    )
  const required = [
    'server.mjs',
    'runner.mjs',
    'batch.mjs',
    'analysis.mjs',
    'keyboard.mjs',
    'fonts.mjs',
    'network.mjs',
    'localization.mjs',
    'fixtures.mjs',
    'demo.mjs',
    'scripts/self-test.mjs',
    'public/index.html',
    'public/app.css',
    'public/app.js',
    'public/report.js',
    'public/report.css',
    'public/catalog.js',
    'public/compare.html',
    'public/compare.js',
    'public/compare.css',
    'public/comparison-data.js',
    'public/comparison-ui.js',
  ]
  const missing = required.find((name) => !fileExists(join(directory, name)))
  if (missing) throw Error('Missing ' + missing + '. Extract the complete ZIP into a fresh folder.')
}

function localWindowsPath(path) {
  return /^[a-z]:[\\/]/i.test(path)
}

export function browserCandidates(platform, env, bundled, exists = fileExists) {
  if (env.CHROME_PATH) {
    const absolute = platform === 'win32' ? localWindowsPath : isAbsolute
    if (
      !absolute(env.CHROME_PATH) ||
      (platform === 'win32' && !/^[a-z]:[^:]+\.exe$/i.test(env.CHROME_PATH)) ||
      !exists(env.CHROME_PATH)
    )
      throw Error(
        'CHROME_PATH must point to an existing local browser executable. Clear it to use Playwright.',
      )
    return [env.CHROME_PATH]
  }
  if (platform !== 'win32') return [undefined]
  const paths = new Set()
  if (exists(bundled)) paths.add(bundled)
  // The headless shell can still work if the full browser was damaged.
  paths.add(undefined)
  const roots = [env.ProgramFiles, env['ProgramFiles(x86)'], env.LOCALAPPDATA]
  for (const relative of [
    'BraveSoftware/Brave-Browser/Application/brave.exe',
    'Google/Chrome/Application/chrome.exe',
    'Microsoft/Edge/Application/msedge.exe',
  ]) {
    for (const root of roots) {
      if (!root || !localWindowsPath(root)) continue
      const path = win32.join(root, relative)
      if (exists(path)) paths.add(path)
    }
  }
  return [...paths]
}

export function chooseBrowser(platform, env, bundled, exists = fileExists) {
  const candidates = browserCandidates(platform, env, bundled, exists)
  return candidates.find((path) => path !== undefined)
}

const require = createRequire(import.meta.url)
let selected
export function browserPath() {
  if (selected) return selected.executablePath
  return chooseBrowser(
    process.platform,
    process.env,
    require('playwright').chromium.executablePath(),
  )
}

// An executable on disk can be corrupt or unable to start under the local sandbox.
export async function verifyCandidate(chromium, paths, log = console.log) {
  let retried = false
  for (const executablePath of paths) {
    const label = executablePath
      ? {
          'brave.exe': 'Brave',
          'chrome.exe': 'Chrome or Chromium',
          'msedge.exe': 'Microsoft Edge',
        }[win32.basename(executablePath).toLowerCase()] || 'local browser'
      : 'Playwright default Chromium'
    // A cold renderer can exceed its first timeout. Keep a single retry budget
    // across all candidates and never retry a denial or a broken executable.
    for (;;) {
      let browser
      let stage = 'launch'
      try {
        browser = await chromium.launch({
          executablePath,
          chromiumSandbox: true,
          timeout: 10000,
          args: ['--disable-background-networking', '--host-resolver-rules=MAP * ~NOTFOUND'],
        })
        stage = 'offline page'
        const page = await browser.newPage({
          offline: true,
          serviceWorkers: 'block',
          viewport: { width: 320, height: 480 },
        })
        stage = 'render'
        await page.setContent('<title>Prism</title><main>Offline renderer check</main>', {
          timeout: 5000,
        })
        if ((await page.title()) !== 'Prism') throw Error()
        stage = 'screenshot'
        const screenshot = await page.screenshot({ type: 'jpeg', timeout: 5000 })
        if (!screenshot.length) throw Error()
        log('Offline rendering and screenshot OK. Chromium ' + browser.version() + ' via ' + label)
        return { executablePath }
      } catch (error) {
        // Raw browser errors may include profile directories and command lines.
        if (error?.name === 'TimeoutError' && !retried) {
          retried = true
          log(label + ' timed out during ' + stage + '. Retrying once with the same sandbox.')
          continue
        }
        log(
          'Browser unavailable or unable to render: ' +
            label +
            ' (' +
            stage +
            (error?.name === 'TimeoutError' ? ' timeout' : ' failed') +
            ')',
        )
        break
      } finally {
        await browser?.close().catch(() => {})
      }
    }
  }
  throw Error(
    'No working sandboxed browser. Check CHROME_PATH and run Setup-Prism.bat to repair Chromium. See SETUP.md.',
  )
}

export async function check(log = console.log) {
  if (selected) return
  checkProject()
  if (Number(process.versions.node.split('.')[0]) < 22) throw Error('Install Node.js 22 or newer.')
  log('Node.js ' + process.version + ' ' + process.platform + ' ' + process.arch)
  let chromium
  try {
    chromium = require('playwright').chromium
    require('axe-core')
    require('ipaddr.js')
  } catch {
    throw Error(
      'Dependencies are missing or damaged. Run Setup-Prism.bat or npm ci in the project folder.',
    )
  }
  selected = await verifyCandidate(
    chromium,
    browserCandidates(process.platform, process.env, chromium.executablePath()),
    log,
  )
}

async function main() {
  if (process.argv.includes('--setup-check')) {
    checkProject()
    checkFolder(fileURLToPath(new URL('.', import.meta.url)))
    console.log('Project folder accepts files.')
    return
  }
  await check()
  if (process.env.PRISM_WINDOWS_START === '1' && process.platform === 'win32') {
    const { start } = await import('./server.mjs')
    await start(true)
  }
}

// Avoid top-level await. The Windows launcher imports the server, which also imports this module.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error.message)
    process.exitCode = 1
  })
}
