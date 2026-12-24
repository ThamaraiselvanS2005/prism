import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

function setup(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'prism baseline '))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const write = (file, data) => writeFileSync(join(cwd, file), JSON.stringify(data))
  write('en.json', { private: 'value', pay: 'Pay {cost}' })
  write('old.json', { pay: 'Payer {cost}' })
  const run = (...args) => spawnSync(process.execPath, [resolve('scripts/check-translations.mjs'),
    'en.json', 'new.json', '--baseline', 'en.json', 'old.json', ...args], { cwd, encoding: 'utf8' })
  const action = (env) => spawnSync(process.execPath, [resolve('scripts/translation-action.mjs')], {
    cwd, encoding: 'utf8', env: { ...process.env, GITHUB_WORKSPACE: cwd,
      INPUT_SOURCE: 'en.json', INPUT_TRANSLATION: 'new.json', INPUT_BASELINE_SOURCE: 'en.json',
      INPUT_BASELINE_TRANSLATION: 'old.json', ...env },
  })
  return { write, run, action, cwd }
}

test('unchanged debt passes, equal totals with a new gap fail, repairs pass', t => {
  const { write, run, action } = setup(t)
  write('new.json', { pay: 'Payer {cost}' })
  assert.equal(run().status, 0)
  assert.equal(action().status, 0)
  write('new.json', { private: 'valeur' })
  const result = action()
  assert.equal(result.status, 1)
  assert.doesNotMatch(result.stdout, /private|pay|cost|valeur/i)
  const { blocking, baselineBlocking, newBlocking, resolvedBlocking } = JSON.parse(result.stdout)
  assert.deepEqual([blocking, baselineBlocking, newBlocking, resolvedBlocking], [1, 1, 1, 1])
  assert.deepEqual(JSON.parse(run('--keys').stdout).newItems, [{ key: 'pay', reason: 'Missing key' }])
  write('new.json', { pay: 'Payer {cost}', private: 'valeur' })
  assert.equal(run().status, 0)
  assert.equal(JSON.parse(run().stdout).resolvedBlocking, 1)
})

test('changed reason on the same key and selectable placeholder policy', t => {
  const { write, run, action } = setup(t)
  write('new.json', { private: '', pay: 'Payer {cost}' })
  assert.equal(run().status, 1)
  write('new.json', { pay: 'Payer' })
  assert.equal(run().status, 0)
  assert.equal(run('--strict').status, 1)
  assert.equal(action({ INPUT_FAIL_PLACEHOLDERS: 'true' }).status, 1)
  write('old.json', { pay: 'Payer' })
  assert.equal(run('--fail-placeholders').status, 0)
})

test('reject incomplete, duplicate, invalid or out-of-workspace baselines', t => {
  const { write, run, action, cwd } = setup(t)
  write('new.json', {})
  assert.equal(action({ INPUT_BASELINE_SOURCE: '' }).status, 2)
  assert.equal(action({ INPUT_BASELINE_TRANSLATION: '../outside.json' }).status, 2)
  assert.equal(run('--baseline', 'en.json', 'old.json').status, 2)
  writeFileSync(join(cwd, 'old.json'), '{"private":1,"private":2}')
  assert.equal(run().status, 2)
  assert.doesNotMatch(run().stderr, /private/)
})

test('compare distinct base source and head source beyond the UI display limit', t => {
  const { write, cwd } = setup(t)
  const source = Object.fromEntries(Array.from({ length: 300 }, (_, i) => [i, 'value']))
  write('before.json', source)
  write('en.json', { ...source, added: 'value' })
  write('new.json', {})
  const result = spawnSync(process.execPath, [resolve('scripts/check-translations.mjs'),
    'en.json', 'new.json', '--baseline', 'before.json', 'new.json'], { cwd, encoding: 'utf8' })
  assert.equal(result.status, 1)
  assert.equal(JSON.parse(result.stdout).newBlocking, 1)
})
