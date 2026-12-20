import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import engine from '../public/compare.js'
const before = 'examples/before.json',
  after = 'examples/after.json'
const read = (f) => engine.parse(readFileSync(f))
const a = read(before),
  b = read(after)
const edit = (fn) => {
  const x = structuredClone(a)
  fn(x.runs[0], x)
  return x
}
const diff = (x) => engine.compare(a, x).summary
test('match reordered runs and keep language boundaries', () => {
  const x = edit((r, d) => d.runs.reverse())
  assert.equal(diff(x).counts.retained, 19)
  assert.equal(diff(b).counts.absent, 19)
  assert.equal(engine.compare(b, a).summary.counts.added, 19)
})
test('unchanged total reveals selector substitution', () => {
  const s = diff(edit((r) => (r.issues[0].selector = '#other')))
  assert.deepEqual(s.counts, { added: 1, absent: 1, retained: 18, changed: 0, raised: 0 })
  assert.equal(s.exit, 1)
})
test('duplicates and severity pairing independent of order', () => {
  const x = edit((r) => r.issues.push({ ...r.issues[0], severity: 'Low' }))
  const y = structuredClone(x)
  y.runs[0].issues.at(-1).severity = 'Critical'
  y.runs[0].issues.reverse()
  assert.equal(diff(x).counts.added, 1)
  assert.equal(engine.compare(x, y).summary.counts.raised, 1)
  assert.equal(engine.compare(y, x).summary.exit, 2)
})
test('confidence and limited evidence need review', () => {
  for (const fn of [
    (r) => (r.issues[0].confidence = 'different'),
    (r) => r.warnings.push('check'),
    (r) => (r.status = 'Completed with limitations'),
    (r) => (r.language = 'de'),
  ])
    assert.equal(diff(edit(fn)).exit, 2)
})
test('reject malformed, private, incomplete, incompatible or truncated evidence', () => {
  for (const fn of [
    (r, d) => (d.version = '1'),
    (r, d) => (d.cancelled = true),
    (r, d) => (d.privateSummary = true),
    (r, d) => d.runs.pop(),
    (r, d) => (d.runs[1] = r),
    (r) => (r.issues = []),
    (r) => (r.status = 'Partially rendered'),
    (r) => (r.omittedCount = 1),
    (r) => (r.ignored = 1),
    (r) => (r.contentChanged = true),
    (r) => (r.issues[0].rule = 'limit'),
    (r) => (r.settings.spacing = true),
    (r) => (r.settings.future = true),
    (r) => r.width++,
    (r) => (r.lang = 'de'),
    (r) => (r.issues[0].selector = null),
    (r) => (r.issues = Array(501).fill(r.issues[0])),
  ])
    assert.throws(() => diff(edit(fn)), undefined, String(fn))
})
test('web redirects and requested page identity both matter', () => {
  const x = edit((r) =>
    Object.assign(r, {
      source: 'web',
      url: 'https://example.org/private',
      finalUrl: 'https://example.org/login',
    }),
  )
  for (const field of ['finalUrl', 'url']) {
    const y = structuredClone(x)
    y.runs[0][field] += '/'
    assert.throws(() => engine.compare(x, y))
  }
  assert.doesNotMatch(JSON.stringify(engine.compare(x, x).summary), /example.org/)
})
test('snapshot confirmation is required and never passes automatically', () => {
  const x = edit((r) => (r.source = 'snapshot'))
  assert.throws(() => engine.compare(x, x))
  assert.equal(engine.compare(x, x, { sameView: true }).summary.exit, 2)
})
test('input byte and encoding limits', () => {
  for (const v of [Buffer.from([255]), Buffer.from('{'), { byteLength: engine.maxBytes + 1 }])
    assert.throws(() => engine.parse(v))
})
test('CLI produces machine-readable statuses without paths', () => {
  for (const [l, r, n] of [
    [before, after, 0],
    [after, before, 1],
    [before, 'PRIVATE-404.json', 2],
    [before, 'package.json', 2],
  ]) {
    const p = spawnSync(process.execPath, ['scripts/compare.mjs', l, r], { encoding: 'utf8' })
    assert.equal(p.status, n)
    assert.equal(JSON.parse(p.stdout).exit, n)
    assert.doesNotMatch(p.stdout, /PRIVATE|\.json|#action/)
  }
})

test('the distributed comparison matches its sources and fixtures', () => {
  const check = spawnSync(process.execPath, ['scripts/build-compare.mjs', '--check'], {
    encoding: 'utf8',
  })
  assert.equal(check.status, 0, check.stderr)
})

test('Tamil and English deltas stay separate when reversing the sample', () => {
  const result = engine.compare(b, a)
  assert.equal(
    result.rows.filter((row) => row.run.lang === 'ta' && row.state === 'added').length,
    10,
  )
  assert.equal(
    result.rows.filter((row) => row.run.lang === 'en' && row.state === 'added').length,
    9,
  )
})

test('losing a checkout control cannot silently pass as remediation', () => {
  const next = structuredClone(b)
  const r = next.runs[0]
  r.structure.controls--
  r.focusOrder = r.focusOrder.filter((s) => s.selector !== '#action')
  const { summary } = engine.compare(a, next)
  assert.equal(summary.counts.absent, 19)
  assert.equal(summary.exit, 2)
  assert.deepEqual(summary.runs[0].reasons, ['control-count', 'focus-path'])
  assert.equal(summary.runs[1].caution, false)
  assert.equal(engine.compare(next, a).summary.exit, 2)
})

test('flag a changed keyboard sequence even when control counts match', () => {
  for (const change of [
    (r) => r.focusOrder.reverse(),
    (r) => (r.focusOrder[0].selector = '#PRIVATE'),
    (r) => (r.focusOrder[0].direction = 'Shift+Tab'),
  ]) {
    const s = diff(edit(change))
    assert.equal(s.exit, 2)
    assert.deepEqual(s.runs[0].reasons, ['focus-path'])
    assert.doesNotMatch(JSON.stringify(s), /PRIVATE|#qty|#action/)
  }
  assert.equal(diff(edit((r) => r.focusOrder[0].rect.x++)).exit, 0)
})

test('incomplete focus coverage and missing evidence are explicit', () => {
  for (const change of [
    (r) => delete r.structure,
    (r) => delete r.focusOrder,
    (r) => (r.focusOrder = []),
    (r) =>
      r.keyboardNotes.push(
        'Tab stopped at the 16-step limit. Additional controls may be untested.',
      ),
    (r) =>
      r.keyboardNotes.push(
        'Initial focus could not be restored. Inspect the resulting page state.',
      ),
  ]) {
    assert.equal(diff(edit(change)).exit, 2)
  }
  const off = edit((r) => {
    r.settings.keyboard = false
    delete r.focusOrder
    delete r.keyboardNotes
  })
  assert.equal(engine.compare(off, off).summary.exit, 0)
  for (const change of [
    (r) => (r.focusOrder = [null]),
    (r) => (r.structure.controls = -1),
    (r) => (r.keyboardNotes = [{}]),
    (r) => (r.focusOrder = Array(97).fill(r.focusOrder[0])),
  ]) {
    assert.throws(() => diff(edit(change)))
  }
})

test('web comparisons cannot certify a match after query redaction or with legacy reports', () => {
  const page = 'https://example.org/shop'
  const web = (extra) => edit((r) =>
    Object.assign(r, { source: 'web', url: page, finalUrl: page, ...extra }),
  )
  const clean = web({ queryOmitted: false })
  assert.equal(engine.compare(clean, clean).summary.exit, 0)
  for (const other of [web({}), web({ queryOmitted: true }), web({ queryOmitted: 'false' })]) {
    for (const pair of [[clean, other], [other, clean], [other, other]]) {
      const result = engine.compare(...pair).summary
      assert.equal(result.exit, 2)
      assert.deepEqual(result.runs[0].reasons, ['web-identity'])
      assert.doesNotMatch(JSON.stringify(result), /example.org/)
    }
  }
})

test('requested and redirected query values stay out of the reported page identity', async () => {
  const { publicJob } = await import('../runner.mjs')
  const page = 'https://example.org/shop'
  for (const url of [page, page + '?step=cart']) {
    for (const finalUrl of [page, page + '?step=payment']) {
      const info = publicJob({ source: 'web', url }, finalUrl)
      assert.deepEqual(info, {
        source: 'web', url: page, finalUrl: page, queryOmitted: url !== page || finalUrl !== page,
      })
    }
  }
})
