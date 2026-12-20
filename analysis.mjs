import axe from 'axe-core'
import { languageSignals } from './localization.mjs'

// Run once in a fresh page. Keep a stable, post-simulation DOM for screenshot capture.
function simulate({ expansion = 0, scale = 100, spacing, rtl }) {
  const elements = [...document.querySelectorAll('*')]
  if (elements.length > 10000) throw Error('This page exceeds the 10,000 element limit.')
  if (rtl) document.documentElement.dir = 'rtl'

  // Snapshot inherited sizes before writing so nested text isn't scaled repeatedly.
  const sizes = elements.map((el) => parseFloat(getComputedStyle(el).fontSize))
  const segmenter = expansion && new Intl.Segmenter(undefined, { granularity: 'grapheme' })
  function expanded(text) {
    if (text.length > 5000 || !/\p{L}/u.test(text) || /^(?:https?:\/\/|www\.)|^\S+@\S+$/i.test(text))
      return text
    const units = Array.from(segmenter.segment(text), (s) => s.segment)
    return text + units.slice(0, Math.ceil((units.length * expansion) / 100)).join('')
  }
  for (const [i, el] of elements.entries()) {
    if (!el.style || el.closest('script,style,noscript,template,textarea')) continue
    const set = (key, value) => el.style.setProperty(key, value, 'important')
    if (scale !== 100) set('font-size', (sizes[i] * scale) / 100 + 'px')
    if (spacing) {
      set('line-height', '1.5')
      set('letter-spacing', '0.12em')
      set('word-spacing', '0.16em')
      if (el.matches('p')) set('margin-block-end', '2em')
    }
    if (
      !segmenter ||
      !document.body.contains(el) ||
      el.closest(
        'option,select,code,pre,kbd,samp,[contenteditable],[translate="no"],.notranslate,[aria-hidden="true"]',
      )
    )
      continue
    if (el instanceof HTMLInputElement && el.placeholder && !el.value) {
      el.placeholder = expanded(el.placeholder)
    }
    for (const node of el.childNodes) {
      if (node.nodeType !== Node.TEXT_NODE || !/\p{L}/u.test(node.data)) continue
      const text = node.data.trim()
      node.data = node.data.replace(text, () => expanded(text))
    }
  }
  document.body.getBoundingClientRect()
  return Promise.race([
    document.fonts.ready.then(() => true),
    new Promise((r) => setTimeout(() => r(false), 2000)),
  ])
}

