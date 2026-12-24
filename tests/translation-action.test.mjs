import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

function fixture(t) {
  const temp = mkdtempSync(join(tmpdir(), 'prism action '))
  t.after(() => rmSync(temp, { recursive: true, force: true }))
  const root = join(temp, 'consumer')
  mkdirSync(root)
  writeFileSync(join(temp, 'private.json'), '{"secret":"example"}')
  writeFileSync(join(root, 'en.json'), '{"checkout":"Pay {amount}"}')
  writeFileSync(join(root, 'தமிழ் demo.json'), '{"checkout":"செலுத்தவும்"}')
  writeFileSync(join(root, 'empty.json'), '{}')
  return { root, run(translation, strict = 'false', placeholders = 'false') {
    return spawnSync(process.execPath, [resolve('scripts/translation-action.mjs')], {
      cwd: temp, encoding: 'utf8', timeout: 15000,
      env: { ...process.env, GITHUB_WORKSPACE: root, INPUT_SOURCE: 'en.json',
        INPUT_TRANSLATION: translation, INPUT_STRICT: strict, INPUT_FAIL_PLACEHOLDERS: placeholders },
    })
  } }
}

test('action uses the consumer checkout and keeps key paths and values private', t => {
  const { run } = fixture(t)
  const review = run('தமிழ் demo.json')
  assert.equal(review.status, 0, review.stderr)
  assert.equal(JSON.parse(review.stdout).review, 1)
  assert.doesNotMatch(review.stdout, /checkout|amount|செலுத்தவும்/)
  assert.equal(run('தமிழ் demo.json', 'true').status, 1)
  assert.equal(run('empty.json').status, 1)
  assert.equal(run('தமிழ் demo.json', 'false', 'true').status, 1)
  assert.equal(run('தமிழ் demo.json', 'false', 'maybe').status, 2)
})

test('action rejects invalid flags and paths outside the checkout without logging them', t => {
  const { root, run } = fixture(t)
  const cases = [['../private.json'], [join(root, 'en.json')], ['en.json', 'yes'], ['absent.json']]
  if (process.platform !== 'win32') {
    symlinkSync('../private.json', join(root, 'link.json'))
    cases.push(['link.json'])
  }
  for (const args of cases) {
    const result = run(...args)
    assert.equal(result.status, 2)
    assert.equal(result.stdout, '')
    assert.doesNotMatch(result.stderr, /private|consumer|secret|absent|link\.json/)
  }
})
