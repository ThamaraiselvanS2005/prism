import { open } from 'node:fs/promises'
import engine from '../public/compare.js'
async function load(path) {
  const f = await open(path, 'r')
  try {
    const s = await f.stat()
    if (!s.isFile() || s.size > engine.maxBytes) throw Error()
    const data = Buffer.alloc(s.size)
    let n = 0
    while (n < data.length) {
      const { bytesRead } = await f.read(data, n, data.length - n, n)
      if (!bytesRead) throw Error()
      n += bytesRead
    }
    if ((await f.stat()).size !== n) throw Error()
    return engine.parse(data)
  } finally {
    await f.close()
  }
}
const args = process.argv.slice(2)
if (args[0] === '--help')
  console.log(
    'node scripts/compare.mjs before.json after.json [--same-view]\n0 no new findings, 1 new or higher severity, 2 review or blocked. Output contains counts only.',
  )
else {
  let reports
  try {
    if (args.length !== 2 && !(args.length === 3 && args[2] === '--same-view')) throw Error()
    reports = [await load(args[0]), await load(args[1])]
    const { summary } = engine.compare(...reports, { sameView: args.length === 3 })
    console.log(JSON.stringify(summary))
    process.exitCode = summary.exit
  } catch (e) {
    console.log(
      JSON.stringify({
        schema: 1,
        exit: 2,
        blocked: true,
        reason: reports ? e.message : 'Check both file paths, sizes and JSON syntax. See --help.',
      }),
    )
    process.exitCode = 2
  }
}
