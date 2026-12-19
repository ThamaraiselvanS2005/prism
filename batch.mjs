// Give each local UI batch a short-lived Node process. Keep raw HTML out of
// command arguments. Only the validated payload crosses the private IPC pipe.
import { fork } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { browserPath } from './browser.mjs'

export function runBatch(payload, signal, emit) {
  if (signal.aborted) return Promise.resolve()
  const executable = browserPath()
  const worker = fork(fileURLToPath(import.meta.url), [], {
    execArgv: [],
    windowsHide: true,
    serialization: 'advanced',
    env: executable ? { ...process.env, CHROME_PATH: executable } : process.env,
    stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
  })
  return new Promise((resolve, reject) => {
    let finished = false,
      failed = false
    const abort = () => {
      if (worker.connected) worker.send({ cancel: true }, () => {})
    }
    signal.addEventListener('abort', abort, { once: true })
    worker.on('message', (msg) => {
      if (msg.finished) finished = true
      else if (!signal.aborted && !failed) {
        try {
          emit(msg)
        } catch {
          failed = true
          abort()
        }
      }
    })
    worker.once('error', () => {
      failed = true
      abort()
    })
    worker.once('close', (code) => {
      signal.removeEventListener('abort', abort)
      if (signal.aborted || (!failed && finished && code === 0)) resolve()
      else reject(Error('The scan process stopped early. Check the browser installation and retry.'))
    })
    worker.send({ payload }, (error) => {
      if (error) {
        failed = true
        if (worker.connected) worker.disconnect()
      }
    })
  })
}
if (process.send && process.argv[1] === fileURLToPath(import.meta.url)) {
  const controller = new AbortController()
  process.once('disconnect', () => controller.abort())
  process.once('SIGTERM', () => controller.abort())
  process.once('SIGINT', () => controller.abort())
  let started = false
  process.on('message', async (message) => {
    if (message.cancel) {
      controller.abort()
      return
    }
    if (started) return
    started = true
    try {
      const { plan, execute } = await import('./runner.mjs')
      const jobs = plan(message.payload)
      message.payload = null
      await execute(jobs, controller.signal, (event) => {
        if (process.connected) process.send(event)
      })
      if (process.connected) process.send({ finished: true })
    } catch {
      process.exitCode = 1
    } finally {
      if (process.connected) process.disconnect()
    }
  })
}
