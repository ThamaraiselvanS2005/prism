import { open } from 'node:fs/promises'
import catalog from '../public/catalog.js'

const usage = 'Usage: node scripts/check-translations.mjs SOURCE.json TARGET.json [--baseline OLD_SOURCE.json OLD_TARGET.json] [--strict] [--fail-placeholders] [--keys] [--report-only]'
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
  const index = flags.indexOf('--baseline')
  let baseline
  if (index !== -1) {
    const [, oldSource, oldTarget] = flags.splice(index, 3)
    if (!oldTarget || oldSource.startsWith('--') || oldTarget.startsWith('--')) throw Error(usage)
    baseline = [oldSource, oldTarget]
  }
  if (!target || source.startsWith('--') || target.startsWith('--') ||
      flags.some(f => !['--strict', '--fail-placeholders', '--keys', '--report-only'].includes(f))) throw Error(usage)
  const { items, total } = catalog.compareDictionaries(
    await load(source, 'source'), await load(target, 'translation'))
  const reasons = {}
  for (const { reason } of items) reasons[reason] = (reasons[reason] || 0) + 1
  const review = items.filter(i => i.reason.startsWith('Review ')).length
  const blocks = ({ reason }) => flags.includes('--strict') || !reason.startsWith('Review ') ||
    (flags.includes('--fail-placeholders') && reason === 'Review placeholder differences')
  const current = items.filter(blocks)
  const result = { sourceStrings: total, findings: items.length, review, blocking: current.length, reasons }
  if (baseline) {
    // Compare paths and reasons, so fixing one gap cannot hide a new gap elsewhere.
    const before = catalog.compareDictionaries(
      await load(baseline[0], 'baseline source'), await load(baseline[1], 'baseline translation'))
    const identity = ({ key, reason }) => JSON.stringify([key, reason])
    const previous = new Set(before.items.filter(blocks).map(identity))
    result.baselineBlocking = previous.size
    const added = current.filter(item => !previous.delete(identity(item)))
    result.newBlocking = added.length
    result.resolvedBlocking = previous.size
    if (flags.includes('--keys')) result.newItems = added
  }
  if (flags.includes('--keys')) result.items = items
  // Keep untrusted keys out of CI command syntax, even with --keys.
  console.log(JSON.stringify(result).replaceAll('::', '\\u003a\\u003a').replaceAll('##', '\\u0023\\u0023'))
  if (flags.includes('--report-only')) return 0
  return (result.newBlocking ?? result.blocking) ? 1 : 0
}

try {
  process.exitCode = await run(process.argv.slice(2))
} catch (error) {
  console.error(JSON.stringify({ error: error.message }))
  process.exitCode = 2
}