async function inspect({ layout, accessibility, hints, rtl }) {
  const issues = [],
    contrastNotes = []
  let passed = 0,
    failed = 0,
    review = 0,
    omitted = 0
  function box(el) {
    if (!el) return null
    const { left, top, width, height } = el.getBoundingClientRect()
    return width && height ? { x: left + scrollX, y: top + scrollY, width, height } : null
  }
  function selector(el) {
    const parts = []
    while (el) {
      if (el.id && el.id.length <= 256 && document.getElementById(el.id) === el) {
        parts.unshift('#' + CSS.escape(el.id))
        break
      }
      let index = 1
      for (let sibling = el.previousElementSibling; sibling; sibling = sibling.previousElementSibling)
        index++
      parts.unshift(CSS.escape(el.localName) + ':nth-child(' + index + ')')
      el = el.parentElement
    }
    return parts.join(' > ')
  }
  function add(issue) {
    if (issues.length < 200) issues.push(issue)
    else omitted++
  }
  if (layout) {
    const hit = new Set()
    function report(el, rule, title, description, fix, severity = 'High', confidence = 'Potential') {
      hit.add(rule)
      add({
        rule,
        category: 'Layout',
        title,
        description,
        severity,
        confidence,
        fix,
        selector: selector(el),
        rect: box(el),
      })
    }
    const root = document.scrollingElement || document.documentElement
    if (root.scrollWidth > root.clientWidth + 2) {
      report(
        root,
        'page-width',
        'Horizontal page overflow',
        'Page width is ' + root.scrollWidth + 'px in a ' + root.clientWidth + 'px viewport.',
        'Check fixed widths and long words. Try max-inline-size: 100% on wide media.',
        'High',
        'Confirmed',
      )
    }
    const labels = []
    const directOverflow = new Set()
    const visibleOverflow = new Map()
    const extraChecks = new Set()
    function advisory(el, rule, title, description, fix, category = 'Layout') {
      extraChecks.add(rule)
      add({
        category,
        rule,
        title,
        description,
        fix,
        severity: 'Needs review',
        confidence: 'Potential',
        selector: selector(el),
        rect: box(el),
      })
    }
    const canvas = document.createElement('canvas').getContext('2d')
    // Range boxes locate actual wrapped lines. Canvas estimates ink relative
    // to the baseline. Neither measurement alone proves that pixels were lost.
    const ink = document.createElement('canvas').getContext('2d')
    const segments = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    let remaining = 8192
    function checkInk(el, css) {
      const node = el.firstChild
      if (
        !ink ||
        !remaining ||
        document.fonts.status !== 'loaded' ||
        el.childNodes.length !== 1 ||
        node.nodeType !== 3 ||
        node.length > 512 ||
        !/[\p{M}\u0600-\u06ff\u0900-\u0d7f]/u.test(node.data) ||
        css.writingMode !== 'horizontal-tb' ||
        css.textTransform !== 'none' ||
        el.isContentEditable ||
        el.matches('option,textarea,select')
      )
        return false

      let top = -Infinity,
        bottom = Infinity,
        depth = 0
      for (let parent = el; parent && parent !== document.body; parent = parent.parentElement) {
        if (++depth > 32) return false
        const s = getComputedStyle(parent)
        if (
          s.transform !== 'none' ||
          s.rotate !== 'none' ||
          s.scale !== 'none' ||
          Number(s.zoom) !== 1 ||
          s.columnCount !== 'auto'
        )
          return false
        if (s.display === 'inline' || s.display === 'contents') continue
        if (s.overflowY === 'auto' || s.overflowY === 'scroll') break
        if (s.overflowY !== 'hidden' && s.overflowY !== 'clip') continue
        const rect = parent.getBoundingClientRect()
        const margin = s.overflowY === 'clip' ? parseFloat(s.overflowClipMargin) : 0
        if (!Number.isFinite(margin)) return false
        top = Math.max(top, rect.top + parseFloat(s.borderTopWidth) - margin)
        bottom = Math.min(bottom, rect.bottom - parseFloat(s.borderBottomWidth) + margin)
      }
      if (!Number.isFinite(top) || bottom <= top || remaining < node.length) return false
      remaining -= node.length
      const range = document.createRange()
      let first, last
      for (const { index, segment } of segments.segment(node.data)) {
        if (!segment.trim()) continue
        range.setStart(node, index)
        range.setEnd(node, index + segment.length)
        const rect = range.getBoundingClientRect()
        if (!rect.width || !rect.height) continue
        if (!last || Math.abs(last.top - rect.top) > 0.5) {
          if (last && rect.top < last.top) return false
          last = { top: rect.top, height: rect.height, start: index }
          first ??= last
        }
        last.end = index + segment.length
      }
      if (!first) return false
      ink.font = [css.fontStyle, css.fontWeight, css.fontSize, css.fontFamily].join(' ')
      ink.direction = css.direction
      function bounds(line) {
        const m = ink.measureText(node.data.slice(line.start, line.end))
        // Reject incompatible fallback metrics instead of guessing a baseline.
        if (Math.abs(m.fontBoundingBoxAscent + m.fontBoundingBoxDescent - line.height) > 2)
          return null
        const baseline = line.top + m.fontBoundingBoxAscent
        return [baseline - m.actualBoundingBoxAscent, baseline + m.actualBoundingBoxDescent]
      }
      const start = bounds(first),
        end = first === last ? start : bounds(last)
      if (!start || !end) return false
      const above = Math.max(0, top - start[0]),
        below = Math.max(0, end[1] - bottom)
      if (!(above > 1 || below > 1)) return false
      advisory(
        el,
        'glyph-clip',
        'Check for clipped letter marks',
        'Estimated ink beyond the clipping edge: top ' +
          above.toFixed(1) +
          ' px, bottom ' +
          below.toFixed(1) +
          ' px. Check the first and last lines in the screenshot.',
        'Check vowel marks and dots in the rendered font. Try line-height: 1.5, add vertical padding or relax clipping on the label or its parent.',
      )
      return true
    }
    function checkPlaceholder(el, css) {
      if (!canvas || !el.placeholder || el.value || !el.matches(':placeholder-shown')) return
      const style = getComputedStyle(el, '::placeholder')
      if (style.opacity === '0' || style.visibility === 'hidden') return
      canvas.font = style.font || style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily
      canvas.letterSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing
      canvas.wordSpacing = style.wordSpacing === 'normal' ? '0px' : style.wordSpacing
      const need = canvas.measureText(el.placeholder).width
      const available = el.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight)
      if (available > 0 && need > available + 3)
        advisory(
          el,
          'placeholder-fit',
          'Placeholder may be clipped',
          'Estimated placeholder width is ' +
            Math.ceil(need) +
            'px in a ' +
            Math.floor(available) +
            'px field.',
          'Keep instructions in a persistent label. Allow the field to grow or shorten the hint.',
        )
    }
    for (const el of document.body.querySelectorAll('*')) {
      if (!(el instanceof HTMLElement)) continue
      if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
      if (el.closest('[inert],[aria-hidden="true"]')) continue
      const control = el.matches('button,a,input,[role=button],[role=link],label,select,textarea')
      const css = getComputedStyle(el)
      if (css.clipPath === 'inset(50%)' || css.clip !== 'auto') continue
      const direct = [...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim())
      if (
        !direct &&
        !control &&
        !(
          el.childElementCount === 1 &&
          el.firstElementChild.matches('span,strong,em') &&
          el.textContent.trim()
        )
      )
        continue
      const b = box(el)
      if (!b || b.width <= 2 || b.height <= 2) continue
      if (
        control ||
        (direct &&
          !el.childElementCount &&
          !el.parentElement?.closest('button,a,label,[role=button],[role=link]'))
      ) {
        labels.push({ el, b, control })
      }
      if (el instanceof HTMLInputElement) {
        checkPlaceholder(el, css)
        // A value that scrolls inside an editable input is intentional.
        if (!['button', 'reset', 'submit'].includes(el.type)) continue
      }
      // Native popup options have no reliable DOM box. Flag only a label
      // that cannot fit even without the arrow and internal padding.
      if (el instanceof HTMLSelectElement) {
        const label = el.selectedOptions[0]?.label
        if (canvas && !el.multiple && el.size <= 1 && label && el.clientWidth > 2) {
          canvas.font = css.font || css.fontWeight + ' ' + css.fontSize + ' ' + css.fontFamily
          canvas.letterSpacing = css.letterSpacing === 'normal' ? '0px' : css.letterSpacing
          canvas.wordSpacing = css.wordSpacing === 'normal' ? '0px' : css.wordSpacing
          const width = Math.ceil(canvas.measureText(label).width)
          if (width > el.clientWidth + 3)
            advisory(
              el,
              'select-fit',
              'Selected option may be cut off',
              'The chosen label needs approximately ' +
                width +
                'px in a ' +
                el.clientWidth +
                'px dropdown. Native controls vary by platform.',
              'Check the closed dropdown with a long selection. Give it more width or show the complete selection nearby.',
            )
        }
        continue
      }
      if (el instanceof HTMLTextAreaElement) continue
      const inkWarning = direct && !el.childElementCount && checkInk(el, css)
      if (
        direct &&
        !el.childElementCount &&
        !inkWarning &&
        parseFloat(css.lineHeight) < parseFloat(css.fontSize) * 0.95 &&
        /[\u0600-\u06FF\u0900-\u0D7F]/u.test(el.textContent) &&
        parseFloat(css.fontSize) > 0
      ) {
        advisory(
          el,
          'tight-script-lines',
          'Check space for vowel marks',
          'Line height ' + css.lineHeight + ' is smaller than the ' + css.fontSize + ' text size.',
          'Inspect marks above and below the line with a fluent reader. Increase line height or allow the container to grow.',
        )
      }
      // Inline elements have no clientWidth but can still overlap.
      if (el.clientWidth <= 2 || el.clientHeight <= 2) continue
      const axes = []
      if (el.scrollWidth > el.clientWidth + 2 && !['scroll', 'auto'].includes(css.overflowX)) {
        axes.push(['width', el.scrollWidth, el.clientWidth, css.overflowX])
      }
      if (el.scrollHeight > el.clientHeight + 2 && !['scroll', 'auto'].includes(css.overflowY)) {
        axes.push(['height', el.scrollHeight, el.clientHeight, css.overflowY])
      }
      if (axes.length) {
        // An oversized thumbnail can overflow a perfectly readable link.
        // Check direct text geometry when the remaining children are artwork.
        if (
          direct &&
          el.childElementCount &&
          [...el.children].every((n) => n.matches('img,svg,picture,[aria-hidden="true"]'))
        ) {
          const range = document.createRange()
          const crosses = [...el.childNodes].some((n) => {
            if (n.nodeType !== 3 || !n.data.trim()) return false
            range.selectNodeContents(n)
            const r = range.getBoundingClientRect()
            return axes.some(([axis]) =>
              axis === 'width'
                ? r.left < b.x - scrollX - 2 || r.right > b.x - scrollX + b.width + 2
                : r.top < b.y - scrollY - 2 || r.bottom > b.y - scrollY + b.height + 2,
            )
          })
          if (!crosses) continue
        }
        const clipped = axes.some((a) => a[3] !== 'visible')
        if (clipped) directOverflow.add(el)
        else visibleOverflow.set(el, issues.length)
        const ellipsis = clipped && (css.textOverflow === 'ellipsis' || css.webkitLineClamp !== 'none')
        report(
          el,
          clipped ? 'text-clip' : 'text-overflow',
          ellipsis
            ? 'Review truncated text'
            : clipped
              ? 'Possible text clipping'
              : 'Text exceeds its container',
          axes
            .map(
              ([axis, need, have, mode]) =>
                'Content ' + axis + ' is ' + need + 'px with ' + have + 'px available (' + mode + ').',
            )
            .join(' '),
          ellipsis
            ? 'Check that the full label is available to keyboard and touch users.'
            : 'Allow the container to grow and wrap. Try block-size: auto and overflow-wrap: anywhere.',
          ellipsis ? 'Needs review' : 'High',
          ellipsis ? 'Manual' : 'Potential',
        )
      }
    }
    // Check actual text rectangles inside wrappers. A wide decorative image alone
    // must not turn a clipped card into a text finding. Ignore scroll viewports.
    const wrappers = new Set()
    const superseded = new Set()
    for (const { el, b, control } of labels) {
      let scrollable = false
      let depth = 0
      for (let p = el.parentElement; p && p !== document.body && depth++ < 18; p = p.parentElement) {
        const css = getComputedStyle(p)
        if (
          (['auto', 'scroll'].includes(css.overflowX) && !['hidden', 'clip'].includes(css.overflowY)) ||
          (['auto', 'scroll'].includes(css.overflowY) && !['hidden', 'clip'].includes(css.overflowX))
        ) {
          scrollable = true
          break
        }
        if (directOverflow.has(p) || wrappers.has(p)) break
        const x = ['clip', 'hidden'].includes(css.overflowX)
        const y = ['clip', 'hidden'].includes(css.overflowY)
        if (!x && !y) continue
        const bounds = p.getBoundingClientRect()
        if (bounds.width <= 2 || bounds.height <= 2) break
        const range = document.createRange()
        range.selectNodeContents(el)
        const text = control ? el.getBoundingClientRect() : range.getBoundingClientRect()
        if (!text.width || !text.height) break
        const dx = x ? Math.max(bounds.left - text.left, text.right - bounds.right) : 0
        const dy = y ? Math.max(bounds.top - text.top, text.bottom - bounds.bottom) : 0
        if (dx > 3 || dy > 3) {
          // An inner box with overflow:visible can spill into a clipped grid
          // ancestor. Report the actual mask, not two symptoms of one label.
          for (let owner = el; owner && owner !== p; owner = owner.parentElement) {
            if (visibleOverflow.has(owner)) superseded.add(visibleOverflow.get(owner))
          }
          wrappers.add(p)
          advisory(
            p,
            'nested-clip',
            'Nested content crosses a clipping boundary',
            selector(el) + ' extends about ' + Math.round(Math.max(dx, dy)) + 'px past this wrapper.',
            'Check the highlighted container. Let grid tracks shrink with minmax(0, 1fr), wrap labels, or relax fixed heights. Verify intentional masks manually.',
          )
          break
        }
      }
      if (
        control &&
        !scrollable &&
        el.tabIndex >= 0 &&
        b.x < -3 &&
        b.x + b.width > 3 &&
        b.y + b.height > 0 &&
        getComputedStyle(document.documentElement).direction === 'ltr'
      ) {
        advisory(
          el,
          'offscreen-control',
          'Control crosses the left viewport edge',
          'The control begins ' + Math.round(-b.x) + 'px before the page origin.',
          'Check negative margins, transforms and responsive positioning. Verify the full control is reachable.',
        )
      }
    }
    for (const index of [...superseded].sort((a, b) => b - a)) {
      if (issues[index]?.rule === 'text-overflow') issues.splice(index, 1)
    }
    if (!omitted && !issues.some((i) => i.rule === 'text-overflow')) hit.delete('text-overflow')
    // Compare nearby siblings and controls in different components. Exclude
    // ancestor/descendant pairs and associated label/control pairs.
    labels.sort((a, b) => a.b.y - b.b.y)
    for (let i = 0; i < labels.length; i++) {
      const { el, b } = labels[i]
      for (let j = i + 1; j < labels.length && j <= i + 50; j++) {
        const { el: other, b: c } = labels[j]
        if (c.y >= b.y + b.height) break
        if (
          (el.parentElement !== other.parentElement && !(labels[i].control && labels[j].control)) ||
          el.contains(other) ||
          other.contains(el) ||
          el.control === other ||
          other.control === el ||
          el.closest('dialog[open],[aria-modal="true"]') !==
            other.closest('dialog[open],[aria-modal="true"]') ||
          el.getClientRects().length !== 1 ||
          other.getClientRects().length !== 1
        )
          continue
        const width = Math.min(b.x + b.width, c.x + c.width) - Math.max(b.x, c.x)
        const height = Math.min(b.y + b.height, c.y + c.height) - c.y
        if (width > 3 && height > 3) {
          report(
            el,
            'overlap',
            'Possible overlapping labels',
            'Intersects ' +
              selector(other) +
              ' by ' +
              Math.round(width) +
              ' × ' +
              Math.round(height) +
              'px.',
            'Check the overlap visually. Remove fixed offsets or use a wrapping flex layout.',
            'Medium',
          )
          break
        }
      }
    }
    const languageRules = {
      'english-candidate': [
        'Possible untranslated action',
        'A common English interface label appears under a different language declaration.',
        'Compare this wording with the approved translation. Shared terms and intentionally English labels may be correct.',
      ],
      'direction-isolation': [
        'Check mixed-direction text',
        'The Unicode isolation controls in this label appear unbalanced. They may continue across elements.',
        'Inspect the reading order, punctuation and numbers. Wrap embedded phrases in bdi or match the opening and closing isolates.',
      ],
      'translation-key': [
        'Possible visible translation key',
        'The label resembles a lookup key rather than localized copy.',
        'Check the loaded language file, namespace and fallback for this key.',
      ],
      'placeholder-token': [
        'Possible unresolved placeholder',
        'The label contains an interpolation token.',
        'Check the values supplied to the template and confirm the visible result.',
      ],
      'replacement-character': [
        'Unicode replacement character',
        'The text includes U+FFFD, which can indicate a decoding error.',
        'Verify the response charset and original string. This check cannot identify every missing font glyph.',
      ],
    }
    const elements = document.querySelectorAll('*')
    for (const [index, rule] of hints) {
      const el = elements[index]
      if (el && box(el)) advisory(el, rule, ...languageRules[rule], 'Localization')
    }
    const doc = document.documentElement
    if (!accessibility && !doc.lang.trim())
      advisory(
        doc,
        'missing-language',
        'Missing page language',
        'The root element has no language declaration.',
        'Add a valid lang attribute to the html element.',
        'Localization',
      )
    if (!rtl && /^ar(?:-|$)/i.test(doc.lang) && getComputedStyle(doc).direction !== 'rtl') {
      advisory(
        doc,
        'arabic-direction',
        'Review Arabic reading direction',
        'The page declares Arabic but the root text direction is left to right.',
        'Verify logical reading order and use dir="rtl" for Arabic content when appropriate.',
        'Localization',
      )
    }
    review += extraChecks.size
    passed += 4 - hit.size
    if (hit.delete('page-width')) failed++
    review += hit.size
  }

  if (accessibility) {
    const result = await window.axe.run(document, {
      iframes: false,
      resultTypes: ['violations', 'incomplete'],
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
    })
    passed += result.passes.length
    failed += result.violations.length
    review += result.incomplete.length
    const contrastCovered = new Map()
    for (const group of ['violations', 'incomplete']) {
      const manual = group === 'incomplete'
      for (const rule of result[group]) {
        for (const node of rule.nodes) {
          let el
          try {
            el = document.querySelector(node.target.join(' '))
          } catch {
            /* shadow DOM */
          }
          const finding = {
            title: rule.help,
            category: 'Accessibility',
            rule: rule.id,
            link: rule.helpUrl,
            severity: manual
              ? 'Needs review'
              : { critical: 'Critical', serious: 'High', moderate: 'Medium', minor: 'Low' }[
                  node.impact
                ] || 'Medium',
            confidence: manual ? 'Manual' : 'Confirmed',
            description: rule.description,
            fix: node.failureSummary || rule.help,
            selector: node.target.join(' '),
            rect: box(el),
          }
          if (el && rule.id === 'color-contrast') contrastCovered.set(el, finding)
          add(finding)
        }
      }
    }
    // Heading sequence is a document-structure hint, never a conformance verdict.
    let lastLevel = 0,
      headingReview = false
    for (const el of document.querySelectorAll('h1,h2,h3,h4,h5,h6,[role=heading]')) {
      if (
        el.closest('[aria-hidden=true],[inert]') ||
        !el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) ||
        !box(el)
      )
        continue
      if (el.hasAttribute('role') && el.getAttribute('role') !== 'heading') continue
      const level = Number(el.getAttribute('aria-level') || el.localName.slice(1))
      if (!Number.isInteger(level) || level < 1) continue
      if (lastLevel && level > lastLevel + 1) {
        headingReview = true
        add({
          category: 'Accessibility',
          rule: 'heading-sequence',
          title: 'Review skipped heading level',
          severity: 'Needs review',
          confidence: 'Potential',
          selector: selector(el),
          rect: box(el),
          description:
            'A level ' +
            level +
            ' heading follows level ' +
            lastLevel +
            '. This may be intentional in separate sections.',
          fix: 'Review the document outline and screen reader heading list. Use CSS for visual size and levels for hierarchy.',
          link: 'https://www.w3.org/WAI/tutorials/page-structure/headings/',
        })
      }
      lastLevel = level
    }
    if (headingReview) review++
    // Composite two idealized pixels from the label up through its ancestors.
    // Unsupported paint effects remain explicit manual-review notes.
    // Store only a few locations in run warnings. An existing axe finding
    // receives the same evidence directly, without creating a second issue.
    const uncertain = []
    let complexCount = 0
    function manualCheck(el, style, reason, target) {
      const note =
        reason +
        ' at ' +
        parseFloat(style.fontSize).toFixed(1) +
        'px, weight ' +
        style.fontWeight +
        '. Check the lowest contrast across the text manually against ' +
        target +
        ':1. No single solid-color estimate applies.'
      const existing = contrastCovered.get(el)
      if (existing?.confidence === 'Manual') {
        existing.title = 'Check text contrast manually'
        existing.description = note
        existing.fix =
          'Sample the rendered text against the background behind multiple letters, including light and dark areas. ' +
          existing.fix
        return
      }
      complexCount++
      if (uncertain.length < 6) {
        const path = selector(el)
        uncertain.push((path.length > 100 ? '…' + path.slice(-99) : path) + ' — ' + note)
      }
    }
    const color = (value) => {
      const m = value.match(/^rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)$/)
      return m ? [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4] ?? 1)] : null
    }
    function over(front, back) {
      const alpha = front[3] + back[3] * (1 - front[3])
      if (!alpha) return [0, 0, 0, 0]
      return [0, 1, 2]
        .map((i) => (front[i] * front[3] + back[i] * back[3] * (1 - front[3])) / alpha)
        .concat(alpha)
    }
    function luminance(value) {
      const [r, g, b] = value.map((n) => {
        const c = n / 255
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    function pixels(el, style) {
      let ink = color(style.color),
        paper = [0, 0, 0, 0]
      if (!ink) return 'Non-sRGB foreground'
      if (style.textShadow !== 'none') return 'Text shadow'
      if (style.webkitTextFillColor !== style.color || parseFloat(style.webkitTextStrokeWidth) > 0)
        return 'Custom text fill or stroke'
      for (let ancestor = el; ancestor; ancestor = ancestor.parentElement) {
        const s = getComputedStyle(ancestor)
        if (
          s.filter !== 'none' ||
          s.backdropFilter !== 'none' ||
          s.mixBlendMode !== 'normal' ||
          s.maskImage !== 'none'
        )
          return 'Filter, blend mode or mask'
        if (paper[3] < 1) {
          if (s.backgroundClip.split(', ').includes('text')) return 'Background clipped to text'
          if (s.boxShadow.includes('inset')) return 'Inset shadow'
          if (s.backgroundImage !== 'none') {
            if (s.backgroundImage.includes('url(')) return 'Background image'
            return s.backgroundImage.includes('gradient(')
              ? 'Background gradient'
              : 'Complex background'
          }
          const background = color(s.backgroundColor)
          if (!background) return 'Non-sRGB background'
          ink = over(ink, background)
          paper = over(paper, background)
        }
        ink[3] *= Number(s.opacity)
        paper[3] *= Number(s.opacity)
      }
      if (paper[3] < 1 && getComputedStyle(document.documentElement).colorScheme.includes('dark'))
        return 'Unresolved dark canvas'
      const white = [255, 255, 255, 1]
      return [luminance(over(ink, white)), luminance(over(paper, white))]
    }
    let flagged = false
    for (const el of document.body.querySelectorAll(
      'p,span,li,a,label,button,small,h1,h2,h3,h4,h5,h6,td,th,strong,em,div,legend',
    )) {
      if (
        !Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.data.trim()) ||
        el.closest(':disabled,[aria-disabled="true"],[aria-hidden=true],[inert]') ||
        !el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) ||
        !box(el)
      )
        continue
      let covered = false
      for (let p = el; p; p = p.parentElement)
        if (contrastCovered.has(p)) {
          covered = true
          break
        }
      const style = getComputedStyle(el)
      const px = parseFloat(style.fontSize)
      const minimum = px >= 24 || (px >= 56 / 3 && Number(style.fontWeight) >= 700) ? 3 : 4.5
      const pair = pixels(el, style)
      if (typeof pair === 'string') {
        manualCheck(el, style, pair, minimum)
        continue
      }
      if (covered) continue
      const [fg, bg] = pair
      const ratio = (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05)
      if (ratio >= minimum) continue
      const rect = el.getBoundingClientRect()
      const top = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2)
      if (top && !el.contains(top) && !top.contains(el)) {
        manualCheck(el, style, 'An overlapping layer may affect the apparent color', minimum)
        continue
      }
      flagged = true
      add({
        title: 'Review text contrast',
        category: 'Accessibility',
        rule: 'solid-contrast',
        link: 'https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html',
        severity: 'Needs review',
        confidence: 'Potential',
        selector: selector(el),
        rect: box(el),
        description:
          'Estimated contrast ' +
          ratio.toFixed(2) +
          ':1 at ' +
          px.toFixed(1) +
          'px, weight ' +
          style.fontWeight +
          '. Target ' +
          minimum +
          ':1. Uses computed colors and opacity over a solid background.',
        fix: 'Check the actual foreground and background with a contrast picker. Adjust text color or opacity if needed.',
      })
    }
    if (flagged || complexCount) review++
    if (complexCount > uncertain.length)
      uncertain.push(
        complexCount - uncertain.length + ' more text elements need manual contrast checks.',
      )
    contrastNotes.push(...uncertain)
  }
  if (omitted)
    issues.push({
      title: omitted + ' additional findings omitted',
      rule: 'limit',
      severity: 'Needs review',
      category: accessibility ? 'Accessibility' : 'Layout',
      confidence: 'Manual',
      selector: 'html',
      rect: null,
      description: 'Only the first 200 findings are listed.',
      fix: 'Fix the first batch then run again.',
    })
  return { issues, passed, failed, review, contrastNotes }
}

export async function analyze(page, settings) {
  const hints = settings.layout ? await page.evaluate(languageSignals) : []
  await page.evaluate(simulate, settings)
  if (settings.accessibility) await page.evaluate(axe.source)
  const result = await page.evaluate(inspect, { ...settings, hints })
  if (settings.keyboard && settings.accessibility) {
    const { keyboard } = await import('./keyboard.mjs')
    const nav = await keyboard(page, settings.focusLimit)
    result.keyboardNotes = nav.keyboardNotes
    result.focusOrder = nav.focusOrder
    result.issues.push(...nav.issues)
    result.review += nav.review
  }
  return result
}
