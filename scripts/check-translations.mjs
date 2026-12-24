import { open } from 'node:fs/promises'
import catalog from '../public/catalog.js'

const usage = 'Usage: node scripts/check-translations.mjs SOURCE.json TARGET.json [--strict] [--fail-placeholders] [--keys]'
const limit = 1024 * 1024
async function load(path, side) {
  let file, raw
  try {
    file = await open(path, 'r')
    const stat = await file.stat()
    if (!stat.isFile() || stat.size > limit) throw Error()
    // Bound reads even if a file changes after stat.
    const data = Buffer.alloc(limit + 1)
    let used = 0
    while (used <= limit) {
      const { bytesRead } = await file.read(data, used, data.length - used)
      if (!bytesRead) break
      used += bytesRead
    }
    if (used > limit) throw Error()
    raw = new TextDecoder('utf-8', { fatal: true }).decode(data.subarray(0, used))
  } catch {
    throw Error('Choose a readable UTF-8 ' + side + ' file up to 1 MiB.')
  } finally {
    await file?.close()
  }
  return catalog.parseDictionary(raw, side)
}

async function run(args) {
  if (args.length === 1 && args[0] === '--help') {
    console.log(usage)
    return 0
  }
  const [source, target, ...flags] = args
  if (!target || source.startsWith('--') || target.startsWith('--') ||
      flags.some(f => !['--strict', '--fail-placeholders', '--keys'].includes(f))) throw Error(usage)
  const { items, total } = catalog.compareDictionaries(
    await load(source, 'source'), await load(target, 'translation'))
  const reasons = {}
  for (const { reason } of items) reasons[reason] = (reasons[reason] || 0) + 1
  const review = items.filter(i => i.reason.startsWith('Review ')).length
  const promoted = flags.includes('--fail-placeholders') ? reasons['Review placeholder differences'] || 0 : 0
  const blocking = flags.includes('--strict') ? items.length : items.length - review + promoted
  const result = { sourceStrings: total, findings: items.length, review, blocking, reasons }
  if (flags.includes('--keys')) result.items = items
  // Keep untrusted keys out of CI command syntax, even with --keys.
  console.log(JSON.stringify(result).replaceAll('::', '\\u003a\\u003a').replaceAll('##', '\\u0023\\u0023'))
  return blocking ? 1 : 0
}

try {
  process.exitCode = await run(process.argv.slice(2))
} catch (error) {
  console.error(JSON.stringify({ error: error.message }))
  process.exitCode = 2
}
