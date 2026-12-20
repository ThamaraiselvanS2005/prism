'use strict'
;(() => {
  const el = (id) => document.getElementById(id)
  const labels = {
    added: 'New',
    raised: 'Higher severity',
    changed: 'Other changes',
    retained: 'Still present',
    absent: 'No longer seen',
  }
  const guidance = {
    'web-identity':
      'A URL query was omitted or the report predates this check. Verify the same view, language and step in both captures.',
    'control-count':
      'The number of controls changed. Check that the intended actions are still present.',
    'focus-path': 'The keyboard path changed. Compare Tab and Shift+Tab on both pages.',
    'missing-focus': 'A keyboard trace is missing. Repeat both scans with keyboard checks enabled.',
    'focus-coverage':
      'Keyboard coverage was limited. Check for missed controls and verify focus manually.',
    'missing-structure': 'The control count is missing. Check that the same page loaded.',
    'scan-warning': 'Read the warnings in the original scan.',
    snapshot: 'Check both HTML captures against the original page.',
    language: 'The declared language changed. Check that the correct translation loaded.',
  }
  const names = new Intl.DisplayNames(['en'], { type: 'language' })
  let pair,
    result,
    page = 0,
    epoch = 0,
    example = false,
    reverse = false
  const pageSize = 20
  function add(parent, tag, txt, cls) {
    const e = document.createElement(tag)
    if (cls) e.className = cls
    e.textContent = txt
    parent.append(e)
    return e
  }
  function reset(clearFiles = false) {
    epoch++
    pair = result = null
    reverse = example = false
    el('result').hidden = el('error').hidden = true
    el('direction').textContent = ''
    for (const id of ['list', 'notice', 'error', 'locale', 'stats', 'bars', 'showing'])
      el(id).replaceChildren()
    el('filter').value = el('find').value = ''
    if (clearFiles) {
      for (const id of ['before', 'after']) el(id).value = ''
      el('same').checked = false
      el('guide').open = false
    }
  }
  function fail(message) {
    reset()
    el('error').hidden = false
    el('error').textContent = message
  }
  function description(r) {
    return (
      names.of(r.lang) +
      ' · ' +
      r.width +
      ' × ' +
      r.height +
      ' · ' +
      r.scale +
      '%' +
      (r.variant === 'Single' ? '' : ' · ' + r.variant)
    )
  }
  function list() {
    if (!result) return
    const q = el('find').value.trim().toLowerCase()
    const filtered = result.rows.filter(
      (x) =>
        (!el('filter').value || el('filter').value === x.state) &&
        (!el('locale').value || el('locale').value === x.run.lang) &&
        (!q || (x.rule + ' ' + x.selector).toLowerCase().includes(q)),
    )
    const start = page * pageSize,
      end = Math.min(start + pageSize, filtered.length)
    el('list').replaceChildren()
    el('showing').textContent = end
      ? start + 1 + '–' + end + ' of ' + filtered.length + ' occurrences'
      : 'No matching occurrences'
    for (const x of filtered.slice(start, end)) {
      const row = add(el('list'), 'div', '', 'entry')
      add(row, 'strong', labels[x.state])
      const issue = add(row, 'div', x.rule)
      add(issue, 'code', x.selector)
      const meta = add(row, 'div', description(x.run))
      const evidence = (a, b) => [a, b].filter(Boolean).join(' · ')
      add(
        meta,
        'small',
        x.state === 'raised' || x.state === 'changed'
          ? evidence(x.from, x.previous) + ' → ' + evidence(x.to, x.confidence)
          : evidence(x.to || x.from, x.confidence),
      )
    }
    el('prev').disabled = !page
    el('next').disabled = end >= filtered.length
    el('prev').hidden = el('next').hidden = filtered.length <= pageSize
  }
  function draw() {
    try {
      result = PrismCompare.compare(...pair, { sameView: el('same').checked })
    } catch (e) {
      fail(e.message)
      return
    }
    const { exit, counts, runs, limited } = result.summary
    const notice = el('notice')
    notice.className = exit === 0 ? '' : 'review'
    notice.textContent =
      (example
        ? limited
          ? 'Missing button simulation · '
          : 'Shop example · '
        : 'Your reports · ') +
      (reverse ? 'Reversed · ' : '') +
      runs.length +
      ' matched runs. ' +
      (limited
        ? 'Limited evidence. Verify the captures before judging changes.'
        : exit === 1
          ? 'New or higher-severity findings need review.'
          : exit === 2
            ? 'Severity or confidence changed. Review the details.'
            : 'No new or higher-severity findings.')
    el('result').hidden = false
    el('direction').textContent = reverse
      ? 'Showing After → Before. Reverse again to restore the original order.'
      : 'Showing Before → After.'
    el('stats').replaceChildren()
    for (const k of Object.keys(labels)) add(add(el('stats'), 'div', labels[k]), 'b', counts[k])
    el('bars').replaceChildren()
    const max = Math.max(1, ...runs.flatMap((r) => [r.before, r.after]))
    for (const r of runs) {
      const row = add(el('bars'), 'div', '', 'bar')
      add(row, 'span', description(r) + (r.caution ? ' · Review' : ''))
      const lines = add(row, 'div', '')
      lines.setAttribute('aria-hidden', 'true')
      for (const n of [r.before, r.after])
        add(lines, 'div', '', 'track').style.width = (n / max) * 100 + '%'
      add(row, 'b', r.before + ' → ' + r.after)
      if (r.reasons.length)
        add(row, 'p', r.reasons.map((code) => guidance[code]).join(' '), 'advice')
    }
    el('locale').replaceChildren(new Option('All languages', ''))
    for (const code of new Set(runs.map((r) => r.lang)))
      el('locale').add(new Option(names.of(code), code))
    el('filter').value = el('find').value = ''
    page = 0
    list()
  }
  function exampleView() {
    reset(true)
    example = true
    pair = PrismSamples
    draw()
  }
  async function load() {
    reset()
    const stamp = epoch
    const files = ['before', 'after'].map((id) => el(id).files[0])
    if (files.some((f) => !f)) return fail('Choose a before file and an after file.')
    if (files.some((f) => f.size > PrismCompare.maxBytes))
      return fail('Each report must be 24 MiB or smaller. Export without screenshots.')
    el('notice').textContent = 'Reading reports locally…'
    try {
      const parsed = []
      for (const f of files) {
        const bytes = await f.arrayBuffer()
        if (epoch !== stamp) return
        parsed.push(PrismCompare.parse(bytes))
      }
      pair = parsed
      draw()
    } catch {
      if (epoch === stamp) fail('Could not read both reports. Choose valid UTF-8 JSON files.')
    }
  }
  for (const id of ['before', 'after', 'same'])
    el(id).onchange = () => {
      if (id !== 'same') el('same').checked = false
      reset()
    }
  for (const id of ['filter', 'locale', 'find'])
    el(id).oninput = () => {
      page = 0
      list()
    }
  el('prev').onclick = () => {
    page--
    list()
  }
  el('next').onclick = () => {
    page++
    list()
  }
  el('sample').onclick = exampleView
  el('missing').onclick = () => {
    reset(true)
    example = true
    pair = structuredClone(PrismSamples)
    // Simulate lost coverage without altering the bundled measurements.
    for (const run of pair[1].runs) {
      run.structure.controls--
      run.focusOrder = run.focusOrder.filter((s) => s.selector !== '#action')
    }
    draw()
  }
  el('clear').onclick = () => {
    reset(true)
    el('notice').textContent = 'Cleared. Choose two reports or load the example.'
  }
  el('compare').onclick = load
  el('swap').onclick = () => {
    if (!pair) return
    pair = [pair[1], pair[0]]
    reverse = !reverse
    draw()
  }
  el('save').onclick = () => {
    if (!result) return
    const url = URL.createObjectURL(
      new Blob(
        [
          JSON.stringify(
            { ...result.summary, example, reverse, simulated: example && result.summary.limited },
            null,
            2,
          ),
        ],
        {
          type: 'application/json',
        },
      ),
    )
    const link = document.createElement('a')
    link.href = url
    link.download = 'prism-counts.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 2000)
  }
  exampleView()
})()
