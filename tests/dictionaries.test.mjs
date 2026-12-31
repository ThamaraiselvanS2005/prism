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
test('zero-width spaces alone leave a translation empty without stripping text or joiners', () => {
  const key = 'pay\u200bnow'
  const source = { [key]: 'Pay now' }
  for (const pay of ['\u200b', ' \u200b\u200b ', '\t\u200b\n\u00a0']) {
    const { items } = compare(source, { [key]: pay })
    assert.equal(items.length, 1)
    assert.equal(items[0].key, key)
    assert.equal(items[0].reason, 'Empty translation')
  }
  for (const pay of ['ชำระ\u200bเงิน', 'Payer', '\u200c', '\u200d', '\u2060']) {
    const target = { [key]: pay }
    assert.equal(compare(source, target).items.length, 0)
    assert.equal(target[key], pay)
  }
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
test('extension message fields are case-insensitive while keeping names and occurrence counts', () => {
  const cases = [
    ['Press $KEY$', 'Drücken', true],
    ['Press $KEY$', 'Drücke $CODE$', true],
    ['From $DEPART_2$ to $STOP$', 'À $stop$ depuis $Depart_2$', false],
    ['$KEY$$KEY$', 'Taste $key$', true],
    ['Join $A$$B$', '$b$$a$ verbinden', false],
    ['Cost $$5 or $5.00', 'Coûte 5 dollars', false],
    ['Cost $$ and $FEE$', 'Coûte des dollars', true],
    ['Show $$KEY$$', 'Montrer $key$', false], // extra dollars do not erase the delimited name
    ['Open $@CITY$ now', 'Ouvrir $@city$', false],
    ['Price ${amount}', 'Prix $AMOUNT$', true],
    ['Price ${amount}', 'Prix ${AMOUNT}', true], // brace syntax remains case-sensitive
    ['Pay %1$s and $FEE$', '$fee$ puis %s', false],
  ]
  for (const [source, target, different] of cases) {
    for (const [msg, translation] of [[source, target], [target, source]]) {
      const { items } = compare({ hint: msg }, { hint: translation })
      assert.deepEqual(Array.from(items, item => item.reason),
        different ? ['Review placeholder differences'] : [], msg + ' / ' + translation)
    }
  }
})

test('printf positions preserve argument types, formats and multiplicity across reordering', () => {
  const samples = [
    ['%s has %d', '%2$d für %1$s', false],
    ['%s has %d', '%2$s für %1$d', true],
    ['%s has %d', '%2$d', true],
    ['%s has %d', '%2$d für %2$s', true],
    ['%s has %d', '%2$d für %1$s %1$s', true],
    ['%05d %.2f', '%2$.2f %1$05d', false],
    ['%05d %.2f', '%2$.1f %1$05d', true],
    ['%i %u', '%2$u %1$i', false],
    ['Code %x', 'Code', true],
    ['Code %04X', 'Code', true],
    ['%s: %04X', '%2$04X — %1$s', false],
    ['%s: %04X', '%1$04X — %2$s', true],
    ['%04X', '%02X', true],
    ['%x', '%X', true],
    ['Type %%04X', 'Texte', false],
    ['%%%04X', '%%', true],
    ['%% %s %d', '%2$d %% %1$s', false],
    ['%%2$d %s', '%1$s', false],
    ['%s', '%0$s', true],
    ['%s', '%1$@', true],
    ['%s %d', '%[2]d %[1]s', false],
    ['%s %d', '%[2]s %[1]d', true],
    ['%(item)s', '%1$s', true],
  ]
  for (const [a, b, expected] of samples) {
    for (const [source, translation] of [[a, b], [b, a]]) {
      const { items } = compare({ msg: source }, { msg: translation })
      const reasons = expected ? ['Review placeholder differences'] : []
      assert.deepEqual(Array.from(items, (i) => i.reason), reasons, source + ' / ' + translation)
    }
  }
})
test('Qt fields keep their number, locale marker and count without taking printf positions', () => {
  const samples = [
    ['Train %1', 'Zug', true],
    ['Fare %L1', 'Tarif', true],
    ['Train %1 at %2', 'Um %2 kommt Zug %1', false],
    ['Train %1 at %2', 'Um %1 kommt Zug %1', true],
    ['%1 and %1', 'Nur %1', true],
    ['Fare %L1', 'Preis %1', true],
    ['Fare %L1', 'Preis %L1', false],
    ['Seat (%2).', 'Sitzplatz', true],
    ['Ticket %99!', 'Fahrschein!', true],
    ['Fare %L12', 'Preis %L2', true],
    ['Extent %0 %01 %100 %L100', 'Grenzen', false],
    ['%1.2f', '%1$1.2f', false],
    ['%1$@', '%@', false],
    ['%% %s %02d', '%2$02d %% %1$s', false],
    ['%L1, %2', '%2, %L1', false],
    ['Progress %1%', 'Fortschritt', true],
    ['%s has %d', '%2$d für %1$s', false],
    ['%1$s', 'Text', true],
    ['%1d', '%1$1d', false],
    ['%02d', '%1$02d', false],
    ['%%1 and %%L1', 'Text', false],
    ['Save 20% now', 'Jetzt sparen', false],
    ['/a%20b', '/x', false],
    ['/path/%20', '/chemin/', false],
    ['Index %12th', 'Index', false],
    ['Rate %1.25', 'Rate', false],
    ['%s %1 %d', '%2$d %1 %1$s', false],
  ]
  for (const [a, b, expected] of samples) {
    for (const [source, translation] of [[a, b], [b, a]]) {
      const { items } = compare({ msg: source }, { msg: translation })
      const reasons = expected ? ['Review placeholder differences'] : []
      assert.deepEqual(Array.from(items, (i) => i.reason), reasons, source + ' / ' + translation)
    }
  }
})
test('Apple %@ placeholders count as printf arguments', () => {
  const samples = [
    ['Downloaded %lld bytes', 'Téléchargé', true],
    ['Downloaded %lld bytes', '%lld octets téléchargés', false],
    ['%lld of %lld', '%lld', true],
    ['%lld bytes', '%d octets', true],
    ['%@ saved %lld bytes', '%2$lld octets enregistrés par %1$@', false],
    ['%@ saved %lld bytes', 'Enregistré par %1$@', true],
    ['Type %%lld', 'Tapez', false],
    ['Welcome, %@', 'Bienvenue', true],
    ['Welcome, %@', 'Bienvenue, %@', false],
    ['%@ invited %@', '%@ a invité quelqu’un', true],
    ['%@ invited %@', '%@ a invité %@', false],
    ['%@ invited %@', '%2$@ a été invité par %1$@', false],
    ['%1$@ invited %2$@', '%1$@ a invité quelqu’un', true],
    ['%@ has %d', '%d pour %@', true],
    ['Hi %@', 'Salut %s', true],
    ['Type %%@', 'Tapez', false],
    ['%%%@', '%%', true],
  ]
  for (const [source, translation, expected] of samples) {
    const { items } = compare({ msg: source }, { msg: translation })
    const reasons = expected ? ['Review placeholder differences'] : []
    assert.deepEqual(Array.from(items, (i) => i.reason), reasons, source + ' / ' + translation)
  }
})
test('printf size_t counts are compared with argument positions', () => {
  const samples = [
    ['Download %zu bytes', 'Télécharger les octets', true],
    ['Download %zu bytes', 'Télécharger %zu octets', false],
    ['Download %zu bytes', 'Télécharger %u octets', true],
    ['%zu of %zu', '%zu', true],
    ['%s uses %zu bytes', '%2$zu octets utilisés par %1$s', false],
    ['%s uses %zu bytes', '%1$zu octets utilisés par %2$s', true],
    ['Type %%zu', 'Tapez', false],
  ]
  for (const [source, translation, expected] of samples) {
    const { items } = compare({ msg: source }, { msg: translation })
    const reasons = expected ? ['Review placeholder differences'] : []
    assert.deepEqual(Array.from(items, (i) => i.reason), reasons, source + ' / ' + translation)
  }
})
test('i18next unescaped variables preserve names, escaping and multiplicity', () => {
  const samples = [
    ['Hello {{- name}}', 'Bonjour', true],
    ['Hello {{- name}}', 'Bonjour {{- user}}', true],
    ['Hello {{- name}}', 'Bonjour {{name}}', true],
    ['Hello {{- name}}', 'Bonjour {{-name}}', false],
    ['{{- name}} + {{- name}}', '{{-name}}', true],
    ['{{- பெயர்}} and {{name}}', '{{name}} மற்றும் {{-பெயர்}}', false],
    ['Hello {{- பெயர்}}', 'வணக்கம்', true],
  ]
  for (const [source, translation, expected] of samples) {
    const result = compare({ msg: source }, { msg: translation })
    assert.equal(result.items.some((i) => i.reason === 'Review placeholder differences'), expected, source)
  }
})
test('i18next number-formatted variables preserve names, formatter and multiplicity', () => {
  const samples = [
    ['Total {{amount, number}}', 'Total dû', true],
    ['Total {{amount, number}}', 'Total dû {{value, number}}', true],
    ['Total {{amount, number}}', 'Total dû {{ amount,number }}', false],
    ['Total {{amount, number}}', 'Total dû {{amount}}', true],
    ['{{amount, number}} + {{amount, number}}', '{{amount,number}}', true],
    ['Total {{- amount, number}}', 'Total dû {{-amount,number}}', false],
    ['Total {{- amount, number}}', 'Total dû {{amount,number}}', true],
    ['Total {{விலை, number}}', 'மொத்தம்', true],
  ]
  for (const [source, translation, expected] of samples) {
    const { items } = compare({ msg: source }, { msg: translation })
    assert.deepEqual(Array.from(items, (i) => i.reason), expected ? ['Review placeholder differences'] : [], source)
  }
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
test('.NET indexed numeric fields preserve index, format and multiplicity', () => {
  const samples = [
    ['Total {0:N2}', 'Total dû', true],
    ['Total {0:N2}', 'Total dû {0:N2}', false],
    ['{0:N2}', '{1:N2}', true],
    ['{0:N2}', '{0:N3}', true],
    ['{0:N2}', '{0:C2}', true],
    ['{0:N2} for {1:C}', '{1:C} pour {0:N2}', false],
    ['{12:c} + {12:c}', '{12:c}', true],
    ['{0:n2}', 'Montant', true],
    ['{{0:N2}}', 'Literal', false],
    ['{{{0:N2}}}', 'Literal', true],
    ['Price {0:N2}', 'Prix {{0:N2}}', true],
    ['{0:N2} {amount:.2f}', '{amount:.2f} {0:N2}', false],
  ]
  for (const [source, translation, expected] of samples) {
    const result = compare({ msg: source }, { msg: translation })
    assert.equal(result.items.some((i) => i.reason === 'Review placeholder differences'), expected, source)
  }
})
test('simple ICU short dates retain their argument name and multiplicity', () => {
  const samples = [
    ['Delivery {date, date, short}', 'Livraison', true],
    ['Delivery {date, date, short}', 'Livraison {other, date, short}', true],
    ['Delivery {date, date, short}', '{date,date,short} livraison', false],
    ['Delivery {date, date, short}', '{ date , date , short } livraison', false],
    ['{start, date, short} to {end, date, short}', '{end,date,short} – {start,date,short}', false],
    ['{date,date,short} / {date,date,short}', '{date,date,short}', true],
    ['{date,date,short}', '{date}', true],
    ['{date,date,short}', '{date,date,long}', true],
    ['{date,date,long}', 'Livraison', false],
    ['{{date, date, short}}', 'Literal', false],
    ["'{date, date, short}'", 'Literal', false],
    ['{date,date,short} {count, plural, other {# items}}', '{count} {date, date, short}', false],
  ]
  for (const [source, translation, expected] of samples) {
    const { items } = compare({ msg: source }, { msg: translation })
    const reasons = expected ? ['Review placeholder differences'] : []
    assert.deepEqual(Array.from(items, (i) => i.reason), reasons, source + ' / ' + translation)
  }
})
test('simple ICU short times retain their argument name and multiplicity', () => {
  const samples = [
    ['Departure {depart, time, short}', 'Départ', true],
    ['Departure {depart, time, short}', 'Départ {other, time, short}', true],
    ['Departure {depart, time, short}', '{depart,time,short} départ', false],
    ['Departure {depart, time, short}', '{ depart , time , short } départ', false],
    ['{start, time, short} to {end, time, short}', '{end,time,short} – {start,time,short}', false],
    ['{depart,time,short} / {depart,time,short}', '{depart,time,short}', true],
    ['{depart,time,short}', '{depart}', true],
    ['{depart,time,short}', '{depart,date,short}', true],
    ['{depart,time,long}', 'Départ', false],
    ['{{depart, time, short}}', 'Literal', false],
    ["'{depart, time, short}'", 'Literal', false],
  ]
  for (const [source, translation, expected] of samples) {
    const { items } = compare({ msg: source }, { msg: translation })
    const reasons = expected ? ['Review placeholder differences'] : []
    assert.deepEqual(Array.from(items, (i) => i.reason), reasons, source + ' / ' + translation)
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
test('nested plural target-only forms review missing placeholders required by every source form', () => {
  const check = (a, b) => Array.from(compare(a, b).items, ({ key, reason }) => ({ key, reason }))
  const source = { files: { one: '{count} file', other: '{count} files' } }
  const missing = { files: { one: '{count} plik', few: 'pliki', many: '{count} plików', other: '{count} pliku' } }
  assert.deepEqual(check(source, missing), [
    { key: 'files › few', reason: 'Review extra plural form' },
    { key: 'files › few', reason: 'Review placeholder differences' },
    { key: 'files › many', reason: 'Review extra plural form' },
  ])
  const restored = { files: { ...missing.files, few: '{count} pliki' } }
  assert.deepEqual(check(source, restored), [
    { key: 'files › few', reason: 'Review extra plural form' },
    { key: 'files › many', reason: 'Review extra plural form' },
  ])
  const optional = { files: { one: 'One file', other: '{count} files' } }
  assert.deepEqual(
    check(optional, { files: { one: 'Jeden plik', few: 'pliki', many: '{count} plików', other: '{count} pliku' } }),
    [
      { key: 'files › few', reason: 'Review extra plural form' },
      { key: 'files › many', reason: 'Review extra plural form' },
    ],
  )
  const mixed = { files: { one: 'One file for {user}', other: '{count} files for {user}' } }
  assert.deepEqual(
    check(mixed, { files: { one: 'Jeden plik dla {user}', few: 'pliki', other: '{count} pliku dla {user}' } }),
    [
      { key: 'files › few', reason: 'Review extra plural form' },
      { key: 'files › few', reason: 'Review placeholder differences' },
    ],
  )
  assert.deepEqual(
    check(mixed, {
      files: { one: 'Jeden plik dla {user}', few: 'pliki dla {user}', other: '{count} pliku dla {user}' },
    }),
    [{ key: 'files › few', reason: 'Review extra plural form' }],
  )
  // Keep ordinary objects, flat suffixes, target-only non-plural keys, and ICU text unchanged.
  assert.deepEqual(
    check(
      { panel: { title: '{count} files', subtitle: '{count} total' } },
      { panel: { title: '{count} plików', subtitle: '{count} razem', note: 'brak' } },
    ),
    [{ key: 'panel › note', reason: 'Extra key' }],
  )
  assert.deepEqual(
    check(
      { files: { one: '{count} file', other: '{count} files', label: '{count} total' } },
      { files: { one: '{count} plik', few: 'pliki', other: '{count} pliku', label: '{count} razem' } },
    ),
    [{ key: 'files › few', reason: 'Review extra plural form' }],
  )
  assert.deepEqual(
    check(
      { files_one: '{count} file', files_other: '{count} files' },
      { files_one: '{count} plik', files_few: 'pliki', files_other: '{count} pliku' },
    ),
    [{ key: 'files_few', reason: 'Review extra plural form' }],
  )
  assert.deepEqual(
    check(source, { files: { one: '{count} plik', other: '{count} pliku', note: 'brak' } }),
    [{ key: 'files › note', reason: 'Extra key' }],
  )
  const icu = '{count, plural, one {# file} other {# files}}'
  assert.deepEqual(
    check(
      { files: { one: icu, other: icu } },
      { files: { one: icu, few: 'pliki', other: icu } },
    ),
    [{ key: 'files › few', reason: 'Review extra plural form' }],
  )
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
test('bidi control characters are escaped while Arabic keys remain readable and distinct', () => {
  const source = { menu: { 'سعر': 'Price', 'a\u202eb': 'One', 'a\\u202eb': 'Two' } }
  const r = compare(source, {})
  assert.equal(r.items.length, 3)
  assert(r.items.every((i) => i.reason === 'Missing key' && i.key.startsWith('menu › ')))
  const keys = r.items.map((i) => i.key)
  assert(keys.includes('menu › سعر'))
  assert(keys.every((k) => !k.includes('\u202e')))
  assert(keys.includes('menu › "a\\u202eb"'))
  assert.equal(new Set(keys).size, 3)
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

test('ICU plural branches retain their own named fields', () => {
  const msg = '{count, plural, one {# file by {user}} other {# files by {user}}}'
  const fr = '{count, plural, other {# fichiers de {user}} one {# fichier de {user}}}'
  for (const [translation, expected] of [
    [fr, 0], [fr.replace('{user}', ''), 1], [fr.replace('{user}', '{author}'), 1],
    [fr.slice(0, -1), 1], [fr.replace('{user}', '{user} {user}'), 1],
    [fr.replace('{user}', '{user, number}'), 1],
  ]) assert.equal(compare({ msg }, { msg: translation }).items.length, expected, translation)
})
