// Shared pure comparison engine. Never copy report content into the public summary.
const PrismCompare = (() => {
  const maxBytes = 24 * 1024 * 1024
  const levels = ['Needs review', 'Low', 'Medium', 'High', 'Critical']
  const langs = 'en ta de ar hi ml te kn fr es ja zh'.split(' ')
  const obj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x)
  const str = (v, n) => typeof v === 'string' && v.length <= n && v.trim().length > 0
  const check = (
    ok,
    msg = 'Unexpected report structure. Use an unedited full Prism JSON export.',
  ) => {
    if (!ok) throw Error(msg)
  }
  const integer = (v, min, max) => Number.isInteger(v) && v >= min && v <= max
  const pack = JSON.stringify
  function parse(bytes) {
    check(
      bytes.byteLength <= maxBytes,
      'Each report must be 24 MiB or smaller. Export without screenshots.',
    )
    try {
      return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
    } catch {
      throw Error('Expected a UTF-8 JSON report.')
    }
  }
  function key(run, sameView) {
    const { lang, width, height, source, settings: s, variant = 'Single' } = run
    check(langs.includes(lang) && integer(width, 320, 1920) && integer(height, 480, 1200))
    check(['Original', 'Adjusted', 'Single'].includes(variant) && obj(s))
    const {
      scale,
      expansion,
      layout,
      accessibility,
      keyboard = false,
      spacing,
      rtl,
      focusLimit = 16,
      fontLimit = 8,
    } = s
    check(
      [100, 150, 200].includes(scale) &&
        integer(expansion, 0, 100) &&
        [layout, accessibility, keyboard, spacing, rtl].every((v) => typeof v === 'boolean') &&
        (layout || accessibility),
    )
    check([8, 16, 32, 48].includes(focusLimit) && [8, 16, 32].includes(fontLimit))
    check(
      Object.keys(s).every((x) =>
        [
          'scale',
          'expansion',
          'layout',
          'accessibility',
          'keyboard',
          'spacing',
          'rtl',
          'focusLimit',
          'fontLimit',
        ].includes(x),
      ),
      'Unknown settings. Use matching supported versions.',
    )
    let page
    if (['lab', 'lab-fixed'].includes(source)) {
      check(['store', 'portfolio', 'account', 'dashboard'].includes(run.scenario))
      page = ['example', run.scenario]
    } else if (['demo', 'fixed'].includes(source)) page = ['example', 'booking']
    else if (source === 'web') {
      check(
        str(run.url, 2048) && run.url.startsWith('https://') && str(run.finalUrl ?? run.url, 4096),
      )
      page = ['web', run.url, run.finalUrl ?? run.url]
    } else {
      check(source === 'snapshot')
      check(
        sameView === true,
        'Confirm that both HTML captures represent the same view. Snapshots lack a stable page address.',
      )
      page = ['snapshot']
    }
    return pack([
      page,
      lang,
      width,
      height,
      variant,
      scale,
      expansion,
      layout,
      accessibility,
      keyboard,
      spacing,
      rtl,
      focusLimit,
      fontLimit,
    ])
  }
  function index(report, sameView) {
    check(obj(report) && report.version === '0.5.0', 'Use a Prism 0.5.0 report.')
    check(
      !report.privateSummary,
      'Private summaries replace selectors. Export JSON with screenshots omitted and private summary off.',
    )
    check(
      report.cancelled === false &&
        integer(report.planned, 1, 12) &&
        Array.isArray(report.runs) &&
        report.runs.length === report.planned,
      'Cancelled or missing runs. Repeat the full scan.',
    )
    const map = new Map()
    for (const r of report.runs) {
      check(
        obj(r) &&
          ['Completed', 'Completed with limitations'].includes(r.status) &&
          !r.error &&
          !r.omittedCount &&
          !r.ignored &&
          !r.contentChanged,
        'Incomplete evidence. Check the source captures and repeat the scan.',
      )
      check(
        Array.isArray(r.issues) &&
          r.issues.length <= 500 &&
          Array.isArray(r.warnings) &&
          r.warnings.every((x) => str(x, 2048)),
      )
      check(integer(r.failed, 0, 100000) && (!r.failed || r.issues.length > 0))
      if (r.structure !== undefined)
        check(obj(r.structure) && integer(r.structure.controls, 0, 10000))
      if (r.focusOrder !== undefined)
        check(
          Array.isArray(r.focusOrder) &&
            r.focusOrder.length <= 96 &&
            r.focusOrder.every(
              (step) =>
                obj(step) &&
                ['Tab', 'Shift+Tab'].includes(step.direction) &&
                str(step.selector, 2048),
            ),
        )
      if (r.keyboardNotes !== undefined)
        check(Array.isArray(r.keyboardNotes) && r.keyboardNotes.every((note) => str(note, 2048)))
      const id = key(r, sameView)
      check(!map.has(id), 'Duplicate run. Keep only one run per test condition.')
      for (const i of r.issues) {
        check(
          obj(i) &&
            str(i.rule, 128) &&
            str(i.category, 128) &&
            str(i.selector, 2048) &&
            levels.includes(i.severity) &&
            str(i.confidence, 64),
        )
        check(i.rule !== 'limit', 'Findings were truncated. Repeat with a smaller page.')
      }
      map.set(id, r)
    }
    return map
  }
  function group(issues) {
    const groups = new Map()
    for (const i of issues) {
      const k = pack([i.category, i.rule, i.selector])
      if (!groups.has(k)) groups.set(k, [])
      groups.get(k).push(i)
    }
    return groups
  }
  // Cancel exact matches before pairing residual occurrences by descending severity.
  function pair(left, right, emit) {
    const a = group(left),
      b = group(right)
    const rank = (i) => levels.indexOf(i.severity)
    const sort = (i, j) => rank(j) - rank(i) || i.confidence.localeCompare(j.confidence, 'en')
    for (const k of new Set([...a.keys(), ...b.keys()])) {
      let remaining = [...(b.get(k) || [])].sort(sort)
      let old = []
      for (const i of (a.get(k) || []).sort(sort)) {
        const ix = remaining.findIndex(
          (x) => x.severity === i.severity && x.confidence === i.confidence,
        )
        if (ix < 0) old.push(i)
        else emit('retained', i, remaining.splice(ix, 1)[0])
      }
      for (let n = 0; n < Math.max(old.length, remaining.length); n++) {
        const x = old[n],
          y = remaining[n]
        emit(!x ? 'added' : !y ? 'absent' : rank(y) > rank(x) ? 'raised' : 'changed', x, y)
      }
    }
  }
  // The CLI and downloaded summary expose only fixed codes, never captured values.
  function reviewReasons(x, y) {
    const reasons = []
    if ([x, y].some((r) => r.status !== 'Completed' || r.warnings.length))
      reasons.push('scan-warning')
    if (x.source === 'snapshot') reasons.push('snapshot')
    // Legacy exports removed queries without saying whether one was present.
    if (x.source === 'web' && (x.queryOmitted !== false || y.queryOmitted !== false))
      reasons.push('web-identity')
    if (x.language !== y.language) reasons.push('language')
    if (!x.structure || !y.structure) reasons.push('missing-structure')
    else if (x.structure.controls !== y.structure.controls) reasons.push('control-count')
    if (x.settings.keyboard && x.settings.accessibility) {
      // Ignore geometry changes as the layout may legitimately have been repaired.
      const path = (r) => pack(r.focusOrder.map((s) => [s.direction, s.selector]))
      if (!x.focusOrder || !y.focusOrder) reasons.push('missing-focus')
      else if (path(x) !== path(y)) reasons.push('focus-path')
      if (
        [x, y].some(
          (r) =>
            !r.focusOrder?.length ||
            r.keyboardNotes?.some((note) =>
              /-step limit|could not be restored|first 300 candidates|outside both samples/.test(
                note,
              ),
            ),
        )
      )
        reasons.push('focus-coverage')
    }
    return reasons
  }
  function compare(before, after, { sameView = false } = {}) {
    const a = index(before, sameView),
      b = index(after, sameView)
    check(
      a.size === b.size && [...a.keys()].every((id) => b.has(id)),
      'Test conditions differ. Match the page, languages, viewports, text settings and checks.',
    )
    const counts = { added: 0, raised: 0, changed: 0, retained: 0, absent: 0 }
    const rows = [],
      runs = []
    let limited = false
    for (const [id, x] of a) {
      const y = b.get(id)
      const reasons = reviewReasons(x, y)
      const caution = reasons.length > 0
      limited ||= caution
      const run = {
        lang: x.lang,
        width: x.width,
        height: x.height,
        scale: x.settings.scale,
        variant: x.variant || 'Single',
        before: x.issues.length,
        after: y.issues.length,
        caution,
        reasons,
      }
      runs.push(run)
      pair(x.issues, y.issues, (state, old, now) => {
        counts[state]++
        const i = now || old
        rows.push({
          state,
          run,
          rule: i.rule,
          selector: i.selector,
          category: i.category,
          from: old?.severity,
          to: now?.severity,
          confidence: i.confidence,
          previous: old?.confidence,
        })
      })
    }
    const priority = Object.keys(counts)
    rows.sort((x, y) => priority.indexOf(x.state) - priority.indexOf(y.state))
    const exit = limited ? 2 : counts.added || counts.raised ? 1 : counts.changed ? 2 : 0
    return { summary: { schema: 1, exit, limited, counts, runs }, rows }
  }
  return { maxBytes, parse, compare }
})()
if (typeof module !== 'undefined') module.exports = PrismCompare
