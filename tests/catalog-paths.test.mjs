import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'

const script = readFileSync(new URL('../public/catalog.js', import.meta.url), 'utf8')
const compare = vm.runInNewContext(script + '\ncompareDictionaries')
const keys = (source, target = {}) => Array.from(compare(source, target).items, (item) => item.key)

test('literal separators cannot impersonate nested keys', () => {
  assert.deepEqual(keys({ 'cart › pay': 'A', cart: { pay: 'B' } }), ['"cart › pay"', 'cart › pay'])
})

test('empty, padded and quoted keys stay distinct on both sides', () => {
  assert.deepEqual(keys({ '': 'A', ' pay ': 'B' }, { '"pay"': 'C' }), ['""', '" pay "', JSON.stringify('"pay"')])
})

test('line breaks and directional overrides are visible instead of reordering a path', () => {
  assert.deepEqual(keys({ 'a\nb': 'A', 'x\u202ey': 'B' }), ['"a\\nb"', '"x\\u202ey"'])
})

test('ordinary Tamil labels, array indices and placeholder checks retain their paths', () => {
  const result = compare({ வணக்கம்: ['Hi {name}'] }, { வணக்கம்: ['Hello'] })
  assert.equal(result.items[0].key, 'வணக்கம் › 0')
  assert.equal(result.items[0].reason, 'Review placeholder differences')
})
