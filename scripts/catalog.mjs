// Dependency-free. Never print file names, translation values or raw parser errors.
import { openSync, fstatSync, readSync, closeSync } from 'node:fs'
import catalog from '../public/catalog.js'

const help = 'Usage: node scripts/catalog.mjs [--strict] [--keys] source.json translation.json'
const args = process.argv.slice(2)
const paths = args.filter(x => !x.startsWith('--'))
const limit = 1024 * 1024

function read(path, side) {
  let bytes
  try {
    const fd = openSync(path, 'r')
    try {
      const stat = fstatSync(fd)
      if (!stat.isFile() || stat.size > limit) throw Error()
      bytes = Buffer.alloc(stat.size)
      let offset = 0
      while (offset < bytes.length) {
        const n = readSync(fd, bytes, offset, bytes.length - offset, null)
        if (!n) throw Error()
        offset += n
      }
      if (readSync(fd, Buffer.alloc(1), 0, 1, null)) throw Error()
    } finally {
      closeSync(fd)
    }
  } catch {
    throw Error('Use a readable ' + side + ' file up to 1 MiB.')
  }
  let text
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    throw Error('Invalid UTF-8 in the ' + side + ' file.')
  }
  return catalog.parseDictionary(text, side)
}

if (args.length === 1 && args[0] === '--help') {
  console.log(help)
} else if (paths.length !== 2 || args.some(x => x.startsWith('--') && !['--strict', '--keys'].includes(x))) {
  console.error(help)
  process.exitCode = 2
} else {
  try {
    const { total, items } = catalog.compareDictionaries(read(paths[0], 'source'), read(paths[1], 'translation'))
    const counts = new Map()
    for (const { reason } of items) counts.set(reason, (counts.get(reason) || 0) + 1)
    console.log(total + ' non-empty source strings, ' + items.length + ' findings')
    for (const [reason, count] of counts) console.log('  ' + reason + ': ' + count)
    if (args.includes('--keys')) {
      for (const { key, reason } of items.slice(0, 250)) console.log(reason + ' — ' + key)
      if (items.length > 250) console.log('Only the first 250 paths are shown.')
    }
    if (items.some(({ reason }) => args.includes('--strict') ||
      /^(Missing key|Empty translation|Type mismatch)/.test(reason))) process.exitCode = 1
  } catch (error) {
    console.error(error.message)
    process.exitCode = 2
  }
}
