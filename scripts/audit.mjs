// Developer entry point. Only replay a captured DOM or a bundled example.
// Never accept arbitrary URLs, scripts, browser options or file paths from the network.
import { readFile, stat, writeFile, mkdir, mkdtemp } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { plan, execute } from '../runner.mjs'
import { browserPath } from '../browser.mjs'
import { snapshot } from './snapshot.mjs'

const defaults = {
  scale: 200,
  expansion: 0,
  spacing: false,
  rtl: false,
  layout: true,
  accessibility: true,
  keyboard: true,
  focusLimit: 16,
}
export async function scanSnapshot(
  html,
  {
    authorized = false,
    lang = 'en',
    width = 360,
    height = 800,
    settings = {},
    signal,
    baseline = true,
  } = {},
) {
  const jobs = plan({
    source: 'snapshot',
    authorized,
    html,
    languages: [lang],
    devices: [[width, height]],
    settings: { ...defaults, ...settings },
    baseline,
  })
  return collect(jobs, signal)
}
export async function scanState(page, options) {
  if (options?.authorized !== true)
    throw Error('Use authorized: true only for a view you have permission to capture.')
  return scanSnapshot(
    await snapshot(page, {
      syntheticChoices: options.syntheticChoices,
      syntheticImages: options.syntheticImages,
    }),
    options,
  )
}
async function collect(jobs, signal = new AbortController().signal) {
  const runs = []
  await execute(jobs, signal, (event) => {
    if (event.run) runs.push(event.run)
  })
  return { version: '0.5.0', planned: jobs.length, cancelled: signal.aborted, runs }
}

// Reuse the same offline renderer and privacy filter as the interactive app.
export async function saveReports(report, { privateSummary = true, parent = 'reports' } = {}) {
  if (!report.runs.length) throw Error('No scans completed.')
  const b = await chromium.launch({ chromiumSandbox: true, executablePath: browserPath() })
  try {
    const p = await b.newPage({ offline: true, serviceWorkers: 'block' })
    p.setDefaultTimeout(12000)
    await p.setContent('<!doctype html><html lang="en"><title>Prism</title><main></main></html>')
    const asset = (name) => fileURLToPath(new URL('../public/' + name, import.meta.url))
    const style = await p.addStyleTag({ path: asset('report.css') })
    await style.evaluate((el) => (el.id = 'prism-report'))
    await p.addScriptTag({ path: asset('report.js') })
    await p.evaluate((data) => showReport(document.querySelector('main'), data), report)
    if (privateSummary) await p.check('.r-private')
    await mkdir(parent, { recursive: true, mode: 0o700 })
    const out = await mkdtemp(join(parent, 'prism-'))
    for (const format of ['JSON', 'CSV', 'HTML']) {
      const next = p.waitForEvent('download')
      await p.getByText('Export ' + format, { exact: true }).click()
      const download = await next
      await writeFile(
        join(out, 'report.' + format.toLowerCase()),
        await readFile(await download.path()),
        { flag: 'wx', mode: 0o600 },
      )
    }
    return out
  } finally {
    await b.close()
  }
}
async function cli(args) {
  console.log('Prism 0.5.0')
  const flags = new Set(args)
  if (flags.has('--help')) {
    console.log(
      'node scripts/audit.mjs --demo\nnode scripts/audit.mjs --snapshot file.html --authorized --lang ta [--private] [--fail-on-findings]',
    )
    return
  }
  const seen = new Set()
  for (let i = 0; i < args.length; i++) {
    const key = args[i]
    if (
      seen.has(key) ||
      ![
        '--demo',
        '--snapshot',
        '--authorized',
        '--lang',
        '--full',
        '--private',
        '--fail-on-findings',
      ].includes(key)
    )
      throw Error('Unknown or repeated option. Use --help.')
    seen.add(key)
    if (['--snapshot', '--lang'].includes(key) && (!args[++i] || args[i].startsWith('--')))
      throw Error('Missing value for ' + key)
  }
  if (flags.has('--demo') && (flags.has('--snapshot') || flags.has('--lang')))
    throw Error('Choose either the demo or a snapshot.')
  const file = args[args.indexOf('--snapshot') + 1]
  const controller = new AbortController()
  const cancel = () => controller.abort()
  process.once('SIGINT', cancel)
  let data
  try {
    if (flags.has('--demo') && !flags.has('--snapshot')) {
      data = await collect(
        plan({
          source: 'lab',
          scenario: 'store',
          languages: ['en', 'ta'],
          devices: [[360, 800]],
          settings: defaults,
          baseline: true,
        }),
        controller.signal,
      )
    } else {
      if (!flags.has('--authorized') || !flags.has('--snapshot') || !file || file.startsWith('--'))
        throw Error('Choose --demo or use --snapshot file.html --authorized for your own file.')
      const info = await stat(file)
      if (!info.isFile() || info.size > 1048576)
        throw Error('Use a regular UTF-8 HTML file up to 1 MiB.')
      const html = new TextDecoder('utf-8', { fatal: true }).decode(await readFile(file))
      const lang = flags.has('--lang') ? args[args.indexOf('--lang') + 1] : 'en'
      data = await scanSnapshot(html, { lang, authorized: true, signal: controller.signal })
    }
  } finally {
    process.removeListener('SIGINT', cancel)
  }
  if (!data.runs.length && data.cancelled) {
    process.exitCode = 130
    return
  }
  const path = await saveReports(data, {
    privateSummary: flags.has('--private') || (flags.has('--snapshot') && !flags.has('--full')),
  })
  console.log('Saved', resolve(path))
  for (const r of data.runs) console.log(r.lang, r.variant, r.status, r.issues.length, 'occurrences')
  if (data.cancelled) process.exitCode = 130
  else if (data.runs.some((r) => r.error || r.status === 'Partially rendered')) process.exitCode = 2
  else if (flags.has('--fail-on-findings') && data.runs.some((r) => r.issues.length))
    process.exitCode = 1
}
if (process.argv[1] === fileURLToPath(import.meta.url))
  cli(process.argv.slice(2)).catch((e) => {
    console.error(e.message)
    process.exitCode = 2
  })
