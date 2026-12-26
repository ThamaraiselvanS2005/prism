import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
const compare = runInNewContext(
  readFileSync(new URL('../public/catalog.js', import.meta.url), 'utf8') + '\ncompareDictionaries',
)
test('dictionary validates paths, empty values, raw keys, extras and structural mismatches', () => {
  const result = compare(
    {
      app: { save: 'Save now', title: 'Main', name: 'Title', nested: { x: 'Hi' } },
      array: ['A'],
      action: 'Buy',
      price: 32,
    },
    {
      app: { save: 'app.save', title: '  ', nested: false, extra: 'Extra' },
      array: { 0: 'A' },
      action: 5,
      price: '32',
    },
  )
  const byKey = new Map(result.items.map(({ key, reason }) => [key, reason]))
  assert.equal(result.total, 6)
  assert.match(byKey.get('app › save'), /raw translation key/)
  assert.equal(byKey.get('app › name'), 'Missing key')
  assert.equal(byKey.get('app › extra'), 'Extra key')
  assert.equal(byKey.get('app › title'), 'Empty translation')
  for (const key of ['app › nested', 'array', 'action', 'price'])
    assert.match(byKey.get(key), /Type mismatch/)
  assert.equal(result.items.length, 8)
})
test('interpolation uses style, multiplicity and variable names without requiring named order', () => {
  const samples = [
    ['Hi {{name}} {id}', '{id} Hallo {{ name }}', false],
    ['{id} {id}', '{id}', true],
    ['{{name}}', '{name}', true],
    ['{0}', '{1}', true],
    ['$' + '{name}', '{name}', true],
    [':name', 'Hallo', true],
    ['%(price)s', '%(price)d', true],
    ['Pay %<amount>s', 'Payer', true],
    ['Pay %<amount>s', 'Payer %<price>s', true],
    ['%<amount>s %<amount>s', '%<amount>s', true],
    ['%<item>s costs %<amount>.2f', '%<amount>.2f pour %<item>s', false],
    ['%<amount>.2f', '%<amount>f', true],
    ['%<count>d', '%<count>s', true],
    ['%%<amount>s', 'Literal', false],
    ['%%%<amount>s', 'Literal', true],
    ['%<name>s %d', '%[1]d %<name>s', false],
    ['%1$s %2$d', '%2$d %1$s', false],
    ['%s %d', '%d %s', true],
    ['20% for you', '20% für dich', false],
    ['%%d', '%%s', false],
    ['%{item}', '%{count}', true],
    ['{{பயனர்}}', '{{விலை}}', true],
    ['%s uses %s', '%[2]s uses %[1]s', false],
    ['%[1]s uses %[2]s', '%[1]s uses %[1]s', true],
    ['%[1]s uses %[1]s', '%[1]s', true],
    ['%[1]s', '%[1]d', true],
    ['%[1]s', '%[2]s', true],
    ['%[2]s %s', '%[2]s %[3]s', false],
    ['%%[1]s %s', '%%[2]s %[1]s', false],
    ['%05d', '%[1]05d', true],
    ['%.2f', '%[1].2f', true],
    ['%05d', '%05d', false],
    ['%05d', '%d', true],
    ['%s %d', '%[2]d %[1]s', false],
    ['%f', '%[1]f', false],
    ['%s', '%[0]s', true],
    ['Shortcut:Ctrl+T', '快捷鍵:Ctrl+T', false],
    ['Shortcut:Ctrl+T', '快捷鍵: Ctrl+T', false],
    ['Shortcut:Ctrl+T', 'शॉर्टकट:Ctrl+T', false],
    ['Shortcut:Ctrl+T', 'குறுக்குவழி:Ctrl+T', false],
    ['Hello :name', '你好', true],
    ['Hello :name', '你好 :name', false],
    ['See https://example.com', 'देखें https://example.com', false],
    ['At 12:30', '12:30 बजे', false],
  ]
  for (const [a, b, expected] of samples)
    assert.equal(
      compare({ msg: a }, { msg: b }).items.some((i) => i.reason.includes('placeholder')),
      expected,
      a,
    )
})
test('Python named numeric fields preserve names, format and multiplicity', () => {
  const samples = [
    ['Total {amount:,.2f}', 'Montant total', true],
    ['{amount:,.2f}', '{total:,.2f}', true],
    ['{count:04d} of {count:04d}', '{count:04d} articles', true],
    ['{amount:,.2f} for {count:d}', '{count:d} pour {amount:,.2f}', false],
    ['{amount:.2f}', '{amount:.3f}', true],
    ['{{amount:,.2f}}', 'Literal', false],
    ['{{{amount:,.2f}}}', 'Literal', true],
    ['Price {amount:.2f}', 'Prix {{amount:.2f}}', true],
    ['{amount:{precision}f}', '{precision}', false],
  ]
  for (const [source, translation, expected] of samples) {
    const result = compare({ msg: source }, { msg: translation })
    assert.equal(result.items.some((i) => i.reason === 'Review placeholder differences'), expected, source)
  }
})
const cart = '{count, plural, one {# item} other {# items}} for {name}'
for (const [translation, reviews] of [
  ['{name} için {count} ürün', 0],
  ['{name} için ürün', 1],
  ['{count} ürün', 1],
]) {
  test('ICU plural compared with ' + translation, () => {
    const result = compare({ cart }, { cart: translation })
    assert.equal(result.items.length, reviews)
    if (reviews) assert.equal(result.items[0].reason, 'Review placeholder differences')
  })
}
test('flat plurals count once and ambiguous ICU messages stay visible for review', () => {
  const samples = [
    ['{n}', '{n, plural, =0 {None} one {One} other {# items}}', 0],
    [cart + ' {count}', '{name} {count}', 1],
    ['Use { or }', 'Braces { or }', 0],
    ['Text {…} {n}', '{n} items', 0],
    ['{n, plural, other {#}} {m, plural, other {#}}', '{m} {n}', 0],
    ['{n, plural, other {#} other {#}}', '{n}', 1],
    ['{n, plural, other {{name} has #}}', '{name} {n}', 1],
    ['{n, plural, one {# item}}', '{n}', 1],
    ['{n, plural, offset:1 other {# items}}', '{n}', 1],
    ['{n, plural, other {# %s}}', '{n}', 1],
    ["'{n, plural, other {#}}'", '{n}', 1],
  ]
  for (const [a, b, expected] of samples)
    assert.equal(compare({ msg: a }, { msg: b }).items.length, expected, a)
})
test('nested ICU plurals keep surrounding selectors under review', () => {
  const nested = '{role, select, other {Cart: {n, plural, other {# items}} today}}'
  const spaced = '{ role , select , other { Cart: { n , plural , other {# items} } today } }'
  const renamed = '{audience, select, other {Cart: {n, plural, other {# items}} today}}'
  const flat = '{n, plural, other {# items}}'
  const adjacent = '{n, plural, other {# items}}{m, plural, other {# saved}}'
  for (const [source, translation] of [
    [nested, '{n}'],
    ['{n}', nested],
    [spaced, '{n}'],
    ['{n}', spaced],
    [nested, renamed],
    [renamed, nested],
  ]) {
    const result = compare({ msg: source }, { msg: translation })
    assert.equal(result.items.length, 1, source + ' -> ' + translation)
    assert.equal(result.items[0].reason, 'Review placeholder differences')
  }
  for (const [source, translation] of [
    [flat, '{n}'],
    ['{n}', flat],
    [adjacent, '{m} {n}'],
  ])
    assert.equal(compare({ msg: source }, { msg: translation }).items.length, 0, source + ' -> ' + translation)
})
test('plural branches and i18next suffixes remain manual review candidates', () => {
  const r = compare(
    { things: { one: 'One', other: 'Many' }, qty_one: 'One', qty_other: 'Many' },
    { things: { other: 'Mehrere', few: 'Wenige' }, qty_other: 'Mehrere', qty_zero: 'Null' },
  )
  assert.equal(r.items.length, 4)
  assert(r.items.every((i) => i.reason.startsWith('Review') && i.reason.includes('plural form')))
})
test('reject invalid roots and excessive nesting on either side, including extra branches', () => {
  for (const value of [[], null, 'text', false, 3])
    assert.throws(() => compare({}, value), /JSON object/)
  let deep = 'a'
  for (let n = 0; n < 26; n++) deep = { x: deep }
  assert.throws(() => compare(deep, {}), /25 levels/)
  assert.throws(() => compare({}, deep), /25 levels/)
  assert.throws(() => compare({}, { items: Array(10000).fill(1) }), /10,000/)
  assert.throws(() => compare({ ['a'.repeat(513)]: 'a' }, {}), /512/)
})
test('literal dotted keys, prototype names and nested keys remain distinct', () => {
  const source = JSON.parse('{"__proto__":"A","constructor":"B","a.b":"C","a":{"b":"D"}}')
  const r = compare(source, { a: { b: 'E' } })
  assert.equal(r.items.length, 3)
  assert(r.items.every((i) => i.reason === 'Missing key'))
  assert.equal(
    compare(
      { brand: 'Visual Studio Code', name: 'Ada Lovelace', save: 'Save' },
      { brand: 'Visual Studio Code', name: 'Ada Lovelace', save: 'Save' },
    ).items.length,
    1,
  )
})

