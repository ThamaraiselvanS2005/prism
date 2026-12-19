import { plan, execute } from '../runner.mjs'
const languages = 'en ta de ar hi ml te kn fr es ja zh'.split(' ')
for (const source of ['demo', 'fixed']) {
  const jobs = plan({
    source,
    languages,
    devices: [[360, 800]],
    settings: {
      accessibility: true,
      layout: true,
      scale: 200,
      expansion: 0,
      spacing: true,
      rtl: false,
    },
  })
  let n = 0
  await execute(jobs, new AbortController().signal, ({ run: r }) => {
    if (!r) return
    n++
    console.log(source, r.lang, r.status, r.issues.map((i) => i.rule).join(',') || '-', r.warnings)
    if (
      r.error ||
      r.status !== 'Completed' ||
      (source === 'fixed' ? r.issues.length : !r.issues.some((i) => i.rule === 'text-clip'))
    )
      process.exitCode = 1
  })
  if (n !== 12) process.exitCode = 1
}
