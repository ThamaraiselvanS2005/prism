import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { fileURLToPath } from 'node:url'

async function verify(t, env = process.env) {
  const native = process.platform === 'win32'
  const cwd = fileURLToPath(new URL('../', import.meta.url))
  const child = spawn(
    native ? 'cmd.exe' : process.execPath,
    native ? ['/d', '/c', 'Verify-Prism.bat'] : ['scripts/self-test.mjs'],
    { cwd, env },
  )
  t.after(() => {
    if (child.exitCode === null) child.kill()
  })
  let log = ''
  child.stdout.on('data', (b) => (log += b))
  child.stderr.on('data', (b) => (log += b))
  const stopped = once(child, 'close')
  child.stdin.end('\r\n')
  const [code] = await stopped
  assert(!log.includes(cwd))
  assert.doesNotMatch(log, /data:image|127\.0\.0\.1|secret-path|#action|file:\/\//)
  return { code, log }
}

test(
  'installation verifier runs two real checkout batches, exports, then restarts',
  { timeout: 120000 },
  async (t) => {
    const { code, log } = await verify(t)
    assert.equal(code, 0, log)
    assert.match(log, /PASS - Shutdown and restart/)
    assert.match(log, /PASS - 7 checks completed/)
  },
)
test(
  'verification fails cleanly without leaking the overridden executable path',
  { timeout: 15000 },
  async (t) => {
    const { code, log } = await verify(t, { ...process.env, CHROME_PATH: 'secret-path' })
    assert.equal(code, 1, log)
    assert.match(log, /FAIL - Browser and dependencies/)
    assert.doesNotMatch(log, /PASS - /)
  },
)
test('Windows setup keeps the browser probe when an explicit executable skips the download', async () => {
  const script = await readFile(new URL('../Setup-Prism.bat', import.meta.url), 'utf8')
  assert.match(
    script,
    /if defined CHROME_PATH goto checkbrowser\r\nnode .*install chromium[^]*\r\n:checkbrowser\r\nnode browser.mjs \|\| goto failed/,
  )
  const launcher = await readFile(new URL('../Verify-Prism.bat', import.meta.url), 'utf8')
  assert.match(launcher, /cd \/d "%~dp0"/)
  assert.match(launcher, /node scripts\\self-test.mjs\r\nif errorlevel 1 goto failed/)
})