test('local comparison rejects malformed JSON and clears stale file output', async (t) => {
  const { createServer } = await import('../server.mjs')
  const { chromium } = await import('playwright')
  const { once } = await import('node:events')
  const server = createServer().listen(0, '127.0.0.1')
  t.after(() => server.close())
  await once(server, 'listening')
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH })
  t.after(() => browser.close())
  const p = await browser.newPage()
  p.setDefaultTimeout(6000)
  await p.goto('http://127.0.0.1:' + server.address().port)
  const file = (text) => ({
    name: 'dictionary.json',
    mimeType: 'application/json',
    buffer: Buffer.from(text),
  })
  await p.click('#catalogBtn')
  await p.setInputFiles('#sourceJson', file('{"heading":"Home"}'))
  await p.setInputFiles('#targetJson', file('{"heading":null}'))
  await p.click('#compareJson')
  await p.waitForSelector('#jsonList li')
  await p.setInputFiles('#targetJson', file('{"private":oops}'))
  assert.equal(await p.locator('#jsonList li').count(), 0)
  await p.click('#compareJson')
  await p.waitForFunction(() =>
    document.querySelector('#jsonStatus').textContent.includes('Check JSON syntax'),
  )
  assert(!(await p.innerText('#jsonStatus')).includes('private'))
})

