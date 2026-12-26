import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

function call(...args) {
  return spawnSync(process.execPath, ['scripts/check-translations.mjs', ...args], { encoding: 'utf8' })
}
function pair(t, a, b) {
  const dir = mkdtempSync(join(tmpdir(), 'prism files-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return [a, b].map((content, i) => {
    const file = join(dir, i + '.json')
    writeFileSync(file, content)
    return file
  })
}
test('bundled translations have one blocking issue and two review findings', () => {
  const r = call('examples/en.json', 'examples/de.json')
  assert.equal(r.status, 1, r.stderr)
  const report = JSON.parse(r.stdout)
  assert.equal(report.blocking, 1)
  assert.equal(report.review, 2)
  assert.doesNotMatch(r.stdout, /cart|heading|Hallo|guest/)
})
test('report-only preserves findings and baseline counts but exits zero', t => {
  const [source, blank] = pair(t, '{"pay":"Pay"}', '{"pay":""}')
  for (const flags of [[], ['--baseline', source, source]]) {
    const normal = call(source, blank, ...flags)
    const report = call(source, blank, ...flags, '--report-only')
    assert.equal(normal.status, 1)
    assert.equal(report.status, 0, report.stderr)
    assert.equal(report.stdout, normal.stdout)
    const counts = JSON.parse(report.stdout)
    assert.equal(counts.blocking, 1)
    if (flags.length) assert.equal(counts.newBlocking, 1)
  }
})

test('report-only keeps strict and placeholder policies in the report', t => {
  const args = pair(t, '{"pay":"Pay {cost}"}', '{"pay":"Payer"}')
  for (const policy of ['--strict', '--fail-placeholders']) {
    const normal = call(...args, policy, '--keys')
    const report = call(...args, policy, '--keys', '--report-only')
    assert.equal(normal.status, 1)
    assert.equal(report.status, 0, report.stderr)
    assert.equal(report.stdout, normal.stdout)
    assert.equal(JSON.parse(report.stdout).blocking, 1)
  }
})

test('report-only still rejects invalid files and arguments', t => {
  const [source, bad] = pair(t, '{"pay":"Pay"}', '{')
  for (const args of [
    [source, bad],
    [source, bad + '.missing'],
    [source, source, '--unknown'],
    [source, source, '--baseline', source, bad],
  ]) {
    const result = call(...args, '--report-only')
    assert.equal(result.status, 2)
    assert.equal(result.stdout, '')
    assert.ok(JSON.parse(result.stderr).error)
    assert.equal(result.stderr, call(...args).stderr)
  }
})

test('renamed placeholder is advisory unless strict, reordered names pass', t => {
  const args = pair(t, '{"x":"{a} {b}"}', '{"x":"{b} {c}"}')
  assert.equal(call(...args).status, 0)
  assert.equal(call(...args, '--strict').status, 1)
  writeFileSync(args[1], '{"x":"{b} {a}"}')
  assert.equal(call(...args, '--strict').status, 0)
})
test('keys are opt-in, never values, workflow syntax escaped', t => {
  const args = pair(t, '{"::error::##vso":"private value"}', '{}')
  const r = call(...args, '--keys')
  assert.equal(r.status, 1)
  assert.doesNotMatch(r.stdout, /::|##|private value/)
  assert.equal(JSON.parse(r.stdout).items[0].key, '::error::##vso')
})
test('invalid inputs report exit 2 without printing file paths or contents', t => {
  const args = pair(t, '{}', '{}')
  for (const invalid of ['{"x":1,"x":2}', '[1]', '{', Buffer.from([255]), Buffer.alloc(1048577)]) {
    writeFileSync(args[1], invalid)
    const r = call(...args)
    assert.equal(r.status, 2)
    assert.equal(r.stdout, '')
    assert.ok(JSON.parse(r.stderr).error)
    assert.ok(!r.stderr.includes(args[1]))
  }
  assert.equal(call(...args, '--unknown').status, 2)
  assert.equal(call('--help').status, 0)
})

test('Tamil browser sample has the same three findings as the CLI fixtures', () => {
  const source = 'examples/catalog/en.json'
  const result = call(source, 'examples/catalog/incomplete.json')
  assert.equal(result.status, 1)
  assert.deepEqual(JSON.parse(result.stdout).reasons, {
    'Review placeholder differences': 1, 'Missing key': 1, 'Empty translation': 1,
  })
  assert.equal(call(source, 'examples/catalog/ta.json', '--strict').status, 0)
})

test('block lost anonymous placeholders separately from unchanged phrases', t => {
  const sample = value => JSON.stringify({ app: { restart: value, label: 'Shared label' } })
  const args = pair(t, sample('Restart {} then {}'), sample('Reiniciar {}'))
  assert.equal(call(...args).status, 0)
  const checked = call(...args, '--fail-placeholders')
  assert.equal(checked.status, 1)
  const report = JSON.parse(checked.stdout)
  assert.equal(report.reasons['Review placeholder differences'], 1)
  assert.equal(report.reasons['Review identical phrase'], 1)
  assert.equal(report.blocking, 1)
  assert.equal(JSON.parse(call(...args, '--strict', '--fail-placeholders').stdout).blocking, 2)
  for (const text of ['Reiniciar {} y {}', 'Reiniciar {{}} {} y {}']) {
    writeFileSync(args[1], sample(text))
    assert.equal(call(...args, '--fail-placeholders').status, 0)
  }
})
