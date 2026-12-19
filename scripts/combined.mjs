// Run with node scripts/combined.mjs. Pass --json to emit a screenshot-bearing
// report to stdout instead of the concise evidence log. Only bundled samples run.
import { pathToFileURL } from 'node:url'
import { execute, plan } from '../runner.mjs'

const mobile = [360, 800]
const desktop = [1440, 900]
const tablet = [768, 1024]
const defaults = {
  layout: true,
  accessibility: true,
  keyboard: false,
  scale: 100,
  expansion: 0,
  spacing: false,
  rtl: false,
}

// Spacing applies the full preset, including 1.5 line height and .12em letter spacing.
// The original Arabic translation already has dir=rtl. Force RTL is a stability check.
export const examples = [
  ['Tamil text size', 'ta', mobile, { scale: 200 }, 'portfolio'],
  ['German expansion', 'de', mobile, { expansion: 50 }, 'portfolio'],
  ['Arabic direction', 'ar', desktop, { rtl: true }, 'dashboard'],
  ['Hindi spacing', 'hi', mobile, { spacing: true }],
  ['English keyboard', 'en', desktop, { keyboard: true }, 'account'],
  ['Tamil line height + spacing', 'ta', tablet, { spacing: true }, 'dashboard'],
  ['Arabic RTL and text size', 'ar', mobile, { rtl: true, scale: 200 }, 'store'],
  ['German letter spacing preset', 'de', desktop, { spacing: true }],
  ['Malayalam capped height', 'ml', mobile, { scale: 200 }],
  ['Telugu spacing', 'te', mobile, { spacing: true }],
  ['Kannada enlargement', 'kn', mobile, { scale: 200 }],
  ['Japanese compact booking', 'ja', [320, 568], { scale: 150 }],
]

export function comparisonJobs([, lang, device, adjustment, scenario], corrected) {
  const source = scenario ? (corrected ? 'lab-fixed' : 'lab') : corrected ? 'fixed' : 'demo'
  const config = { source, scenario, languages: [lang], devices: [device] }
  const settings = { ...defaults, ...adjustment }
  if (!adjustment.keyboard) return plan({ ...config, settings, baseline: true })
  // Keyboard observation does not itself change the layout. Keep an unchanged
  // check as the control and explicitly label the second run as an added check.
  const [before] = plan({ ...config, settings: defaults })
  const [after] = plan({ ...config, settings })
  return [
    { ...before, variant: 'Original' },
    { ...after, variant: 'Adjusted' },
  ]
}

export function validate(job, run) {
  const errors = []
  if (!run || run.error || !['Completed', 'Completed with limitations'].includes(run.status))
    return [run?.error || run?.status || 'Missing run']
  if (
    run.language !== job.lang ||
    run.width !== job.width ||
    run.height !== job.height ||
    run.variant !== job.variant ||
    run.source !== job.source
  )
    errors.push('Incorrect scenario')
  if (!run.screenshot?.startsWith('data:image/')) errors.push('Missing screenshot')
  if (job.settings.keyboard && !run.focusOrder?.length) errors.push('Missing focus trace')
  const fixed = ['lab-fixed', 'fixed'].includes(job.source)
  const clips = run.issues.filter((i) => i.rule === 'text-clip')
  if (fixed && run.issues.length) errors.push('Review findings on corrected example')
  if (!fixed && !run.issues.length) errors.push('Missed planted defects')
  if (
    !fixed &&
    job.lang === 'ml' &&
    job.variant === 'Adjusted' &&
    !clips.some((i) => i.selector === '#book' && /height/i.test(i.description))
  )
    errors.push('Missed vertical clip')
  if (
    !fixed &&
    job.scenario === 'portfolio' &&
    job.variant === 'Adjusted' &&
    !clips.some((i) => i.selector === '#action')
  )
    errors.push('Missed stressed portfolio button clip')
  return errors
}

async function main() {
  const json = process.argv.includes('--json')
  const runs = []
  const failures = []
  let planned = 0
  for (const example of examples) {
    const jobs = [false, true].flatMap((corrected) => comparisonJobs(example, corrected))
    planned += jobs.length
    const results = []
    await execute(jobs, new AbortController().signal, ({ run }) => {
      if (run) results.push(run)
    })
    if (results.length !== jobs.length) failures.push(example[0] + ' incomplete batch')
    for (const [i, job] of jobs.entries()) {
      const run = results[i]
      const errors = validate(job, run)
      const id = [
        example[0],
        job.lang,
        job.width + 'x' + job.height,
        job.source,
        job.scenario || 'booking',
        job.variant,
      ].join(' | ')
      for (const error of errors) failures.push(id + ' | ' + error)
      if (!run) continue
      if (json) runs.push(run)
      else
        console.log(
          [
            id,
            run.status,
            [
              job.settings.scale + '% text',
              job.settings.expansion ? '+' + job.settings.expansion + '% simulated' : '',
              job.settings.spacing ? 'spacing preset' : '',
              job.settings.rtl ? 'forced RTL' : '',
              job.settings.keyboard ? 'keyboard' : '',
            ]
              .filter(Boolean)
              .join(', '),
            'focus ' + (run.focusOrder?.length || 0),
            'sampled text nodes ' + (run.fontSample?.sampled ?? 'unknown'),
            run.issues.map((i) => i.rule + '@' + i.selector).join(', ') || 'no findings',
            run.warnings?.join(' ') || '',
          ].join(' | '),
        )
    }
  }
  if (json) console.log(JSON.stringify({ version: '0.5.0', runs, planned }))
  else
    console.log(
      examples.length +
        ' combinations, ' +
        planned +
        ' planned scans, ' +
        failures.length +
        ' failed assertions',
    )
  if (failures.length) {
    for (const failure of failures) console.error(failure)
    process.exitCode = 1
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main()
