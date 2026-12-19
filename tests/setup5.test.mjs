import test from 'node:test'
import assert from 'node:assert/strict'
import { copyFile, mkdtemp, rm, writeFile, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { verifyCandidate, browserCandidates } from '../browser.mjs'
const run = promisify(execFile)

test('setup refuses incomplete and mixed-version extractions before replacing packages', async (t) => {
  const folder = await mkdtemp(join(tmpdir(), 'Prism & setup ! '))
  t.after(() => rm(folder, { recursive: true, force: true }))
  await copyFile(new URL('../browser.mjs', import.meta.url), join(folder, 'browser.mjs'))
  const probe = () => run(process.execPath, ['browser.mjs', '--setup-check'], { cwd: folder })
  await assert.rejects(
    probe,
    (e) => e.code === 1 && /Extract the complete ZIP/.test(e.stderr) && !e.stderr.includes(folder),
  )
  const { stdout } = await run(process.execPath, ['browser.mjs', '--setup-check'])
  assert.match(stdout, /Project folder accepts files/)
  const names = ['package.json', 'package-lock.json']
  for (const name of names) await copyFile(new URL('../' + name, import.meta.url), join(folder, name))
  const manifest = JSON.parse(await readFile(join(folder, 'package.json'), 'utf8'))
  manifest.version = '0.0.1'
  await writeFile(join(folder, 'package.json'), JSON.stringify(manifest))
  await assert.rejects(probe, (e) => e.code === 1 && /version/.test(e.stderr))
})

test('browser diagnostics hide profile paths, and Windows overrides require executable files', async () => {
  const log = []
  const secret =
    'C:\\Users\\private-user\\AppData\\Local\\BraveSoftware\\Brave-Browser\\Application\\brave.exe'
  await assert.rejects(
    verifyCandidate(
      {
        launch: async () => {
          throw Error('bad file')
        },
      },
      [secret],
      (m) => log.push(m),
    ),
  )
  assert.match(log[0], /Brave/i)
  assert.doesNotMatch(log[0], /private-user|AppData/)
  for (const path of ['C:\\browser.cmd', 'C:\\browser.txt', 'C:\\browser.exe:log']) {
    assert.throws(
      () => browserCandidates('win32', { CHROME_PATH: path }, '', () => true),
      /CHROME_PATH/,
    )
  }
})
