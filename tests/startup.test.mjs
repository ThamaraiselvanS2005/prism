import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { readFile } from 'node:fs/promises'
import { createServer, portNumber } from '../server.mjs'
import { chooseBrowser } from '../browser.mjs'

test('Windows browser preferences using simulated paths', () => {
  const local = 'C:\\Users\\Example\\AppData\\Local'
  const brave = local + '\\BraveSoftware\\Brave-Browser\\Application\\brave.exe'
  const env = { LOCALAPPDATA: local }
  assert.equal(
    chooseBrowser('win32', env, 'bundled', (p) => p === brave),
    brave,
  )
  assert.equal(
    chooseBrowser('win32', env, 'bundled', () => true),
    'bundled',
  )
  assert.equal(
    chooseBrowser('win32', { ...env, CHROME_PATH: brave }, 'bundled', () => true),
    brave,
  )
  assert.equal(
    chooseBrowser('linux', env, 'bundled', () => true),
    undefined,
  )
  assert.throws(
    () => chooseBrowser('win32', { CHROME_PATH: brave }, 'bundled', () => false),
    /CHROME_PATH/,
  )
})

test('Windows scripts use relative project paths and stop on missing dependencies', async () => {
  for (const name of ['Start-Prism', 'Setup-Prism', 'Check-System']) {
    const script = await readFile(new URL('../' + name + '.bat', import.meta.url), 'utf8')
    assert.match(script, /cd \/d "%~dp0"/)
    assert.match(script, /node browser\.mjs \|\| goto failed/)
    assert.match(script, /exit \/b 1/)
    assert(script.includes('\r\n'))
  }
})

test('startup port is local and validated', () => {
  assert.equal(portNumber(), 4177)
  assert.equal(portNumber('5021'), 5021)
  for (const value of ['0', '1023', '65536', 'abc', '4177;test', '0.0.0.0', '-1'])
    assert.throws(() => portNumber(value))
})

async function bind(t) {
  const server = createServer().listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  return server
}
function start(t, port) {
  const child = spawn(process.execPath, [fileURLToPath(new URL('../server.mjs', import.meta.url))], {
    env: { ...process.env, PRISM_PORT: String(port) },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  t.after(() => {
    if (child.exitCode === null && !child.killed) child.kill()
  })
  return child
}

test('occupied port does not launch an unrelated local page', { timeout: 12000 }, async (t) => {
  const server = await bind(t)
  const child = start(t, server.address().port)
  let message = ''
  child.stderr.on('data', (s) => {
    message += s
  })
  const [code] = await once(child, 'close')
  assert.equal(code, 1)
  assert.match(message, /already in use/)
})

test('CLI starts on requested port and shuts down', { timeout: 12000 }, async (t) => {
  const server = await bind(t)
  const port = server.address().port
  await new Promise((resolve) => server.close(resolve))
  const child = start(t, port)
  const [line] = await once(child.stdout, 'data')
  const url = 'http://127.0.0.1:' + port
  assert(String(line).includes(url))
  const result = await fetch(url)
  assert.equal(result.status, 200)
  await result.text()
  const closed = once(child, 'close')
  child.kill('SIGTERM')
  const [code] = await closed
  if (process.platform !== 'win32') assert.equal(code, 0)
})

test('JSON input is bounded and malformed request does not echo private content', async (t) => {
  const server = await bind(t)
  const origin = 'http://127.0.0.1:' + server.address().port
  const post = (body) =>
    fetch(origin + '/run', {
      method: 'POST',
      body,
      headers: { origin, 'content-type': 'application/json' },
    })
  const bad = await post('a'.repeat(9000) + ' private content')
  assert.equal(bad.status, 400)
  assert.equal(await bad.text(), 'Invalid JSON request.')
  const oversized = await post('x'.repeat(7 * 1024 * 1024))
  assert.equal(oversized.status, 413)
})

test('one scan at a time and private UTF-8 snapshot transfer above 8 KiB', async (t) => {
  const server = await bind(t)
  const origin = 'http://127.0.0.1:' + server.address().port
  const payload = {
    source: 'snapshot',
    authorized: true,
    languages: ['ta'],
    devices: [[360, 800]],
    html:
      '<!doctype html><html lang="ta"><title>Demo</title><main><h1>கேரளா, இந்தியா</h1></main><!--UNPUBLISHED' +
      'தமிழ்'.repeat(5500) +
      '--></html>',
    settings: {
      layout: true,
      accessibility: false,
      scale: 100,
      rtl: false,
      spacing: false,
      expansion: 0,
    },
  }
  const post = (body) =>
    fetch(origin + '/run', {
      method: 'POST',
      headers: { origin, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })
  assert.equal((await post({ ...payload, source: 'demo' })).status, 413)
  const scan = await post(payload)
  assert.equal(scan.status, 200)
  assert.equal((await post(payload)).status, 409)
  const raw = await scan.text()
  assert(!raw.includes('UNPUBLISHED'))
  const events = raw
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line))
  assert(events.some((e) => e.done))
  const result = events.find((e) => e.run)?.run
  assert(result?.screenshot, result?.error)
  assert.equal(result.language, 'ta')
})
