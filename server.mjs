import http from 'node:http'
import { spawn } from 'node:child_process'
import { join } from 'node:path'
import { check as checkBrowser } from './browser.mjs'
import { readFile } from 'node:fs/promises'
import { plan } from './runner.mjs'
import { runBatch } from './batch.mjs'
import { fileURLToPath } from 'node:url'
const files = ['/compare.html','/compare.js','/compare.css','/comparison-ui.js','/comparison-data.js','/index.html', '/app.css', '/app.js', '/report.js', '/catalog.js', '/report.css']
// A UTF-8 snapshot is limited again after decoding in plan(). JSON escaping
// can use six bytes for each byte of the original text.
const maxBody = Math.floor(6.1 * 1024 * 1024)
export function createServer() {
  let busy = false
  const server = http.createServer({ requestTimeout: 15000 }, async (req, res) => {
    const host = '127.0.0.1:' + req.socket.localPort
    const fail = (code, message) => {
      if (res.destroyed) return
      res.writeHead(code, { 'Content-Type': 'text/plain; charset=utf-8' })
      res.end(message)
    }
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src data: 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    )
    if (req.headers.host !== host) return fail(403, 'Invalid host')
    if (req.method === 'GET') {
      const path = req.url === '/' ? '/index.html' : req.url
      if (!files.includes(path)) return fail(404, 'Unknown file')
      try {
        const bytes = await readFile(new URL('./public' + path, import.meta.url))
        res.setHeader(
          'Content-Type',
          'text/' + (path.endsWith('js') ? 'javascript' : path.split('.').pop()) + '; charset=utf-8',
        )
        return res.end(bytes)
      } catch {
        return fail(500, 'Missing app asset')
      }
    }
    if (
      req.method !== 'POST' ||
      req.url !== '/run' ||
      req.headers.origin !== 'http://' + host ||
      req.headers['content-type'] !== 'application/json'
    )
      return fail(403, 'Invalid origin or request')
    if (Number(req.headers['content-length']) > maxBody) return fail(413, 'Request too large')
    if (busy) return fail(409, 'A test is already running. Try again shortly.')
    busy = true
    try {
      const chunks = []
      let size = 0
      for await (const part of req) {
        size += part.length
        if (size > maxBody) return fail(413, 'Request too large')
        chunks.push(part)
      }
      let payload
      try {
        // Decode once to preserve Indic characters split across network chunks.
        payload = JSON.parse(Buffer.concat(chunks).toString('utf8'))
      } catch {
        return fail(400, 'Invalid JSON request.')
      }
      // Release request buffers before the multi-page scan begins.
      chunks.length = 0
      const requestLimit = payload?.source === 'web' && payload.urlMap ? 32768 : 8192
      if (size > requestLimit && payload?.source !== 'snapshot')
        return fail(413, 'Reduce the number or length of URLs and retry.')
      try {
        plan(payload)
      } catch (error) {
        return fail(400, error instanceof TypeError ? 'Check your URL and selections.' : error.message)
      }
      if (res.destroyed) return
      const controller = new AbortController()
      res.on('close', () => controller.abort())
      res.writeHead(200, { 'Content-Type': 'application/x-ndjson' })
      const emit = (data) => {
        if (!res.destroyed) res.write(JSON.stringify(data) + '\n')
      }
      emit({ message: 'Starting Chromium', index: 0 })
      try {
        const pending = runBatch(payload, controller.signal, emit)
        payload = null
        await pending
        emit({ done: true })
      } catch {
        emit({
          error:
            'The scan could not finish. Run Check-System.bat or node browser.mjs to check Chromium and its sandbox. See SETUP.md.',
        })
      }
      res.end()
    } catch {
      if (!res.headersSent) fail(400, 'Could not read the request. Please retry.')
      else res.destroy()
    } finally {
      busy = false
    }
  })
  return server
}

export function portNumber(value = '4177') {
  if (!/^\d{4,5}$/.test(value) || Number(value) < 1024 || Number(value) > 65535)
    throw Error('Set PRISM_PORT to a number between 1024 and 65535.')
  return Number(value)
}

export async function start(openBrowser = process.argv.includes('--open')) {
  const port = portNumber(process.env.PRISM_PORT)
  const url = 'http://127.0.0.1:' + port
  if (process.platform === 'win32') await checkBrowser(console.error)
  const server = createServer()
  server.once('error', (error) => {
    console.error(
      error.code === 'EADDRINUSE'
        ? 'Port ' +
            port +
            ' is already in use. Close your old Prism window or use a free port. In Command Prompt run set PRISM_PORT=' +
            (port === 4188 ? 4189 : 4188) +
            ' then run Start-Prism.bat. See SETUP.md.'
        : 'Could not start Prism on loopback (' + error.code + '). See SETUP.md.',
    )
    process.exitCode = 1
  })
  server.listen(port, '127.0.0.1', () => {
    console.log('Open ' + url + ' on this computer. Press Ctrl+C to stop.')
    if (process.platform === 'win32' && openBrowser && process.env.SystemRoot) {
      const open = spawn(
        join(process.env.SystemRoot, 'System32', 'rundll32.exe'),
        ['url.dll,FileProtocolHandler', url],
        { stdio: 'ignore', windowsHide: true },
      )
      open.on('error', () => console.warn('Open the address above manually.'))
      open.unref()
    }
    const stop = () => {
      server.close()
      // Closing the active response signals cancellation to the scanner.
      server.closeAllConnections()
    }
    process.once('SIGINT', stop)
    process.once('SIGTERM', stop)
  })
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    await start()
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
