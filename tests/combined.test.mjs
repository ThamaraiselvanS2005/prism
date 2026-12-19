import { test } from 'node:test'
import assert from 'node:assert/strict'
import { demo } from '../demo.mjs'
import { plan, execute } from '../runner.mjs'
import { examples, comparisonJobs, validate } from '../scripts/combined.mjs'

const samples = {
  ml: 'ടിക്കറ്റുകൾ',
  te: 'టికెట్లు',
  kn: 'ಟಿಕೆಟ್',
  fr: 'Réserver',
  es: 'Reservar',
  ja: 'チケット',
  zh: '预订',
}

test('seven additional booking translations have their own titles and labels', () => {
  const titles = new Set()
  for (const [lang, term] of Object.entries(samples)) {
    const markup = demo(lang, false)
    assert(markup.includes('<html lang="' + lang + '"'))
    const action = markup.match(/<button[^>]*id="book">([^<]+)<\/button>/)?.[1]
    assert(action?.includes(term), lang)
    assert(!markup.includes('\uFFFD'))
    const title = markup.match(/<h1>([^<]+)<\/h1>/)?.[1]
    assert(title && title !== 'Munnar at dawn')
    titles.add(title)
  }
  assert.equal(titles.size, 7)
})

test('seven additional booking locales render both variants at 200% with spacing', async () => {
  for (const source of ['demo', 'fixed']) {
    const jobs = plan({
      source,
      devices: [[360, 800]],
      languages: Object.keys(samples),
      settings: {
        scale: 200,
        spacing: true,
        layout: true,
        accessibility: true,
        expansion: 0,
        rtl: false,
      },
    })
    const results = []
    await execute(jobs, new AbortController().signal, ({ run }) => {
      if (run) results.push(run)
    })
    assert.equal(results.length, 7)
    for (const [i, run] of results.entries()) {
      assert.deepEqual(
        validate(jobs[i], run),
        [],
        run.lang + ' ' + (run.error || run.issues.map((i) => i.rule).join(',')),
      )
      if (source === 'demo') {
        const clip = run.issues.find((i) => i.rule === 'text-clip' && i.selector === '#book')
        assert(clip?.rect?.width > 0, run.lang)
        if (run.lang === 'ml') assert.match(clip.description, /height/i)
        assert(
          run.issues.some((i) => i.rule === 'label' && i.selector === '#guests'),
          run.lang,
        )
      }
    }
  }
})

test('combined matrix retains identical source, language and viewport across twelve condition pairs', () => {
  assert.equal(examples.length, 12)
  for (const example of examples) {
    for (const corrected of [false, true]) {
      const [a, b] = comparisonJobs(example, corrected)
      assert.equal(a.variant, 'Original')
      assert.equal(b.variant, 'Adjusted')
      assert.equal(a.url, b.url)
      assert.equal(a.lang, b.lang)
      assert.deepEqual([a.width, a.height], [b.width, b.height])
      assert.notDeepEqual(a.settings, b.settings)
      for (const [key, value] of Object.entries(example[3])) assert.equal(b.settings[key], value)
    }
  }
})

test('dynamic Tamil portfolio button fits initially and clips at 200%', async () => {
  const example = examples.find(([name]) => name === 'Tamil text size')
  const jobs = comparisonJobs(example, false)
  const runs = []
  await execute(jobs, new AbortController().signal, ({ run }) => {
    if (run) runs.push(run)
  })
  assert.equal(runs.length, 2)
  for (const [i, run] of runs.entries()) assert.deepEqual(validate(jobs[i], run), [])
  const clipped = (run) => run.issues.some((i) => i.rule === 'text-clip' && i.selector === '#action')
  assert.equal(clipped(runs[0]), false)
  assert.equal(clipped(runs[1]), true)
  assert.notEqual(runs[0].screenshot, runs[1].screenshot)
})
