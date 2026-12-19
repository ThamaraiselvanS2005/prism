// Observe keyboard focus without triggering an activation key. Coordinates are
// remeasured after restoration, so fixed and sticky controls match the screenshot.
export async function keyboard(page, limit = 16) {
  if (![8, 16, 32, 48].includes(limit)) throw Error('Choose 8, 16, 32 or 48 focus stops.')
  const focusOrder = []
  const issues = []
  const keyboardNotes = []
  const reported = new Set()
  function report(item, rule, title, description, fix, reference, severity = 'Needs review') {
    const key = rule + '|' + item.selector
    if (reported.has(key)) return
    reported.add(key)
    issues.push({
      rule,
      title,
      severity,
      confidence: 'Potential',
      category: 'Accessibility',
      selector: item.selector,
      rect: item.rect,
      description,
      fix,
      link: 'https://www.w3.org/WAI/WCAG22/Understanding/' + reference + '.html',
    })
  }

  const inventory = await page.evaluate(() => {
    const initial = document.activeElement
    const modal =
      document.querySelector(':modal') ||
      Array.from(document.querySelectorAll('[aria-modal="true"]')).find(
        (el) =>
          el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
          el.getClientRects().length,
      )
    const scroll = [...document.querySelectorAll('*')]
      .filter(
        (el) =>
          el.scrollLeft ||
          el.scrollTop ||
          el.scrollWidth > el.clientWidth ||
          el.scrollHeight > el.clientHeight,
      )
      .map((el) => [el, el.scrollLeft, el.scrollTop])
    const nodes = new Map()
    const selector = (el) => {
      const path = []
      while (el) {
        if (el.id && el.id.length < 180 && document.getElementById(el.id) === el) {
          path.unshift('#' + CSS.escape(el.id))
          break
        }
        path.unshift(
          CSS.escape(el.localName) +
            ':nth-child(' +
            (Array.prototype.indexOf.call(el.parentNode.children, el) + 1) +
            ')',
        )
        el = el.parentElement
      }
      return path.join(' > ')
    }
    const rectangle = (el) => {
      const r = el.getBoundingClientRect()
      return r.width && r.height
        ? { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height }
        : null
    }
    function remember(el) {
      const id = selector(el)
      nodes.set(id, el)
      return { selector: id, rect: rectangle(el) }
    }
    const signature = (s) =>
      [
        s.color,
        s.backgroundColor,
        s.borderColor,
        s.boxShadow,
        s.textDecoration,
        s.outlineStyle === 'none' ? '' : s.outline,
        s.outlineStyle === 'none' ? '' : s.outlineOffset,
      ].join('|')
    const before = new Map()
    const candidates = []
    let count = 0
    let arrowReview = false
    const composite =
      '[role=tablist],[role=toolbar],[role=listbox],[role=grid],[role=tree],[role=menu],[role=menubar],[role=radiogroup],[aria-activedescendant]'
    for (const el of document.querySelectorAll(
      'a[href],input,select,button,textarea,[tabindex],[contenteditable],summary,[role=button],[role=link],[role=switch],[role=checkbox],[role=spinbutton],[role=slider],[role=combobox],[role=radio]',
    )) {
      if (++count > 300) break
      if (
        el.matches(':disabled,[aria-disabled=true]') ||
        el.closest('[inert]') ||
        (modal && !modal.contains(el)) ||
        !el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) ||
        !el.getClientRects().length
      )
        continue
      before.set(el, signature(getComputedStyle(el)))
      // Roving tabindex, radio groups, and composite widgets need arrow-key review.
      if (el.closest(composite) || el.matches('input[type=radio]')) {
        arrowReview = true
        continue
      }
      if (el.tabIndex > 0) candidates.push({ ...remember(el), index: el.tabIndex })
      else if (
        el.tabIndex < 0 &&
        el.matches(
          'a[href],input:not([type=hidden]),select,textarea,button,[role=button],[role=link],[role=switch],[role=checkbox],[role=spinbutton],[role=slider],[role=combobox],[role=radio]',
        ) &&
        !el.closest('[aria-hidden=true]') &&
        !el.querySelector('input,button,a[href],[tabindex="0"]')
      ) {
        candidates.push({ ...remember(el), index: -1 })
      }
    }

    // A blurred page can retain its previous tab starting point. Keep this
    // anchor through the first Tab so positive tabindex still goes first.
    let start
    if (!modal && document.body) {
      start = document.createElement('span')
      start.tabIndex = 1
      start.style.cssText = 'position:fixed; width:0; height:0;'
      document.body.prepend(start)
      start.focus({ preventScroll: true })
    }
    // Headless browsers may wrap Shift+Tab directly to the last control.
    // Keep the event until sampling so page handlers can cancel native Tab.
    let tabEvent
    function observeTab(event) {
      if (event.key === 'Tab') tabEvent = event
    }
    window.addEventListener('keydown', observeTab, true)
    window.__prismFocus = {
      restore() {
        window.removeEventListener('keydown', observeTab, true)
        start?.remove()
        if (document.activeElement !== initial) {
          document.activeElement?.blur()
          if (initial && initial !== document.body && initial.isConnected)
            initial.focus({ preventScroll: true })
        }
        for (const [el, x, y] of scroll) el.scrollTo({ left: x, top: y, behavior: 'instant' })
        delete window.__prismFocus
        return {
          restored: document.activeElement === initial,
          boxes: Array.from(nodes, ([key, el]) => [key, rectangle(el)]),
        }
      },
      sample() {
        start?.remove()
        start = null
        const el = document.activeElement
        if (!el || el === document.body || el === document.documentElement) return null
        // A wrapped inline link can have empty space inside its bounding box.
        // Sample its visible line fragments instead of the union rectangle.
        const fragments = [...el.getClientRects()]
          .map((r) => ({
            left: Math.max(0, r.left),
            right: Math.min(innerWidth, r.right),
            top: Math.max(0, r.top),
            bottom: Math.min(innerHeight, r.bottom),
          }))
          .filter((r) => r.right > r.left && r.bottom > r.top)
          .slice(0, 4)
        const outside = fragments.length === 0
        const points = [
          [0.5, 0.5],
          [0.15, 0.15],
          [0.85, 0.85],
          [0.15, 0.85],
          [0.85, 0.15],
        ]
        let covering = '',
          exposed = 0,
          blocked = 0
        // Hit testing by itself confuses click interception with visual obstruction.
        // Include pointer-transparent overlays for this synchronous measurement.
        const sheet = new CSSStyleSheet()
        sheet.replaceSync('* {pointer-events:auto!important}')
        const sheets = [...document.adoptedStyleSheets]
        const paint = new Map()
        const opaque = (hit) => {
          if (paint.has(hit)) return paint.get(hit)
          const style = getComputedStyle(hit)
          const bg = style.backgroundColor
          // Fully transparent and translucent layers cannot by themselves
          // establish that an underlying focused control is hidden.
          let draws =
            bg.startsWith('rgb(') ||
            style.backgroundImage !== 'none' ||
            hit.matches('img,video,canvas,iframe')
          for (let node = hit; draws && node; node = node.parentElement) {
            if (Number(getComputedStyle(node).opacity) < 0.95) draws = false
          }
          paint.set(hit, draws)
          return draws
        }
        try {
          document.adoptedStyleSheets = [...sheets, sheet]
          for (const r of fragments)
            for (const [dx, dy] of points) {
              const stack = document.elementsFromPoint(
                r.left + dx * (r.right - r.left),
                r.top + dy * (r.bottom - r.top),
              )
              for (const hit of stack) {
                if (el.contains(hit)) {
                  exposed++
                  break
                }
                if (!hit.contains(el) && opaque(hit)) {
                  if (!covering) covering = selector(hit)
                  blocked++
                  break
                }
              }
            }
        } finally {
          document.adoptedStyleSheets = sheets
        }
        const visible = exposed > 0
        const s = getComputedStyle(el)
        const unchanged =
          el.matches(':focus-visible') &&
          before.get(el) === signature(s) &&
          (s.outlineStyle === 'none' || s.outlineWidth === '0px') &&
          s.boxShadow === 'none'
        const hidden = !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
        return {
          ...remember(el),
          outside,
          obscured: !visible || hidden,
          partial: visible && blocked > 0,
          unchanged,
          covering,
          nativeTab: !!tabEvent && !tabEvent.defaultPrevented,
          escaped: !!modal && !modal.contains(el),
          composite: !!el.closest(composite),
        }
      },
    }
    const stops = [...before.keys()].filter((el) => el.tabIndex >= 0).length
    return { stops, candidates, arrowReview, capped: count > 300, modal: !!modal }
  })

  try {
    if (inventory.arrowReview)
      keyboardNotes.push(
        'Composite controls or radio groups were present. A single Tab stop may be intentional. Verify arrow-key movement, selection and escape manually.',
      )
    if (inventory.modal)
      keyboardNotes.push(
        'An open modal was observed. Verify its close action and return focus manually.',
      )
    if (inventory.capped || inventory.candidates.length > 30)
      keyboardNotes.push(
        'Static focus checks cover the first 300 candidates and report at most 30 order warnings.',
      )
    for (const candidate of inventory.candidates.slice(0, 30)) {
      if (candidate.index > 0)
        report(
          candidate,
          'positive-tabindex',
          'Review custom focus order',
          'tabindex=' + candidate.index + ' can move this stop ahead of controls in document order.',
          'Prefer native focus order and check that the reading sequence matches the task.',
          'focus-order',
        )
      else
        report(
          candidate,
          'tab-excluded',
          'Check keyboard access to this control',
          'This visible action is outside the sequential Tab order. Another keyboard path may exist.',
          'Use a native interactive element or verify an equivalent keyboard route. Check intentional programmatic focus separately.',
          'keyboard',
        )
    }

    let cycleFound = false
    for (const direction of ['Tab', 'Shift+Tab']) {
      // Reversing in place after a capped trace would repeat only the first
      // controls. Anchor at the end using a transient, non-interactive span.
      if (direction === 'Shift+Tab' && focusOrder.length === limit && !inventory.modal) {
        await page.evaluate(() => {
          const anchor = document.createElement('span')
          anchor.tabIndex = 0
          document.body.append(anchor)
          try {
            anchor.focus({ preventScroll: true })
          } finally {
            anchor.remove()
          }
        })
        keyboardNotes.push(
          'Reverse traversal started from the end. Middle controls may be outside both samples.',
        )
      }
      const path = new Map()
      let nativePath = true
      for (let step = 0; step < limit; step++) {
        await page.keyboard.press(direction)
        await page.waitForTimeout(32)
        const item = await page.evaluate(() => window.__prismFocus.sample())
        if (!item) break
        const { selector, rect, obscured, outside, unchanged } = item
        nativePath = nativePath && item.nativeTab
        if (path.has(selector)) {
          if (
            nativePath && !inventory.capped && !inventory.modal &&
            path.get(selector) === 0 && path.size === inventory.stops
          ) {
            keyboardNotes.push(direction + ' wrapped after all sampled controls. Verify exit manually.')
            break
          }
          const length = step - path.get(selector)
          keyboardNotes.push(
            direction +
              ' repeated a sequence of ' +
              length +
              ' stop(s). Verify that users can leave the component.',
          )
          if (!cycleFound && !inventory.modal && !item.composite) {
            cycleFound = true
            report(
              item,
              'focus-cycle',
              'Check for a keyboard trap',
              direction +
                ' returned to this control after ' +
                length +
                ' stop(s) without leaving the page.',
              'Verify both directions and any documented exit key. A deliberate modal loop should provide an accessible way to close it.',
              'no-keyboard-trap',
            )
          }
          break
        }
        path.set(selector, step)
        focusOrder.push({ selector, rect, obscured, direction })
        const stop = direction + ' stop ' + (step + 1) + '. '
        if (item.escaped)
          report(
            item,
            'modal-focus-escape',
            'Focus moved outside the open modal',
            stop + 'The focused control is outside the visible modal container.',
            'Verify the dialog semantics and keep focus inside while the modal is active.',
            'focus-order',
          )
        if (obscured) {
          report(
            item,
            'focus-obscured',
            outside ? 'Focus moved outside the viewport' : 'Focused control may be covered',
            stop +
              (outside
                ? 'The focused element had no visible area in this viewport.'
                : 'The control was hidden or covered at the sampled points.' +
                  (item.covering ? ' Check ' + item.covering + '.' : '')) +
              ' The screenshot marks the control after focus is restored.',
            'Check sticky bars, overlays and scroll margins. Tab through the page at this screen size.',
            'focus-not-obscured-minimum',
            'High',
          )
        } else if (item.partial) {
          report(
            item,
            'focus-partial',
            'Part of the focused control may be covered',
            stop +
              'Some sampled points were behind ' +
              item.covering +
              ' while others remained visible. Verify the live focus indicator.',
            'Check overlap at this width. Allow scroll padding around fixed headers and footers.',
            'focus-not-obscured-enhanced',
          )
        }
        if (!obscured && unchanged) {
          report(
            item,
            'focus-indicator',
            'Check the keyboard focus indicator',
            stop +
              'No outline, shadow or change in sampled styles was detected. A parent or pseudo-element may provide focus styling.',
            'Verify focus manually. Try :focus-visible { outline: 3px solid currentColor; outline-offset: 3px; }',
            'focus-visible',
          )
        }
        if (step + 1 === limit)
          keyboardNotes.push(
            direction +
              ' stopped at the ' +
              limit +
              '-step limit. Additional controls may be untested.',
          )
      }
    }
  } finally {
    const { restored, boxes } = await page.evaluate(() => window.__prismFocus.restore())
    if (!restored)
      keyboardNotes.push('Initial focus could not be restored. Inspect the resulting page state.')
    const positions = new Map(boxes)
    for (const entry of [...issues, ...focusOrder]) entry.rect = positions.get(entry.selector) ?? null
  }
  if (!focusOrder.length)
    keyboardNotes.push(
      'No Tab stops were observed. Verify the intended interactive content is present.',
    )
  keyboardNotes.push(
    'Tab and Shift+Tab only. Check arrow keys, modal dismissal, restored focus and live focus styling manually.',
  )
  return { issues, review: new Set(issues.map((i) => i.rule)).size, focusOrder, keyboardNotes }
}
