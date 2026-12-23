import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

function run(t, a, b, ...flags) {
  const dir = mkdtempSync(join(tmpdir(), 'prism-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const files = [a,b].map((text,i) => {
    const path = join(dir, 'private-file-' + i)
    writeFileSync(path, text)
    return path
  })
  const r = spawnSync(process.execPath, ['scripts/catalog.mjs', ...flags, ...files], { encoding:'utf8' })
  assert.doesNotMatch(r.stdout + r.stderr, /private-file|SENSITIVE/)
  return r
}
test('Unicode values and reordered named placeholders pass', t => {
  assert.equal(run(t,'{"a":"Hi {x} {y}"}','{"a":"வணக்கம் {y} {x}"}','--strict').status,0)
})
test('fail structural problems without printing customer data', t => {
  const r = run(t,'{"account":{"a":"SENSITIVE","b":"go","c":"go"}}','{"account":{"b":"","c":1}}')
  assert.equal(r.status,1)
  assert.doesNotMatch(r.stdout,/account/)
  for (const s of ['Missing key','Empty translation','Type mismatch']) assert.ok(r.stdout.includes(s))
})
test('placeholder warnings are advisory unless strict, paths are opt in', t => {
  const args = ['{"name":"Hi {name}"}','{"name":"SENSITIVE"}']
  assert.equal(run(t,...args).status,0)
  const r = run(t,...args,'--strict','--keys')
  assert.equal(r.status,1)
  assert.match(r.stdout,/placeholder differences — name/)
})
test('duplicate keys, malformed UTF-8, oversize or invalid input fail privately', t => {
  for (const raw of ['{"a":1,"a":2}',Buffer.from([255]),' '.repeat(1048577),'{"SENSITIVE":']) {
    assert.equal(run(t,'{}',raw).status,2)
  }
})
