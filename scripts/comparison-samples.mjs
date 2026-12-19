// Generate only from the two bundled shop fixtures, never user reports.
import { plan, execute } from '../runner.mjs'
import { writeFile } from 'node:fs/promises'
const settings = {
  scale: 200,
  expansion: 0,
  spacing: false,
  rtl: false,
  layout: true,
  accessibility: true,
  keyboard: true,
}
for (const source of ['lab', 'lab-fixed']) {
  const runs = []
  const jobs = plan({
    source,
    scenario: 'store',
    languages: ['en', 'ta'],
    baseline: true,
    devices: [[360, 800]],
    settings,
  })
  await execute(jobs, new AbortController().signal, ({ run }) => {
    if (!run) return
    if (run.status !== 'Completed') throw Error('Example scan incomplete')
    const { screenshot, elapsedMs, ...rest } = run
    runs.push(rest)
  })
  if (runs.length !== 4) throw Error('Missing sample')
  const path = 'examples/' + (source === 'lab' ? 'before' : 'after') + '.json'
  await writeFile(
    path,
    JSON.stringify(
      { version: '0.5.0', planned: 4, cancelled: false, screenshotsOmitted: true, runs },
      null,
      2,
    ) + '\n',
    { flag: 'wx' },
  )
}
