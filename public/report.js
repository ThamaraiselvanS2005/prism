// Keep this function self-contained. The offline export embeds the same renderer.
function showReport(root, report) {
  // A storage-limit notice is not an issue. Preserve the omitted count without
  // inflating group totals or inventing evidence for findings beyond the cap.
  const runs = report.runs.map((run) => {
    const marker = run.issues?.find((issue) => issue.rule === 'limit')
    if (!marker) return run
    const omittedCount = parseInt(marker.title, 10) || 0
    return {
      ...run,
      omittedCount,
      status: !run.status || run.status === 'Completed' ? 'Completed with limitations' : run.status,
      warnings: [...(run.warnings || []), marker.title + '. Counts cover recorded findings only.'],
      issues: run.issues.filter((issue) => issue.rule !== 'limit'),
    }
  })
  root.classList.add('report')
  root.innerHTML = `
    <div class="r-top">
      <div><div class="r-batch"></div><h1 tabindex="-1">Test report</h1><div class="r-meta"></div></div>
      <div class="r-downloads"><div class="r-actions"><button>Export JSON</button><button>Export CSV</button><button class="r-primary">Export HTML</button></div>
      <label><input type="checkbox" class="r-omit"> Omit screenshots from HTML and JSON</label>
      <label><input type="checkbox" class="r-private"> Private summary for all exports</label>
      <small class="r-privacy">Review screenshots, URLs and text before sharing.</small></div>
    </div>
    <div role="status" class="r-status"></div>
    <div class="r-stats"></div>
    <div class="r-errors"></div>
    <div class="r-switch" role="group" aria-label="Report view"><button aria-pressed="true">Findings</button><button aria-pressed="false">Screens</button><button aria-pressed="false" hidden>Changes</button></div>
    <section aria-label="Findings">
      <div class="r-tools"><input type="search" aria-label="Search issues" placeholder="Search issues or selectors"></div>
      <div class="r-split">
        <div class="r-panel"><div class="r-count" aria-live="polite"></div><div class="r-list"></div></div>
        <div class="r-panel r-detail"></div>
      </div>
    </section>
    <section aria-label="Screens" hidden class="r-compare"></section>
    <section aria-label="Changes" hidden class="r-diff"></section>
    <p class="r-note">Groups match one category, rule and selector across this batch. A selector may refer to different content between runs. Rule counts include each analyzed run, even if partially rendered. A single rule may flag several elements. Automated checks cannot establish WCAG compliance. Check keyboard access, focus visibility, reading order and translation quality manually.</p>
    <dialog aria-label="Screenshot"><div class="r-bar"><button>Fit width</button><button>Close</button></div><div class="r-zoom"></div></dialog>`
  const find = (selector) => root.querySelector(selector)
  const add = (parent, tag, text = '', cls = '') => {
    const node = document.createElement(tag)
    node.textContent = text
    if (cls) node.className = cls
    parent.append(node)
    return node
  }
  const unique = (array) => [...new Set(array)]
  const names = new Intl.DisplayNames(['en'], { type: 'language' })
  const locale = (run) => (run.lang ? names.of(run.lang) : 'Default')
  const address = (run) => {
    if (run.source === 'snapshot') return 'Local HTML snapshot'
    if (run.source === 'lab' || run.source === 'lab-fixed')
      return (
        'Dynamic sample · ' + run.scenario + (run.source === 'lab' ? ' · With issues' : ' · Corrected')
      )
    if (run.source === 'demo' || run.source === 'fixed')
      return 'Travel demo · ' + (run.source === 'demo' ? 'With issues' : 'Corrected layout')
    if (run.redirects && run.finalUrl) return run.url + ' → ' + run.finalUrl
    return run.url
  }
  const actual = (run) =>
    !report.privateSummary && ['web', 'snapshot'].includes(run.source)
      ? ' · Page language: ' + (run.language || 'undeclared')
      : ''
  const state = (run) =>
    run.status || (run.error ? 'Failed' : run.ignored ? 'Completed with limitations' : 'Completed')
  const usable = (run) =>
    !run.error && !['Unsupported page', 'Failed', 'Cancelled'].includes(state(run))
  const viewport = (run) => run.width + ' × ' + run.height
  const label = (run) =>
    locale(run) + '  ·  ' + viewport(run) + (run.variant ? ' · ' + run.variant : '')
  const successful = runs.filter(usable)
  const levels = ['Critical', 'High', 'Medium', 'Low', 'Needs review']
  const entries = successful.flatMap((run) => run.issues.map((issue) => ({ run, issue })))
  const conditions = ({
    scale,
    expansion,
    spacing,
    rtl,
    layout,
    accessibility,
    keyboard,
    focusLimit,
    fontLimit,
  } = {}) =>
    [
      layout && 'Layout',
      layout && fontLimit && fontLimit !== 8 && 'Font sample up to ' + fontLimit,
      accessibility && 'Accessibility',
      accessibility &&
        keyboard &&
        'Keyboard' + (focusLimit ? ' · up to ' + focusLimit + ' steps per direction' : ''),
      scale && scale !== 100 && scale + '% text',
      expansion && '+' + expansion + '% simulated',
      spacing && 'Extra spacing',
      rtl && 'RTL simulation',
    ]
      .filter(Boolean)
      .join('  ·  ')
  const key = (issue) => JSON.stringify([issue.rule, issue.selector || '', issue.category])
  const elapsed = (run) =>
    Number.isFinite(run.elapsedMs) ? (run.elapsedMs / 1000).toFixed(2) + ' s' : ''
  const statistics = {
    planned: report.planned || runs.length,
    analyzed: successful.length,
    uniqueIssues: unique(entries.map((e) => key(e.issue))).length,
    occurrences: entries.length,
    omittedOccurrences: successful.reduce((n, r) => n + (r.omittedCount || 0), 0),
    skipped: Math.max(0, (report.planned || runs.length) - runs.length),
    unsupported: runs.filter((run) => state(run) === 'Unsupported page').length,
    partial: runs.filter((run) => state(run) === 'Partially rendered').length,
    failed: runs.filter((run) => state(run) === 'Failed').length,
    limited: runs.filter((run) => state(run) === 'Completed with limitations').length,
  }
  const batch = find('.r-batch')
  const caution =
    report.cancelled ||
    statistics.skipped ||
    statistics.partial ||
    statistics.failed ||
    statistics.unsupported ||
    statistics.limited
  const batchState = report.cancelled
    ? 'Cancelled'
    : !successful.length
      ? 'No usable runs'
      : statistics.failed || statistics.partial || statistics.unsupported || statistics.skipped
        ? 'Partial results'
        : statistics.limited
          ? 'Review limitations'
          : 'Complete'
  batch.textContent =
    batchState + ' · ' + statistics.analyzed + ' of ' + statistics.planned + ' runs analyzed'
  batch.classList.toggle('r-limited', Boolean(caution))
  const summary = find('.r-meta')
  const addresses = unique(runs.map(address))
  add(
    summary,
    'strong',
    addresses.length > 2 ? addresses.length + ' page addresses' : addresses.join('  ·  '),
  )
  const distinct = unique(runs.map((r) => conditions(r.settings)))
  const hasPairs = runs.some((r) => r.variant === 'Original')
  add(
    summary,
    'div',
    (hasPairs && distinct.length > 1 ? 'Original and adjusted · ' : '') +
      (distinct.at(-1) || 'No analyzed settings'),
  )
  const omitControl = find('.r-omit')
  const privateControl = find('.r-private')
  function privacy() {
    omitControl.disabled = privateControl.checked
    find('.r-privacy').textContent =
      privateControl.checked || report.privateSummary
        ? 'Excludes screenshots, addresses, selectors and detailed page text. Counts, rules and test settings remain.'
        : omitControl.checked || report.screenshotsOmitted
          ? 'Screenshots omitted. Check URLs and text before sharing.'
          : 'Review screenshots, URLs and text before sharing.'
  }
  if (report.screenshotsOmitted) omitControl.parentElement.hidden = true
  if (report.privateSummary) privateControl.parentElement.hidden = true
  omitControl.onchange = privateControl.onchange = privacy
  privacy()
  if (statistics.omittedOccurrences)
    add(
      summary,
      'div',
      statistics.omittedOccurrences +
        ' additional occurrences omitted. Counts cover recorded evidence only.',
    )
  if (report.privateSummary) add(summary, 'div', 'Private summary · Element numbers replace selectors.')
  if (runs.some((run) => run.source === 'web')) {
    add(
      summary,
      'div',
      'Languages indicate requests. Check the actual text in Screens. Page scripts and third-party resources are restricted.',
    )
  }
  if (successful.length) {
    const disclosure = add(find('.r-stats').parentElement, 'details', '', 'r-breakdown')
    find('.r-stats').after(disclosure)
    add(disclosure, 'summary', 'Run details and severity')
    if (successful.some((r) => r.lang === 'ar' || r.lang === 'ta'))
      add(disclosure, 'p', 'Check contrast manually, especially for Tamil and Arabic text.')
    for (const run of successful) {
      const row = add(disclosure, 'div')
      add(row, 'strong', [label(run), state(run), elapsed(run)].filter(Boolean).join(' · '))
      if (addresses.length > 2) add(row, 'small', address(run))
      if (run.encoding) add(row, 'small', run.encoding)
      if (run.resourceFailures) {
        const failedResources = Object.entries(run.resourceFailures)
          .filter(([, n]) => n > 0)
          .map(([type, n]) => n + ' ' + type)
        if (failedResources.length) add(row, 'small', 'Unavailable · ' + failedResources.join(', '))
      }
      add(
        row,
        'span',
        levels
          .map((level) => [level, run.issues.filter((i) => i.severity === level).length])
          .filter(([, n]) => n)
          .map(([level, n]) => level + ' ' + n)
          .join(' · ') || 'No findings',
      )
    }
  }
  const sum = (key) => successful.reduce((total, run) => total + (run[key] || 0), 0)
  Object.assign(statistics, {
    passedRules: sum('passed'),
    failedRules: sum('failed'),
    reviewRules: sum('review'),
  })
  for (const [name, value] of [
    ['Unique issues', statistics.uniqueIssues],
    ['Occurrences', entries.length],
    ['Passed rules', sum('passed')],
    ['Failed rules', sum('failed')],
    ['Review rules', sum('review')],
  ]) {
    const box = add(find('.r-stats'), 'div')
    add(box, 'span', name)
    add(box, 'strong', successful.length ? value : '—')
  }
  const errors = find('.r-errors')
  if (report.cancelled || statistics.skipped)
    add(
      errors,
      'p',
      (report.cancelled ? 'Cancelled. ' : 'Partial batch. ') +
        statistics.skipped +
        (statistics.skipped === 1 ? ' run has no result.' : ' runs have no result.'),
    )
  const warningGroups = new Map()
  for (const run of runs) {
    const notices = [
      ...(run.warnings || []),
      ...(run.keyboardNotes || []),
      ...(run.contrastNotes || []),
    ]
    if (run.error) notices.unshift(run.error)
    if (run.ignored && !notices.length)
      notices.push(run.ignored + ' resource requests unavailable. Check Screens.')
    if (state(run) === 'Completed' && !notices.length) continue
    const description = [state(run), ...unique(notices)].join(' · ')
    if (!warningGroups.has(description)) warningGroups.set(description, [])
    warningGroups.get(description).push(run)
  }
  for (const [text, group] of warningGroups) {
    const note = add(errors, 'p', '', usable(group[0]) ? 'r-caution' : '')
    const affected =
      group.length === runs.length && group.length > 1
        ? 'All ' + group.length + ' runs'
        : group.map(label).join(', ')
    add(note, 'strong', affected)
    add(note, 'span', ' — ' + text)
  }
  if (statistics.partial)
    add(
      errors,
      'p',
      'Incomplete rendering can hide defects. Review the captured screens before interpreting these results.',
    )
  // A matching selector is only a hint. Never infer that a fix worked from missing content.
  const changes = []
  const paired = new Set()
  const limited = (run) => state(run) !== 'Completed' || run.omittedCount > 0
  for (const after of successful.filter((run) => run.variant === 'Adjusted')) {
    const before = successful.find(
      (run) =>
        !paired.has(run) &&
        run.variant === 'Original' &&
        run.lang === after.lang &&
        run.source === after.source &&
        run.scenario === after.scenario &&
        run.url === after.url &&
        viewport(run) === viewport(after),
    )
    if (!before) continue
    paired.add(before)
    const differences = []
    if (after.contentChanged)
      differences.push(
        'Visible text or control identity changed before adjustments. Verify both captures show the same content.',
      )
    if (limited(before) || limited(after)) differences.push('Rendering or analysis was limited.')
    if (before.finalUrl && after.finalUrl && before.finalUrl !== after.finalUrl)
      differences.push('The destination changed.')
    if (before.language !== after.language) differences.push('The declared language changed.')

    if (
      before.structure &&
      after.structure &&
      ['elements', 'controls', 'textLength'].some((k) => before.structure[k] !== after.structure[k])
    )
      differences.push('Page structure or text length changed between captures.')
    const controls = (run) => unique((run.focusOrder || []).map((step) => step.selector))
    const first = controls(before),
      last = controls(after)
    if (first.length !== last.length || first.some((k) => !last.includes(k)))
      differences.push('The sampled keyboard controls changed.')
    if (
      ['layout', 'accessibility', 'keyboard', 'focusLimit'].some(
        (k) => before.settings?.[k] !== after.settings?.[k],
      )
    )
      differences.push('The checks or keyboard depth differed between runs.')
    const adjustments = conditions({ ...after.settings, layout: false, accessibility: false })
    const prior = new Map(before.issues.map((i) => [key(i), i]))
    const later = new Map(after.issues.map((i) => [key(i), i]))
    const family = (i) => JSON.stringify([i.category, i.rule])
    const missing = (a, b) => new Set([...a].filter(([id]) => !b.has(id)).map(([, i]) => family(i)))
    const disappeared = missing(prior, later)
    const appeared = missing(later, prior)
    const shifted = new Set([...disappeared].filter((k) => appeared.has(k)))
    if (shifted.size)
      differences.push(
        'The same rule appeared and disappeared at different selectors. A renamed or reordered element may explain both findings.',
      )
    const rows = []
    for (const id of unique([...later.keys(), ...prior.keys()])) {
      const issue = later.get(id) || prior.get(id)
      const change = !prior.has(id) ? 'New' : later.has(id) ? 'Existing' : 'No longer flagged'
      const controlSeen =
        Boolean(issue.selector) && first.includes(issue.selector) && last.includes(issue.selector)
      const possibleMove = change !== 'Existing' && shifted.has(family(issue))
      const continuity = possibleMove
        ? 'Possible selector change'
        : controlSeen
          ? 'Control sampled in both runs'
          : change === 'Existing'
            ? 'Rule and selector matched'
            : 'Element continuity unverified'
      if (change === 'No longer flagged' && !controlSeen && !possibleMove) {
        const missingWarning =
          'A flagged element could not be tracked across both captures. Verify that it is still present and visible before recording a fix.'
        if (!differences.includes(missingWarning)) differences.push(missingWarning)
      }
      const explanation = possibleMove
        ? 'Check for a renamed or reordered element before interpreting this as a new defect or a fix. Element continuity unverified.'
        : change === 'Existing'
          ? 'The same rule flagged this selector in both captures.'
          : change === 'New'
            ? 'Observed only in the adjusted capture. Check whether the text or layout changed under ' +
              (adjustments || 'the selected settings') +
              '.'
            : 'Observed only in the original. Confirm that the same content remains visible in the adjusted capture.'
      rows.push({
        change,
        explanation,
        evidence: continuity,
        category: issue.category,
        possibleSelectorChange: possibleMove,
        confidence: issue.confidence,
        rule: issue.rule,
        selector: issue.selector,
        title: issue.title,
        before: before.issues.indexOf(prior.get(id)),
        after: after.issues.indexOf(later.get(id)),
      })
    }
    changes.push({
      originalRun: runs.indexOf(before),
      adjustedRun: runs.indexOf(after),
      limited: differences.length > 0,
      differences,
      adjustments,
      rows,
    })
  }

  // In private exports, keep the already anonymized comparisons. Geometry,
  // structure and focus paths are deliberately absent from the sanitized runs.
  if (report.privateSummary && report.changes) changes.splice(0, changes.length, ...report.changes)

  // Keep the captured pixels intact. Overlay the measured box in page coordinates.
  function screenshot(parent, run, issue, large = false) {
    if (!/^data:image\/(png|jpeg|webp);base64,/.test(run.screenshot)) {
      add(parent, 'p', 'Screenshot unavailable.')
      return
    }
    const frame = add(parent, large ? 'div' : 'button', '', 'r-shot')
    const image = add(frame, 'img')
    image.alt = label(run) + (large ? ' screenshot' : ' screenshot. Click to zoom')
    const rect = issue?.rect
    image.onload = () => {
      if (!frame.isConnected || !rect || !image.naturalWidth || !image.naturalHeight) return
      if (
        ![rect.x, rect.y, rect.width, rect.height].every(Number.isFinite) ||
        rect.width <= 0 ||
        rect.height <= 0
      ) {
        add(parent, 'p', 'No measurable box for this element. Inspect the screenshot manually.')
        return
      }
      const mark = add(frame, 'span', '', 'r-mark')
      const x = image.naturalWidth / 100,
        y = image.naturalHeight / 100
      const left = Math.max(0, rect.x),
        top = Math.max(0, rect.y)
      const right = Math.min(image.naturalWidth, rect.x + rect.width),
        bottom = Math.min(image.naturalHeight, rect.y + rect.height)
      if (!(right > left && bottom > top)) {
        mark.remove()
        add(parent, 'p', 'This element is outside the captured area.')
        return
      }
      if (
        left !== rect.x ||
        top !== rect.y ||
        right !== rect.x + rect.width ||
        bottom !== rect.y + rect.height
      )
        add(
          parent,
          'p',
          'Part of the element lies outside the capture. Only the visible portion is outlined.',
        )
      Object.assign(mark.style, {
        left: left / x + '%',
        top: top / y + '%',
        width: (right - left) / x + '%',
        height: (bottom - top) / y + '%',
      })
      function center() {
        parent.scrollTop = mark.offsetTop - (parent.clientHeight - mark.offsetHeight) / 2
        parent.scrollLeft = mark.offsetLeft - (parent.clientWidth - mark.offsetWidth) / 2
      }
      // A hidden tab has no measurable size when its image loads.
      // Recenter when the panel first becomes visible or its width changes.
      const observer = new ResizeObserver(() => {
        if (frame.clientWidth) center()
      })
      observer.observe(frame)
      const cleanup = new MutationObserver(() => {
        if (frame.isConnected) return
        observer.disconnect()
        cleanup.disconnect()
      })
      cleanup.observe(root, { childList: true, subtree: true })
      center()
      if (large) {
        const fit = find('.r-bar button')
        fit.onclick = () => {
          fit.textContent = parent.classList.toggle('r-fit') ? 'Actual size' : 'Fit width'
          center()
        }
      }
    }
    image.onerror = () => frame.replaceWith(document.createTextNode('Screenshot could not be decoded.'))
    image.src = run.screenshot
    if (large) return
    frame.onclick = () => {
      const dialog = find('dialog')
      const zoom = find('.r-zoom')
      zoom.replaceChildren()
      zoom.classList.remove('r-fit')
      const [fit, close] = dialog.querySelectorAll('button')
      fit.textContent = 'Fit width'
      fit.onclick = () => {
        fit.textContent = zoom.classList.toggle('r-fit') ? 'Actual size' : 'Fit width'
      }
      close.onclick = () => dialog.close()
      dialog.onclose = () => zoom.replaceChildren()
      dialog.showModal()
      screenshot(zoom, run, issue, true)
    }
  }

  const detail = find('.r-detail')
  function describe({ run, issue }) {
    detail.replaceChildren()
    const header = add(detail, 'div', '', 'r-labels')
    add(header, 'span', issue.severity, 'r-level r-l' + levels.indexOf(issue.severity))
    add(header, 'span', issue.confidence + '  ·  ' + issue.category)
    const title = add(detail, 'h2', issue.title)
    title.tabIndex = -1
    add(detail, 'div', label(run) + '  ·  ' + address(run) + actual(run), 'r-context')
    add(detail, 'div', conditions(run.settings) + ' · ' + state(run), 'r-context')
    add(detail, 'p', issue.description)
    const pair = changes.find((p) => runs[p.adjustedRun] === run || runs[p.originalRun] === run)
    if (pair) {
      const matching = pair.rows.find((row) => key(row) === key(issue))
      if (matching) {
        const message = add(detail, 'p', '', 'r-insight')
        add(message, 'strong', matching.change + ' · ')
        add(message, 'span', matching.explanation + ' ' + matching.evidence + '.')
        if (pair.limited)
          add(message, 'span', ' Compare the captures manually before drawing conclusions.')
      }
    } else if (run.variant === 'Adjusted')
      add(detail, 'p', 'The original run is unavailable. Change could not be assessed.', 'r-insight')
    if (run.screenshot) {
      const caption = add(detail, 'div', '', 'r-caption')
      add(caption, 'strong', 'Screenshot')
      add(caption, 'span', 'Select to zoom')
      screenshot(add(detail, 'div', '', 'r-preview'), run, issue)
    }
    add(detail, 'h3', 'Affected element')
    add(detail, 'code', issue.selector || 'Page')
    add(detail, 'h3', 'Suggested fix')
    add(detail, 'p', issue.fix, 'r-fix')
    const snippet = {
      'text-clip':
        'max-inline-size: 100%;\nwhite-space: normal;\noverflow-wrap: anywhere;\nblock-size: auto;',
      'text-overflow': 'min-inline-size: 0;\nwhite-space: normal;\noverflow-wrap: anywhere;',
      'nested-clip': 'min-inline-size: 0;\nmax-inline-size: 100%;\nblock-size: auto;',
    }[issue.rule]
    if (typeof snippet === 'string' && !report.privateSummary) {
      const advice = add(detail, 'details', '', 'r-css')
      add(advice, 'summary', 'CSS to try for wrapping text')
      add(
        advice,
        'p',
        'Check the container and label in developer tools first. These declarations suit wrapping labels. Keep intentional truncation and single-line fields unchanged.',
      )
      add(advice, 'code', snippet)
    }
    const row = add(detail, 'div', '', 'r-caption')
    if (/^https:\/\/(?:dequeuniversity\.com|www\.w3\.org)\//.test(issue.link)) {
      const a = add(row, 'a', issue.rule + ' ↗')
      Object.assign(a, { href: issue.link, target: '_blank', rel: 'noopener noreferrer' })
    } else add(row, 'span', issue.rule)
    const copy = add(row, 'button', 'Copy details')
    copy.onclick = async () => {
      const text = [
        run.url,
        label(run),
        conditions(run.settings),
        issue.title,
        issue.rule,
        issue.selector,
        issue.description,
        issue.fix,
      ].join('\n')
      try {
        await navigator.clipboard.writeText(text)
        copy.textContent = 'Copied'
      } catch {
        const area = add(detail, 'textarea', text)
        area.setAttribute('aria-label', 'Copy these details manually')
        area.select()
        copy.textContent = 'Selected for copying'
      }
    }
  }

  function dropdown(parent, name, options, onChange) {
    const select = add(parent, 'select')
    select.setAttribute('aria-label', name)
    options.forEach((text, index) => {
      add(select, 'option', text).value = index
    })
    select.onchange = onChange
    return select
  }
  const tools = find('.r-tools')
  const search = find('input[type=search]')
  const filters = [
    ['All severities', (e) => e.issue.severity],
    ['All languages', (e) => locale(e.run)],
    ['All devices', (e) => viewport(e.run)],
    ['All categories', (e) => e.issue.category],
  ].map(([name, get]) => {
    const options = [name, ...unique(entries.map(get))]
    const select = dropdown(tools, name, options, render)
    return (e) => select.selectedIndex === 0 || get(e) === options[select.selectedIndex]
  })
  const sort = dropdown(tools, 'Sort by', ['Severity first', 'Page order', 'Title A–Z'], render)
  const list = find('.r-list')
  const grouping = dropdown(
    tools,
    'Group findings',
    ['All occurrences', 'Group by rule and selector'],
    render,
  )
  const reset = add(tools, 'button', 'Reset filters', 'r-reset')
  reset.onclick = () => {
    search.value = ''
    tools.querySelectorAll('select').forEach((item) => (item.selectedIndex = 0))
    render()
    search.focus()
  }
  search.oninput = render
  function render() {
    reset.hidden =
      !search.value && !Array.from(tools.querySelectorAll('select')).some((s) => s.selectedIndex)
    list.replaceChildren()
    detail.replaceChildren()
    const query = search.value.trim().toLowerCase()
    const matches = entries.filter(
      (e) =>
        filters.every((test) => test(e)) &&
        [e.issue.title, e.issue.selector, e.issue.rule, e.issue.description, e.run.url]
          .join(' ')
          .toLowerCase()
          .includes(query),
    )
    if (sort.selectedIndex === 0)
      matches.sort((a, b) => levels.indexOf(a.issue.severity) - levels.indexOf(b.issue.severity))
    if (sort.selectedIndex === 2) matches.sort((a, b) => a.issue.title.localeCompare(b.issue.title))
    const groups = new Map()
    for (const match of matches) {
      const id = key(match.issue)
      if (!groups.has(id)) groups.set(id, [])
      groups.get(id).push(match)
    }
    find('.r-count').textContent =
      groups.size + ' unique · ' + matches.length + ' of ' + entries.length + ' occurrences'
    if (!matches.length) {
      add(
        list,
        'p',
        entries.length
          ? 'No matches. Try fewer filters.'
          : successful.length
            ? 'No findings in the content analyzed.'
            : 'No completed runs.',
      )
      add(
        detail,
        'h2',
        entries.length ? 'Change your search or filters' : 'Review the screens manually',
      )
      add(
        detail,
        'p',
        runs.some((r) => r.screenshot)
          ? 'Use Screens to compare the available captures.'
          : successful.length
            ? 'Review the tested page and check for missing content manually.'
            : 'Review the run warnings before retrying.',
      )
      return
    }
    let current
    const visible = grouping.selectedIndex ? [...groups.values()] : matches.map((e) => [e])
    function select(group) {
      describe(group[0])
      if (group.length > 1) {
        const picker = dropdown(
          detail,
          'Occurrence',
          group.map((e, n) => n + 1 + '. ' + label(e.run)),
          () => {
            describe(group[picker.selectedIndex])
            detail.prepend(picker)
          },
        )
        detail.prepend(picker)
      }
    }
    visible.forEach((group, i) => {
      const entry = group[0]
      const { run, issue } = entry
      const btn = add(list, 'button')
      btn.setAttribute('aria-pressed', String(i === 0))
      add(btn, 'span', issue.severity, 'r-level r-l' + levels.indexOf(issue.severity))
      add(btn, 'strong', issue.title)
      add(
        btn,
        'small',
        (group.length > 1 ? group.length + ' occurrences' : label(run)) + '  ·  ' + issue.category,
      )
      if (!i) current = btn
      btn.onclick = () => {
        current.setAttribute('aria-pressed', 'false')
        current = btn
        btn.setAttribute('aria-pressed', 'true')
        select(group)
        detail.querySelector('h2').focus({ preventScroll: true })
        if (window.innerWidth < 780) detail.scrollIntoView({ block: 'start' })
      }
    })
    select(visible[0])
  }
  render()
  const compare = find('.r-compare')
  const captures = runs.filter((r) => r.screenshot || r.focusOrder?.length || r.keyboardNotes?.length)
  if (!captures.length)
    add(
      compare,
      'p',
      report.screenshotsOmitted
        ? 'Screenshots were excluded from this export. Open the original report to inspect visual evidence.'
        : 'No captures available. Check the run status and rendering warnings.',
    )
  for (let i = 0; i < Math.min(2, captures.length); i++) {
    const pane = add(compare, 'div', '', 'r-panel')
    const picker = dropdown(
      pane,
      'Screen ' + (i + 1),
      captures.map((run, n) => n + 1 + '. ' + label(run)),
      draw,
    )
    picker.selectedIndex = i
    const meta = add(pane, 'p')
    const order = add(pane, 'details', '', 'r-focus')
    const holder = add(pane, 'div', '', 'r-preview')
    function draw() {
      const run = captures[picker.selectedIndex]
      meta.textContent = [
        address(run) + actual(run),
        conditions(run.settings),
        state(run),
        elapsed(run),
        usable(run) ? run.issues.length + ' occurrences' : run.error,
      ]
        .filter(Boolean)
        .join(' · ')
      if (run.fontSample) {
        const { sampled, multiple, web, mismatches } = run.fontSample
        add(
          meta,
          'span',
          'Font sample · ' +
            sampled +
            ' elements, ' +
            web +
            ' using web fonts, ' +
            multiple +
            ' using more than one face.' +
            (Number.isFinite(mismatches)
              ? ' Possible family fallback in ' + mismatches + ' samples.'
              : '') +
            ' Glyph coverage is unknown. Inspect the text visually.',
          'r-fonts',
        )
      }
      order.replaceChildren()
      order.hidden = !run.focusOrder?.length && !run.keyboardNotes?.length
      if (!order.hidden) {
        add(order, 'summary', 'Focus order · ' + (run.focusOrder?.length || 0) + ' steps')
        for (const note of run.keyboardNotes || []) add(order, 'p', note)
        if (run.screenshot && run.focusOrder?.some((step) => step.rect))
          add(
            order,
            'p',
            'Select a step to locate the control on the static screenshot. Focus styling is not captured.',
          )
        const path = add(order, 'ol')
        for (const step of run.focusOrder || []) {
          const row = add(path, 'li')
          const stepLabel = [step.direction, step.selector, step.obscured ? 'Possibly covered' : '']
            .filter(Boolean)
            .join(' · ')
          if (run.screenshot && step.rect) {
            const select = add(row, 'button', stepLabel)
            select.setAttribute('aria-pressed', 'false')
            select.onclick = () => {
              path
                .querySelectorAll('button')
                .forEach((b) => b.setAttribute('aria-pressed', String(b === select)))
              holder.replaceChildren()
              screenshot(holder, run, step)
            }
          } else row.textContent = stepLabel
        }
      }
      holder.replaceChildren()
      if (run.screenshot) screenshot(holder, run)
    }
    draw()
  }
  const tabs = root.querySelectorAll('.r-switch button')
  const diff = find('.r-diff')
  tabs[1].hidden = !captures.length
  tabs[2].hidden = !changes.length
  if (changes.length) {
    add(
      diff,
      'p',
      'The comparison matches each rule and selector. A missing warning can also mean content changed. Verify each change visually.',
    )
    for (const pair of changes) {
      const before = runs[pair.originalRun],
        after = runs[pair.adjustedRun]
      const box = add(diff, 'div', '', 'r-panel')
      add(box, 'h2', locale(after) + ' · ' + viewport(after))
      add(box, 'p', 'Adjusted with ' + (pair.adjustments || conditions(after.settings)))
      if (pair.limited)
        add(box, 'p', pair.differences.join(' ') + ' Differences may be incomplete.', 'r-caution')
      if (!pair.rows.length) add(box, 'p', 'No findings in the content analyzed.')
      for (const change of ['New', 'Existing', 'No longer flagged']) {
        const items = pair.rows.filter((row) => row.change === change)
        if (!items.length) continue
        const block = add(box, 'details')
        block.open = change === 'New'
        add(block, 'summary', change + ' · ' + items.length)
        for (const row of items) {
          const item = add(block, 'details', '', 'r-change')
          add(item, 'summary', row.title + ' · ' + row.selector)
          item.ontoggle = () => {
            if (!item.open) {
              item.querySelector('.r-compare')?.remove()
              return
            }
            if (item.children.length > 1) return
            const panes = add(item, 'div', '', 'r-compare')
            add(panes, 'p', row.explanation + ' ' + row.evidence + '.', 'r-insight')
            for (const [run, index] of [
              [before, row.before],
              [after, row.after],
            ]) {
              const pane = add(panes, 'div')
              add(
                pane,
                'strong',
                run.variant + (index === -1 ? '' : ' · ' + run.issues[index].confidence),
              )
              add(pane, 'p', index === -1 ? 'No matching finding.' : run.issues[index].description)
              const matched =
                index === -1
                  ? run.focusOrder?.find((step) => step.selector === row.selector && step.rect)
                  : undefined
              if (matched) add(pane, 'p', 'Outline shows the matching keyboard control for reference.')
              if (run.screenshot)
                screenshot(add(pane, 'div', '', 'r-preview'), run, run.issues[index] || matched)
              if (index !== -1) add(pane, 'p', run.issues[index].fix, 'r-fix')
            }
          }
        }
      }
    }
  }
  tabs.forEach(
    (btn, i) =>
      (btn.onclick = () => {
        tabs.forEach((other, n) => other.setAttribute('aria-pressed', String(i === n)))
        find('section').hidden = i !== 0
        compare.hidden = i !== 1
        diff.hidden = i !== 2
      }),
  )

  function download(data, type, extension) {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([data], { type }))
    link.download = 'prism-report.' + extension
    link.click()
    find('.r-status').textContent =
      extension.toUpperCase() + ' download requested. Check your browser downloads.'
    setTimeout(() => URL.revokeObjectURL(link.href), 10000)
  }
  const [json, csv, html] = root.querySelectorAll('.r-actions button')
  function exported() {
    // Only allow non-page fields in a private summary. Descriptions and remediation
    // can also quote selectors and text from the tested page, so discard them.
    if (privateControl.checked && !report.privateSummary) {
      const aliases = new Map()
      const alias = (selector) => {
        const id = selector || ''
        if (!aliases.has(id)) aliases.set(id, 'Element ' + (aliases.size + 1))
        return aliases.get(id)
      }
      const title = (rule) => 'Review · ' + rule
      const sanitized = runs.map((run) => {
        const {
          layout,
          accessibility,
          keyboard,
          focusLimit,
          fontLimit,
          scale,
          spacing,
          rtl,
          expansion,
        } = run.settings || {}
        return {
          source: run.source,
          scenario: run.scenario,
          url: 'Address withheld',
          lang: run.lang,
          width: run.width,
          height: run.height,
          variant: run.variant,
          elapsedMs: run.elapsedMs,
          omittedCount: run.omittedCount,
          passed: run.passed,
          failed: run.failed,
          review: run.review,
          status: state(run),
          error: run.error ? 'Run unavailable. See the original report.' : undefined,
          warnings:
            run.warnings?.length || run.contrastNotes?.length || run.keyboardNotes?.length
              ? ['Detailed warnings withheld. Review the original report.']
              : [],
          settings: {
            layout,
            accessibility,
            keyboard,
            focusLimit,
            fontLimit,
            scale,
            spacing,
            rtl,
            expansion,
          },
          issues: run.issues.map((i) => ({
            category: i.category,
            rule: i.rule,
            severity: i.severity,
            confidence: i.confidence,
            title: title(i.rule),
            selector: alias(i.selector),
            description: 'Page evidence withheld.',
            fix: 'See the original report for repair guidance.',
          })),
        }
      })
      return {
        version: report.version,
        planned: statistics.planned,
        cancelled: report.cancelled,
        privateSummary: true,
        screenshotsOmitted: true,
        statistics,
        runs: sanitized,
        changes: changes.map((pair) => ({
          ...pair,
          rows: pair.rows.map((row) => ({
            ...row,
            title: title(row.rule),
            selector: alias(row.selector),
          })),
        })),
      }
    }
    const omit = report.screenshotsOmitted || omitControl.checked
    const data = { ...report, runs, statistics, changes }
    if (omit) {
      data.runs = runs.map(({ screenshot, ...run }) => run)
      data.screenshotsOmitted = true
    }
    return data
  }
  json.onclick = () => download(JSON.stringify(exported(), null, 2), 'application/json', 'json')
  csv.onclick = () => {
    // Keep fields quoted and neutralize leading spreadsheet formula characters.
    const cell = (value) => {
      const s = String(value ?? '').replace(/[\x00-\x1f]/g, ' ')
      const guarded = /^[\s\u200B-\u200F]*[=+@＝＋－＠-]/u.test(s) ? "'" + s : s
      return '"' + guarded.replaceAll('"', '""') + '"'
    }
    const rows = [
      [
        'Run',
        'Status',
        'Page',
        'Language',
        'Viewport',
        'Variant',
        'Conditions',
        'Warnings',
        'Category',
        'Rule',
        'Selector',
        'Severity',
        'Confidence',
        'Issue',
        'Details',
        'Suggested fix',
        'Group ID',
        'Change',
        'Comparison note',
        'Run occurrences',
        'Run passed rules',
        'Run failed rules',
        'Run review rules',
        'Elapsed ms',
        'Omitted occurrences',
        'Batch unique issues',
        'Batch occurrences',
        'Runs analyzed',
        'Runs planned',
        'Cancelled',
        'Private summary',
        'Batch passed rules',
        'Batch failed rules',
        'Batch review rules',
        'Unsupported runs',
        'Partial runs',
        'Failed runs',
        'Skipped runs',
        'Limited runs',
        'Images omitted in HTML and JSON',
        'Prism version',
      ],
    ]
    const data = exported()
    const groupIds = new Map()
    data.runs.forEach((run, n) => {
      const pair = data.changes.find((c) => c.adjustedRun === n || c.originalRun === n)
      const totals = [
        usable(run) ? run.issues.length : 0,
        run.passed,
        run.failed,
        run.review,
        run.elapsedMs,
        run.omittedCount || 0,
        statistics.uniqueIssues,
        statistics.occurrences,
        statistics.analyzed,
        statistics.planned,
        Boolean(data.cancelled),
        Boolean(data.privateSummary),
        statistics.passedRules,
        statistics.failedRules,
        statistics.reviewRules,
        statistics.unsupported,
        statistics.partial,
        statistics.failed,
        statistics.skipped,
        statistics.limited,
        Boolean(data.screenshotsOmitted),
        data.version,
      ]
      const base = [
        n + 1,
        state(run),
        address(run),
        run.lang,
        viewport(run),
        run.variant,
        conditions(run.settings),
        [run.error, ...(run.warnings || []), ...(run.keyboardNotes || []), ...(run.contrastNotes || [])]
          .filter(Boolean)
          .join(' '),
      ]
      if (!usable(run) || !run.issues.length)
        rows.push([...base, ...Array(10).fill(''), pair?.differences.join(' '), ...totals])
      else
        for (const i of run.issues) {
          const identity = key(i)
          if (!groupIds.has(identity)) groupIds.set(identity, groupIds.size + 1)
          const matched = pair?.rows.find((row) => key(row) === key(i))
          rows.push([
            ...base,
            i.category,
            i.rule,
            i.selector,
            i.severity,
            i.confidence,
            i.title,
            i.description,
            i.fix,
            groupIds.get(identity),
            matched?.change,
            [matched?.explanation, matched?.evidence, ...(pair?.differences || [])]
              .filter(Boolean)
              .join(' '),
            ...totals,
          ])
        }
    })
    download(
      '\uFEFF' + rows.map((row) => row.map(cell).join(',')).join('\r\n'),
      'text/csv;charset=utf-8',
      'csv',
    )
  }
  html.onclick = () => {
    try {
      const sheet = Array.from(document.styleSheets).find(
        (s) => s.ownerNode.id === 'prism-report' || s.href?.endsWith('/report.css'),
      )
      const css = Array.from(sheet.cssRules, (r) => r.cssText).join('\n')
      const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))))
      const safe = JSON.stringify(exported()).replace(/</g, '\\u003c')
      download(
        `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
      <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'nonce-${nonce}'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
      <title>Prism • Test report</title><style>body{background:#f6f7fb;margin:24px 4%}</style>
      <style id="prism-report">${css}</style><main></main><script nonce="${nonce}">
      ${showReport.toString()}
      showReport(document.querySelector('main'),${safe})
      <\/script></html>`,
        'text/html',
        'html',
      )
    } catch {
      find('.r-status').textContent = 'Could not embed the report styles. Export JSON instead.'
    }
  }
}
