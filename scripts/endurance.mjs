// Run separately from npm test. Sample this worker's remaining child processes on Linux.
import { runBatch } from '../batch.mjs'
import {execute,plan} from '../runner.mjs'
import { readFile, readdir } from 'node:fs/promises'
import { setTimeout as wait } from 'node:timers/promises'
import assert from 'node:assert/strict'
async function children() {
  if (process.platform !== 'linux') return null
  const tasks = await readdir('/proc/self/task')
  const pids = await Promise.all(
    tasks.map((id) => readFile('/proc/self/task/' + id + '/children', 'utf8').catch(() => '')),
  )
  return new Set(pids.join(' ').split(/\s+/).filter(Boolean)).size
}
const batches = Number(process.argv[2] ?? 20)
assert(Number.isInteger(batches) && batches >= 4 && batches <= 100, 'Choose 4 to 100 batches')
const memory = () =>
  Object.fromEntries(
    Object.entries(process.memoryUsage()).map(([key, n]) => [key, Math.round(n / 1048576)]),
  )
const start = await children()
console.log(JSON.stringify({ initialMiB: memory(), children: start }))
let cancelled = 0
let completed = 0
for (let i = 1; i <= batches; i++) {
  const stop = new AbortController()
  const payload = {
    source: i % 2 ? 'lab' : 'lab-fixed',
    scenario: 'store',
    languages: ['ta', 'en'],
    devices: [[360, 800]],
    baseline: true,
    settings: {
      keyboard: false,
      layout: true,
      accessibility: true,
      spacing: false,
      rtl: false,
      scale: 200,
      expansion: 0,
    },
  }
  let count = 0
  let bytes = 0,
    peakMiB = 0
  const begin = performance.now()
  const sample = setInterval(() => {
    peakMiB = Math.max(peakMiB, memory().rss)
  }, 50)
  sample.unref()
  const observe = ({ run }) => {
    if (!run) return
    assert.equal(run.status, 'Completed')
    count++
    bytes += run.screenshot.length
    if (i % 4 === 0) stop.abort()
  }
  if(process.argv.includes('--direct')) await execute(plan(payload),stop.signal,observe)
  else await runBatch(payload,stop.signal,observe)
  clearInterval(sample)
  if (stop.signal.aborted) cancelled++
  assert.equal(count, i % 4 === 0 ? 1 : 4)
  completed += count
  await wait(120)
  const active = await children()
  console.log(
    JSON.stringify({
      batch: i,
      elapsedMs: Math.round(performance.now() - begin),
      peakMiB,
      imageChars: bytes,
      memoryMiB: memory(),
      count,
      cancelled: stop.signal.aborted,
      workerMiB: Math.round(process.memoryUsage().rss / 1048576),
      children: active,
    }),
  )
  assert.equal(active, start)
}
console.log(completed, 'finished scans,', cancelled, 'cancellations in', batches, 'batches')