test('narrow dialog separates a literal key from a nested key with the keyboard', async (t) => {
  const { chromium } = await import('playwright')
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH })
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 320, height: 780 } })
  const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8')
  const dialog = html.match(/<dialog id="catalog"[\s\S]*?<\/dialog>/)[0]
  await page.setContent('<button id="catalogBtn">Compare</button>' + dialog)
  const source = (name) => readFileSync(new URL('../public/' + name, import.meta.url), 'utf8')
  await page.addStyleTag({ content: source('app.css') })
  await page.addScriptTag({ content: source('catalog.js') })
  await page.locator('#catalogBtn').press('Enter')
  for (const [side, data] of Object.entries({
    source: { 'a › b': 'One', a: { b: 'Two' }, ['x'.repeat(512)]: 'Long' },
    target: {},
  })) {
    await page.locator('#' + side + 'Json').setInputFiles({
      name: side + '.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(data)),
    })
  }
  await page.locator('#compareJson').press('Enter')
  await page.waitForSelector('#jsonList li', { timeout: 5000 })
  const keys = await page.locator('#jsonList bdi').allTextContents()
  assert.deepEqual(keys.slice(0, 2), ['"a › b"', 'a › b'])
  assert(await page.locator('#jsonList').evaluate((node) => node.scrollWidth <= node.clientWidth))
  await page.keyboard.press('Escape')
  assert.equal(await page.locator('#catalog').isVisible(), false)
})
