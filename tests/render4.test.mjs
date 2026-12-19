import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { execute, plan } from '../runner.mjs'
import { snapshot } from '../scripts/snapshot.mjs'
const jobs = (html, baseline = false) =>
  plan({
    source: 'snapshot',
    html,
    authorized: true,
    languages: ['en'],
    devices: [[360, 800]],
    baseline,
    settings: {
      scale: 200,
      expansion: 0,
      layout: true,
      accessibility: false,
      rtl: false,
      spacing: false,
    },
  })
async function render(...input) {
  const results = []
  await execute(input.flat(), new AbortController().signal, (e) => {
    if (e.run) results.push(e.run)
  })
  assert.equal(results.length, input.flat().length)
  return results
}
test('unpainted pages and declarative shadow roots cannot yield clean reports', async () => {
  const [blank, open, closed, normal] = await render(
    jobs('<p style="color:transparent">Empty</p>'),
    ...['open', 'closed'].map((mode) =>
      jobs(
        '<h1>Label</h1><section><template shadowrootmode="' +
          mode +
          '"><p data-prism-private>Private</p></template></section>',
      ),
    ),
    jobs('<p>Normal</p><input type="text">'),
  )
  for (const r of [blank, open, closed]) assert.equal(r.status, 'Unsupported page', r.error)
  for (const r of [open, closed]) {
    assert.match(r.error, /Shadow DOM/)
    assert(!r.screenshot)
  }
  assert.equal(normal.status, 'Completed with limitations', normal.error)
})
test('localized loaders and soft errors under navigation, canvas and corrupt images limit results', async () => {
  const [loader, error, canvas, image, normal] = await render(
    ...[
      '<main>ஏற்றுகிறது…</main>',
      '<h1>Seite nicht gefunden</h1>',
      '<canvas></canvas>',
      '<img src="data:image/png;base64,Zm9v">',
      '<main>Loading images efficiently</main>',
    ].map((html) => jobs('<nav>Home</nav>' + html)),
  )
  for (const r of [loader, error, canvas, image])
    assert.equal(r.status, 'Partially rendered', JSON.stringify(r.warnings))
  assert.equal(normal.status, 'Completed with limitations', normal.error)
})
test('same-length text changes and control substitutions are detected without exporting a fingerprint', async () => {
  const before = jobs('<button id="a">Read</button>', true)
  const after = jobs('<button id="a">Save</button>', true)
  const other = jobs('<button id="b">Read</button>', true)
  const runs = await render(before, [before[0], after[1]], [before[0], other[1]])
  assert.deepEqual(
    runs.map((r) => r.contentChanged),
    [undefined, false, undefined, true, undefined, true],
  )
  assert(!JSON.stringify(runs).includes('fingerprint'))
  assert(runs[3].warnings.some((w) => w.includes('identity changed')))
})
test('replayed framework snapshots warn only when the viewport width differs', async (t) => {
  const b = await chromium.launch({ executablePath: process.env.CHROME_PATH })
  t.after(() => b.close())
  const p = await b.newPage({ viewport: { width: 360, height: 800 }, offline: true })
  await p.setContent('<h1>Mobile navigation</h1>')
  const same = await snapshot(p)
  await p.setViewportSize({ width: 1280, height: 800 })
  const other = await snapshot(p)
  const [a, c] = await render(jobs(same), jobs(other))
  assert(!a.warnings.some((w) => w.includes('another viewport')))
  assert(c.warnings.some((w) => w.includes('another viewport')))
})

test('branded loading text alone cannot pass as a rendered dashboard', async () => {
  const head = '<title>Example · Personal planner</title><nav></nav>'
  const [shell, ready] = await render(
    jobs(head + '<main>Opening Example…</main><button hidden></button>'),
    jobs(head + '<main><h1>Opening Example…</h1><button>View schedule</button></main>'),
  )
  assert.equal(shell.status, 'Unsupported page')
  assert.equal(shell.passed, 0)
  assert.equal(ready.status, 'Completed with limitations')
})
