import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { browserPath } from '../browser.mjs'
import { analyze } from '../analysis.mjs'
import { evaluateLabels } from '../scripts/language-eval.mjs'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
async function view(t) {
  const b = await chromium.launch({ executablePath: browserPath() })
  t.after(() => b.close())
  return b.newPage({ offline: true })
}

test('unfamiliar English actions generalize beyond exact labels in multilingual views', async (t) => {
  const { regression, evaluation } = await evaluateLabels(await view(t))
  assert.deepEqual(regression.misses, [])
  assert.equal(regression.TP, 15)
  assert.equal(regression.TN, 15)
  assert.equal(regression.duplicates + evaluation.duplicates, 0)
  assert.equal(evaluation.FP, 0)
  assert.ok(evaluation.recall >= 0.9)
})
test('multi-part names and visual labels are measured separately without duplicate or protected findings', async (t) => {
  const page = await view(t)
  await page.setContent(`<html lang="de"><title>Bestellung</title><main>
 <button id="save"><svg width=20 height=20><title>disk</title></svg><b>Save and</b> <span>return to dashboard</span></button>
 <button id="next" aria-label="Proceed to secure checkout"><svg><title>symbol</title></svg></button>
 <a href="#" id="twice" aria-label="Manage your subscription">Manage your subscription</a>
 <button id="name" aria-label="View all notifications">Benachrichtigungen anzeigen</button>
 <button translate=no aria-label="View all notifications">View all notifications</button>
 <button><span lang="en">Manage your subscription</span></button>
 <button><i aria-hidden="true">Change my address</i>Ändern</button>
 <button>Azure und Apple Pay</button>
 <code>Save and return to dashboard</code>
 <input value="Save and return to dashboard">
 <button hidden>Proceed to secure checkout</button>
 </main></html>`)
  const found = (await analyze(page, { layout: true })).issues.filter(
    (i) => i.rule === 'english-candidate',
  )
  assert.deepEqual(found.map((i) => i.selector).sort(), ['#name', '#next', '#save', '#twice'])
  assert.ok(found.every((i) => i.confidence === 'Potential' && i.severity === 'Needs review'))
})
test('raw JSON dictionaries reject duplicate decoded names in one scope without disclosing values', () => {
  const parse = runInNewContext(
    readFileSync(new URL('../public/catalog.js', import.meta.url), 'utf8') + '\nparseDictionary',
  )
  for (const raw of [
    '{"private":"secret","private":false}',
    '{"items":[{"a":"secret","\\u0061":0}]}',
    '{"__proto__":1,"__proto__":2}',
  ]) {
    assert.throws(
      () => parse(raw, 'translation'),
      (e) =>
        /Duplicate key.*translation/.test(e.message) && !/secret|private|__proto__/.test(e.message),
    )
  }
  const raw = JSON.stringify({
    x: [{ same: '"escaped": { } \\ ' }, { same: 'a' }],
    same: 'top',
    a: { same: 'nested' },
  })
  assert.equal(JSON.stringify(parse(raw, 'source')), raw)
  assert.throws(() => parse('{"x":}', 'source'), /Check JSON syntax/)
})
