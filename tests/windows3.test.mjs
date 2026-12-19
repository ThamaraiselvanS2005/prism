import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { browserCandidates, checkFolder, verifyCandidate, browserPath } from '../browser.mjs'
import { createServer } from '../server.mjs'

async function temp(t) {
  const path = await mkdtemp(join(tmpdir(), 'Prism test & (folder) ! '))
  t.after(() => rm(path, { recursive: true, force: true }))
  return path
}

test('setup probe accepts spaces and punctuation, cleans up and reports non-writable locations', async (t) => {
  const path = await temp(t)
  checkFolder(path)
  assert.deepEqual(await readdir(path), [])
  assert.throws(() => checkFolder(join(path, 'missing')), /Documents/)
})

test('batch scripts avoid delayed expansion and use checked Node and folder paths', async () => {
  for (const action of ['Setup', 'Check', 'Start']) {
    const file = action === 'Check' ? 'Check-System.bat' : action + '-Prism.bat'
    const script = await readFile(new URL('../' + file, import.meta.url), 'utf8')
    assert.match(script, /setlocal DisableDelayedExpansion/i)
    assert.match(script, /cd \/d "%~dp0"/)
    assert.match(script, /process\.versions\.node[^\r\n]*>= 22/)
    if (action !== 'Start') assert.match(script, /browser\.mjs --setup-check/)
    if (action === 'Setup') {
      assert(script.indexOf('--setup-check') < script.indexOf('npm.cmd ci'))
      assert.match(script, /npm.cmd ci.*--offline/)
    }
  }
})

test('Windows fallback finds Brave Chrome and Edge once each, explicit overrides stay local', () => {
  const env = {
    ProgramFiles: 'C:\\Program Files',
    'ProgramFiles(x86)': 'C:\\Program Files',
    LOCALAPPDATA: '\\\\other\\network',
  }
  const paths = browserCandidates('win32', env, 'bundled', () => true)
  assert.equal(paths.length, 5)
  assert.equal(paths[0], 'bundled')
  assert.equal(paths[1], undefined)
  assert.match(paths[2], /brave\.exe$/)
  assert.match(paths[3], /chrome\.exe$/)
  assert.match(paths[4], /msedge\.exe$/)
  for (const CHROME_PATH of ['brave.exe', '\\\\other\\share\\chrome.exe', 'D:browser.exe'])
    assert.throws(
      () => browserCandidates('win32', { CHROME_PATH }, 'bundled', () => true),
      /CHROME_PATH/,
    )
  assert.deepEqual(
    browserCandidates('win32', { ...env, CHROME_PATH: paths[4] }, 'bundled', () => true),
    [paths[4]],
  )
})

test('damaged browser and failed screenshot trigger a sandboxed fallback, with cleanup', async () => {
  const closed = [],
    tried = []
  const stub = {
    launch: async (options) => {
      const name = options.executablePath
      tried.push(name)
      assert.equal(options.chromiumSandbox, true)
      if (name === 'damaged') throw Error('missing library')
      return {
        newPage: async ({ offline }) => {
          assert.equal(offline, true)
          return {
            setContent: async () => {},
            title: async () => 'Prism',
            screenshot: async () => Buffer.alloc(name === 'bad-shot' ? 0 : 1),
          }
        },
        close: async () => {
          closed.push(name)
        },
        version: () => 'stub',
      }
    },
  }
  const result = await verifyCandidate(stub, ['damaged', 'bad-shot', 'working', 'unused'], () => {})
  assert.equal(result.executablePath, 'working')
  assert.deepEqual(tried, ['damaged', 'bad-shot', 'working'])
  assert.deepEqual(closed, ['bad-shot', 'working'])
  await assert.rejects(
    verifyCandidate(stub, ['damaged'], () => {}),
    /Setup-Prism/,
  )
})

test(
  'real Chromium fallback renders and captures after missing executable',
  { timeout: 30000 },
  async (t) => {
    const path = await temp(t)
    const notices = []
    const expected = browserPath()
    const result = await verifyCandidate(chromium, [join(path, 'missing.exe'), expected], (msg) =>
      notices.push(msg),
    )
    assert.equal(result.executablePath, expected)
    assert.match(notices[0], /unavailable/)
    assert.match(notices.at(-1), /screenshot OK/)
  },
)

test(
  'two desktop launches reuse the same port after shutdown from a path containing spaces',
  { timeout: 45000 },
  async (t) => {
    const cwd = await temp(t)
    const reservation = createServer().listen(0, '127.0.0.1')
    await once(reservation, 'listening')
    const port = reservation.address().port
    await new Promise((resolve) => reservation.close(resolve))
    const url = 'http://127.0.0.1:' + port
    for (let i = 0; i < 2; i++) {
      const child = spawn(
        process.execPath,
        [fileURLToPath(new URL('../server.mjs', import.meta.url))],
        { cwd, env: { ...process.env, PRISM_PORT: String(port) }, stdio: ['ignore', 'pipe', 'pipe'] },
      )
      t.after(() => {
        if (!child.killed && child.exitCode === null) child.kill()
      })
      const started = once(child.stdout, 'data')
      const stopped = once(child, 'close')
      const [line] = await Promise.race([started, stopped])
      assert(String(line).includes(url))
      const response = await fetch(url, { headers: { connection: 'close' } })
      assert.equal(response.status, 200)
      assert.match(await response.text(), /Prism/)
      child.kill('SIGTERM')
      const [code] = await stopped
      if (process.platform !== 'win32') assert.equal(code, 0)
    }
  },
)
