// File contents stay in the local UI. Neither dictionary is sent to the service.
function compareDictionaries(source, translation, manualMessages) {
  const kind = (value) => (value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value)
  const isBranch = (value) => kind(value) === 'object' || kind(value) === 'array'
  // Validate before comparison so a deep/oversized unmatched branch cannot bypass the budget.
  function validate(input) {
    if (kind(input) !== 'object') throw Error('Use a JSON object with translation keys.')
    let count = 0,
      strings = 0
    function visit(value, depth) {
      if (depth > 25 || (depth && ++count > 10000))
        throw Error('Limit each dictionary to 10,000 entries and 25 levels.')
      if (typeof value === 'string' && value.trim()) strings++
      if (isBranch(value))
        for (const [name, child] of Object.entries(value)) {
          if (name.length > 512) throw Error('Translation keys must be 512 characters or shorter.')
          visit(child, depth + 1)
        }
    }
    visit(input, 0)
    return strings
  }
  const total = validate(source)
  validate(translation)
  const items = []

  // A colon variable needs a non-word boundary before it in any script, so a
  // shortcut after a label (Shortcut:Ctrl+T, 快捷鍵:Ctrl+T) is not a placeholder.
  // Keep syntax and multiplicity. Named variables can move between languages.
  // Compare ordinary printf and Apple conversions by 1-based argument position.
  // Match standalone Qt fields after printf (%1d) and escaped percents (%%1).
  // Keep the L marker and field number without advancing the printf index.
  // Go's %[n] also sets the next implicit index to n + 1.
  // Only simple Go %[n]s, %[n]d and %[n]f are supported. In particular,
  // never equate a width after the index (%[1]05d) with ordinary %05d.
  // Python numeric fields allow a sign, width, grouping and precision.
  // .NET indexed numeric fields support N and C with optional precision.
  // Consume doubled opening braces first so {{{amount:.2f}}} still counts once.
  const token =
    /%%|\$[A-Za-z0-9_@]+\$|(?<!\{)\{\}(?!\})|\{\{\s*(?:-\s*)?[\p{L}\p{N}_][\p{L}\p{N}\p{M}_.-]*(?:\s*,\s*number)?\s*\}\}|\{\{(?=\{)|\{\{?[a-zA-Z_]\w*:[+-]?\d*[,_]?(?:\.\d+)?[dfeEgG%]\}|\{\{?\d+:[NnCc]\d*\}|(?<!['{$%\\])\{\s*[\p{L}\p{N}_][\p{L}\p{N}\p{M}_.-]*\s*,\s*(?:date|time)\s*,\s*short\s*\}(?!\})|[$%]?\{\s*[\p{L}\p{N}_][\p{L}\p{N}\p{M}_.-]*\s*\}|%\[[1-9]\d*\][sdf]|%(?:\([\w.-]+\)|<[\w.-]+>|\d+\$)?[-+0]?\d*(?:\.\d+)?(?:lld|zu|[sdfiuxX])|%(?:[1-9]\d*\$)?@|(?<![\p{L}\p{N}\p{M}_/=?&#])%L?[1-9]\d?(?![\p{L}\p{N}\p{M}_$/]|[.,]\d)|(?<![\p{L}\p{N}\p{M}_:/]):[a-zA-Z_]\w*/gu
  // A flat ICU plural uses one argument, regardless of the number of branches.
  // For simple named fields keep a separate signature for each selector.
  // Deeper nesting, quoting, offsets and mixed interpolation need manual review.
  function simplePlurals(text, tokens) {
    const header = /\{\s*([\p{L}\p{N}_][\p{L}\p{N}\p{M}_.-]*)\s*,\s*plural\s*,/gu
    const branch = /\s*(zero|one|two|few|many|other|=\d+)\s*\{((?:[^{}']|\{\s*[\p{L}\p{N}_][\p{L}\p{N}\p{M}_.-]*\s*\})*)\}/uy
    const end = /\s*\}/y
    let result = '', start = 0
    for (const match of text.matchAll(header)) {
      // Earlier flat plurals are already balanced. Check only the text since the last one.
      let depth = 0
      for (let i = start; i < match.index; i++) {
        if (text[i] === '{') depth++
        else if (text[i] === '}') {
          if (!depth) return null
          depth--
        }
      }
      if (depth || /['{$%\\]/.test(text[match.index - 1] || '')) return null
      const seen = new Set()
      const fields = []
      let pos = match.index + match[0].length
      while (true) {
        branch.lastIndex = pos
        const part = branch.exec(text)
        if (!part) break
        if (seen.has(part[1])) return null
        const names = []
        for (const [field] of part[2].matchAll(token)) {
          if (!field.startsWith('{') || field.startsWith('{{')) return null
          names.push(field.replace(/\s/g, ''))
        }
        fields.push([part[1], names.sort()])
        seen.add(part[1])
        pos = branch.lastIndex
      }
      end.lastIndex = pos
      if (!seen.has('other') || !end.test(text) || text[end.lastIndex] === '}') return null
      if (fields.some(([, names]) => names.length))
        tokens.push('plural:' + JSON.stringify([match[1], fields.sort(([a], [b]) => a < b ? -1 : 1)]))
      result += text.slice(start, match.index) + '{' + match[1] + '}'
      start = end.lastIndex
    }
    return result + text.slice(start)
  }
  function signatureTokens(text, allowIcuPlural = true) {
    const tokens = []
    let nextIndex = 1
    const normalized = simplePlurals(text, tokens)
    if (normalized === null || (!allowIcuPlural && normalized !== text)) return null
    for (const [raw] of normalized.matchAll(token)) {
      if (raw === '%%' || (raw.startsWith('{{') && !raw.endsWith('}}'))) continue
      const indexed = /^%\[(\d+)\]/.exec(raw)
      const printf = /^%(?:([1-9]\d*)\$)?(@|[-+0]?\d*(?:\.\d+)?(?:lld|zu|[sdfiuxX]))$/.exec(raw)
      if (indexed) {
        tokens.push(raw)
        nextIndex = Number(indexed[1]) + 1
      } else if (printf) {
        tokens.push('%[' + (printf[1] || nextIndex++) + ']' + printf[2])
      } else if (raw.startsWith('$') && raw.endsWith('$')) {
        // Chrome extension placeholder names are ASCII and case-insensitive.
        tokens.push(raw.toLowerCase())
      } else {
        tokens.push(raw.replace(/\s/g, ''))
      }
    }
    return tokens.sort()
  }
  function signature(text) {
    const tokens = signatureTokens(text)
    return tokens === null ? 'manual:' + text : JSON.stringify(tokens)
  }
  function tokenCounts(text) {
    const tokens = signatureTokens(text, false)
    if (tokens === null) return null
    const counts = new Map()
    for (const name of tokens) counts.set(name, (counts.get(name) || 0) + 1)
    return counts
  }
  const pluralCategory = /^(?:zero|one|two|few|many|other|=\d+)$/
  function sharedPluralTokens(source, names) {
    if (names.length < 2 || !names.every((key) => pluralCategory.test(key) && typeof source[key] === 'string'))
      return null
    let required = null
    for (const key of names) {
      const counts = tokenCounts(source[key])
      if (!counts || !counts.size) return null
      if (!required) required = counts
      else {
        for (const [name, min] of required) {
          const next = counts.get(name) || 0
          if (!next) required.delete(name)
          else if (next < min) required.set(name, next)
        }
        if (!required.size) return null
      }
    }
    return required
  }
  const pluralPart = /(?:^|[._])(zero|one|two|few|many|other|=\d+)$/
  // Plural categories vary by locale. Report shape differences for review only.
  function pluralNames(peers) {
    const groups = new Map(),
      result = new Set()
    for (const key of peers) {
      const match = pluralPart.exec(key)
      if (!match) continue
      const prefix = key.slice(0, key.length - match[1].length)
      if (groups.has(prefix)) {
        result.add(groups.get(prefix))
        result.add(key)
      } else groups.set(prefix, key)
    }
    return result
  }
  // Quote only ambiguous segments. Never change the keys used for lookup.
  function displayKey(key) {
    if (key && !/["\\›]|\s{2}|^\s|\s$|[\p{Cc}\p{Bidi_Control}\u2028\u2029]/u.test(key)) return key
    return JSON.stringify(key).replace(/[\p{Cc}\p{Bidi_Control}\u2028\u2029]/gu, (char) =>
      '\\u' + char.charCodeAt(0).toString(16).padStart(4, '0'),
    )
  }
  function add(path, reason) {
    items.push({ key: path.map(displayKey).join(' › '), reason })
  }
  function compare(a, b, path = [], plural = false) {
    const missing = b === undefined
    if (isBranch(a) && (missing || kind(b) === kind(a))) {
      const names = Object.keys(a)
      const plurals = pluralNames(new Set([...names, ...Object.keys(b || {})]))
      if (missing && !names.length) add(path, 'Missing key')
      for (const key of names) {
        const other = !missing && Object.hasOwn(b, key) ? b[key] : undefined
        compare(a[key], other, [...path, key], plurals.has(key))
      }
      const required = !missing && kind(a) === 'object' ? sharedPluralTokens(a, names) : null
      for (const key of Object.keys(b || {}))
        if (!Object.hasOwn(a, key)) {
          add([...path, key], plurals.has(key) ? 'Review extra plural form' : 'Extra key')
          if (required && pluralCategory.test(key) && typeof b[key] === 'string') {
            const actual = tokenCounts(b[key])
            if (actual && [...required].some(([name, min]) => (actual.get(name) || 0) < min))
              add([...path, key], 'Review placeholder differences')
          }
        }
      return
    }
    if (missing) add(path, plural ? 'Review missing plural form' : 'Missing key')
    else if (
      typeof a === 'string' &&
      a.trim() &&
      (b === null || (typeof b === 'string' && /^[\s\u200b]*$/u.test(b)))
    )
      add(path, 'Empty translation')
    else if (kind(a) !== kind(b))
      add(path, 'Type mismatch · expected ' + kind(a) + ', received ' + kind(b))
    else if (typeof a === 'string') {
      const text = b.trim()
      const key = path.join('.')
      const raw =
        /^(?:common|app|actions?|auth|errors?|messages?|checkout|cart|booking|account|header|footer|nav|menu|form|buttons?|labels?|i18n|translation|home|profile|settings|validation|product)[.:][a-z][\w-]*(?:\.[a-z][\w-]*)*$/i
      const expected = signature(a), actual = signature(b)
      if (expected !== actual) {
        add(path, 'Review placeholder differences')
        // Compare unsupported patterns privately. Never attach message text to a report.
        if (manualMessages && (expected.startsWith('manual:') || actual.startsWith('manual:')))
          manualMessages.set(items.at(-1), [a, b])
      }
      if (
        (text === key && text !== a.trim()) ||
        (raw.test(text) && !/\.(?:org|net|edu|com|io|dev|app|js|json|html|pdf)$/i.test(text))
      )
        add(path, 'Review raw translation key')
      else if (
        text.length <= 180 &&
        a.trim() === text &&
        !/@|https?:\/\//i.test(text) &&
        !/(?:^|\.)(?:brand|company|name|productName|email|url|file|code)$/i.test(key) &&
        (/\p{L}+\s+\p{L}+/u.test(text) ||
          /^(?:save|submit|cancel|continue|delete|checkout|search|next|previous|close|settings|password)$/i.test(
            text,
          ))
      )
        add(path, 'Review identical phrase')
    }
  }
  compare(source, translation)
  return { items, total }
}

// JSON.parse retains only the final value of a repeated key. Check the
// validated source tokens before using the parsed result. Decode escaped
// names and scope the seen keys to their enclosing object, even inside arrays.
function parseDictionary(raw, side) {
  let data
  try {
    data = JSON.parse(raw)
  } catch {
    throw Error('Unable to read the ' + side + ' file. Check JSON syntax.')
  }
  const scopes = []
  for (const [token] of raw.matchAll(/"(?:[^"\\]|\\[\s\S])*"\s*:?|[{}[\]]/g)) {
    if (token === '{' || token === '[') {
      if (scopes.length > 25) throw Error('Limit each dictionary to 10,000 entries and 25 levels.')
      scopes.push(token === '{' ? new Set() : null)
    } else if (token === '}' || token === ']') scopes.pop()
    else if (token.endsWith(':')) {
      const key = JSON.parse(token.slice(0, -1))
      const current = scopes.at(-1)
      if (current.has(key))
        throw Error(
          'Duplicate key in the ' +
            side +
            ' file. Keep only one entry for each name in the same object.',
        )
      current.add(key)
    }
  }
  return data
}

if (typeof document !== 'undefined') {
  const item = (id) => document.getElementById(id)
  const dialog = item('catalog')
  const formats = document.createElement('details')
  const summary = document.createElement('summary')
  summary.textContent = 'Supported translation formats'
  const description = document.createElement('p')
  description.textContent =
    'Use UTF-8 JSON objects with nested keys or arrays. Duplicate keys in the same object are rejected. Quotes mark a single key, even if it contains ›. Prism compares paths, types, common raw keys and placeholders such as {}, {name}, {{name}}, {{- name}}, ${name}, %{name}, :name, %(name)s, %s, %@ and $NAME$. Plural keys such as one, other and items_few are compared structurally. A simple ICU plural with plain text branches counts as one named argument. Review plural wording and complex ICU messages manually. File limits are 10,000 entries, 25 levels and 512 characters per key.'
  formats.append(summary, description)
  dialog.querySelector('p').after(formats)
  let sequence = 0
  function clear() {
    sequence++
    item('jsonList').replaceChildren()
    item('jsonStatus').textContent = ''
  }
  item('catalogBtn').onclick = () => dialog.showModal()
  item('closeJson').onclick = () => dialog.close()
  dialog.onclose = () => {
    clear()
    item('sourceJson').value = item('targetJson').value = ''
  }
  dialog.onchange = clear
  function render(values, prefix = '') {
    const { items, total } = compareDictionaries(...values)
    item('jsonStatus').textContent = prefix +
      total +
      ' non-empty source strings · ' +
      items.length +
      ' findings' +
      (items.length > 250 ? ' · First 250 shown' : '')
    for (const { key, reason } of items.slice(0, 250)) {
      const li = document.createElement('li')
      const label = document.createElement('bdi')
      label.textContent = key
      li.append(reason + ' — ', label)
      item('jsonList').append(li)
    }
  }
  const sample = item('sampleJson')
  if (sample) {
    sample.onclick = () => {
      clear()
      render([
        { cart: { pay: 'Pay {amount}', cancel: 'Cancel' }, welcome: 'Hello {name}' },
        { cart: { pay: 'செலுத்தவும்' }, welcome: '' }
      ], 'Sample only · No files read · ')
      const status = item('jsonStatus')
      status.tabIndex = -1
      status.focus()
      status.scrollIntoView({ block: 'center' })
    }
    if (location.hash === '#catalog-demo') {
      item('catalogBtn').focus()
      dialog.showModal()
      sample.click()
    }
  }
  item('compareJson').onclick = async () => {
    clear()
    const task = sequence
    try {
      const values = await Promise.all(
        ['sourceJson', 'targetJson'].map(async (id) => {
          const file = item(id).files[0]
          if (!file || file.size > 1048576) throw Error('Choose two JSON files, up to 1 MiB each.')
          const side = id === 'sourceJson' ? 'source' : 'translation'
          let raw
          try {
            raw = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer())
          } catch {
            throw Error('Unable to read the ' + side + ' file. Save it as UTF-8 JSON and try again.')
          }
          return parseDictionary(raw, side)
        }),
      )
      if (sequence !== task) return
      render(values)
    } catch (error) {
      if (sequence === task) item('jsonStatus').textContent = error.message
    }
  }
}

// Node callers use the same parser and rules as both browser interfaces.
if (typeof module !== 'undefined' && module.exports)
  module.exports = { parseDictionary, compareDictionaries }
