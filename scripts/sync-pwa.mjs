import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
const at = path => new URL('../' + path, import.meta.url)
const read = path => readFileSync(at(path), 'utf8')
function sync(path, text) {
  if (read(path) === text) return
  if (process.argv.includes('--check')) throw Error('Run node scripts/sync-pwa.mjs to update ' + path)
  writeFileSync(at(path), text)
}
const input = read('public/catalog.js').replaceAll('\r\n', '\n')
if (/<\/script/i.test(input)) throw Error('Cannot embed a script closing tag')
const markers = /        \/\/ BEGIN generated catalog[\s\S]*?        \/\/ END generated catalog/g
const page = read('docs/index.html').replaceAll('\r\n', '\n')
if (page.match(markers)?.length !== 1) throw Error('Missing or ambiguous catalog markers')
const body = input.trimEnd().split('\n').map(line => line && '        ' + line).join('\n')
const rendered = page.replace(markers, () => [
  '        // BEGIN generated catalog', body, '        // END generated catalog',
].join('\n'))
if (rendered !== page) sync('docs/index.html', rendered)
const hash = createHash('sha256').update(rendered)
hash.update(read('docs/manifest.webmanifest').replaceAll('\r\n', '\n'))
for (const size of [180, 192, 512]) hash.update(readFileSync(at('docs/icons/prism-' + size + '.png')))
const worker = read('docs/sw.js')
const pattern = /^const version = '[^']+'$/m
if (!pattern.test(worker)) throw Error('Missing worker version')
sync('docs/sw.js', worker.replace(pattern, "const version = '" + hash.digest('hex').slice(0, 16) + "'"))
