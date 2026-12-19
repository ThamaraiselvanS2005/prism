import { readFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import engine from '../public/compare.js'
const report = JSON.parse(readFileSync('examples/before.json'))
const base = report.runs[0]
report.planned = 12
report.runs = Array.from({ length: 12 }, (_, k) => ({
  ...base,
  width: 360 + k,
  issues: Array.from({ length: 500 }, (_, i) => ({ ...base.issues[0], selector: '#control-' + i })),
}))
const next = structuredClone(report)
for (const r of next.runs) r.issues[0].selector = '#new'
const times = []
for (let i = 0; i < 15; i++) {
  const t = performance.now()
  const { summary } = engine.compare(report, next)
  times.push(performance.now() - t)
  assert.deepEqual(summary.counts, { added: 12, absent: 12, raised: 0, changed: 0, retained: 5988 })
}
times.sort((a, b) => a - b)
console.log(
  process.version,
  process.platform,
  process.arch,
  'min, median, max (ms)',
  [times[0], times[7], times[14]].map((x) => x.toFixed(1)),
)
