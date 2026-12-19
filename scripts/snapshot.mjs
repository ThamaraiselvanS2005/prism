// Capture a rendered view from your own Playwright test after its ready condition.
// No navigation, new asset requests or script replay. Use synthetic data only.
// data-prism-private removes marked subtrees. Remaining visible text, CSS,
// identifiers, embedded media and unrecognized attributes need manual review.
export async function snapshot(page, { syntheticChoices = false, syntheticImages = false } = {}) {
  if (await page.evaluate(() => document.querySelectorAll('*').length > 10000))
    throw Error('Capture a smaller view. Prism supports up to 10,000 elements.')
  // Closed shadow DOM cannot be inspected by the clone below. Flag it on
  // Chromium without retaining a copy of component text or attributes.
  let shadowUnknown = true
  const session = await page
    .context()
    .newCDPSession(page)
    .catch(() => null)
  if (session) {
    try {
      const { documents, strings } = await session.send('DOMSnapshot.captureSnapshot', {
        computedStyles: [],
      })
      shadowUnknown = documents.some((doc) =>
        doc.nodes.shadowRootType?.value.some((i) => ['closed', 'open'].includes(strings[i])),
      )
    } catch {
      // A missing protocol capability limits fidelity but leaves DOM capture usable.
    } finally {
      await session.detach().catch(() => {})
    }
  }
  return page.evaluate(
    async ({ includeChoices, includeImages, shadowUnknown }) => {
      if (document.querySelectorAll('*').length > 10000)
        throw Error('Capture a smaller view. Prism supports up to 10,000 elements.')
      let incomplete = !(await Promise.race([
        document.fonts.ready.then(() => true),
        new Promise((resolve) => setTimeout(() => resolve(false), 2500)),
      ]))
      if (
        shadowUnknown ||
        scrollX ||
        scrollY ||
        document.querySelector(':modal,:popover-open') ||
        Array.from(document.querySelectorAll('*')).some((el) => el.scrollTop || el.scrollLeft)
      )
        incomplete = true
      // Clone into an inert document. Avoid running custom element constructors.
      const inert = document.implementation.createHTMLDocument('')
      const copy = inert.importNode(document.documentElement, true)
      // Only opt in with synthetic controls. Keep names and entered values out.
      const choiceSelector = 'input[type=radio],input[type=checkbox],option'
      if (includeChoices) {
        const originals = document.querySelectorAll(choiceSelector)
        copy.querySelectorAll(choiceSelector).forEach((node, index) => {
          const key = node.localName === 'option' ? 'selected' : 'checked'
          node.toggleAttribute(key, originals[index][key])
        })
      }
      // Freeze only already-loaded images from the developer's own origin.
      // Use synthetic data only. No extra requests. Pixels can still include private data.
      if (includeImages) {
        const originals = document.querySelectorAll('img')
        let pixels = 0,
          bytes = 0,
          count = 0
        copy.querySelectorAll('img').forEach((img, index) => {
          const original = originals[index]
          if (!original.complete || !original.currentSrc || img.closest('[data-prism-private]')) return
          const { naturalWidth: w, naturalHeight: h } = original
          if (!w || !h || count >= 12 || w > 2048 || h > 2048 || pixels + w * h > 1500000) return
          try {
            const path = new URL(original.currentSrc)
            if (!['http:', 'https:'].includes(path.protocol) || path.origin !== location.origin) return
            const canvas = inert.createElement('canvas')
            canvas.width = w
            canvas.height = h
            count++
            pixels += w * h
            canvas.getContext('2d').drawImage(original, 0, 0, w, h)
            const data = canvas.toDataURL('image/png')
            if (!data.startsWith('data:image/png;') || bytes + data.length > 524288) return
            bytes += data.length
            img.removeAttribute('srcset')
            img.removeAttribute('sizes')
            img.setAttribute('src', data)
            img
              .closest('picture')
              ?.querySelectorAll('source')
              .forEach((el) => el.remove())
          } catch {
            incomplete = true
          }
        })
      }
      const cssNodes = 'link[rel~="stylesheet"],style'
      const tags = copy.querySelectorAll(cssNodes)
      const originals = document.querySelectorAll(cssNodes)
      let remaining = 1048576
      function checkSize(text) {
        remaining -= text.length
        if (remaining < 0) throw Error('The snapshot exceeds 1 MiB. Capture a smaller example.')
        return text
      }
      // Read CSSOM so insertRule(), adopted styles and readable nested imports
      // survive. Never fetch inaccessible resources or ignore their absence.
      function inlineSheet(sheet, depth = 0) {
        if (!sheet || depth > 6) {
          incomplete = true
          return ''
        }
        if (sheet.disabled) return ''
        let rules
        try {
          rules = sheet.cssRules
        } catch {
          incomplete = true
          return ''
        }
        const chunks = []
        for (const rule of rules) {
          if (rule.type === CSSRule.IMPORT_RULE) {
            let nested = inlineSheet(rule.styleSheet, depth + 1)
            if (!nested) continue
            const media = rule.media.mediaText
            if (media) nested = '@media ' + media + '{' + nested + '}'
            if (rule.supportsText) nested = '@supports (' + rule.supportsText + '){' + nested + '}'
            if (rule.layerName != null) nested = '@layer ' + rule.layerName + '{' + nested + '}'
            chunks.push(nested)
          } else chunks.push(checkSize(rule.cssText))
        }
        return chunks.join('\n')
      }
      function scrubCSS(text) {
        return text
          .replace(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*))\s*\)/gi, (match, a, b, c) => {
            const ref = (a ?? b ?? c).trim()
            if (!ref || /^data:(image|font|application\/font)/i.test(ref) || ref.startsWith('#'))
              return match
            incomplete = true
            return 'url("about:blank#omitted")'
          })
          .replace(/<\/style/gi, '<\\/style')
      }
      function embed(sheet, media = '') {
        const style = inert.createElement('style')
        style.textContent = scrubCSS(inlineSheet(sheet))
        if (media) style.media = media
        return style
      }
      for (const [index, tag] of tags.entries()) {
        const src = originals[index]
        if (src.hasAttribute('disabled') || src.sheet?.disabled) tag.remove()
        else tag.replaceWith(embed(src.sheet, src.media))
      }
      const head = copy.querySelector('head')
      for (const sheet of document.adoptedStyleSheets || []) head?.append(embed(sheet))
      if (Array.from(document.querySelectorAll('*')).some((el) => el.shadowRoot)) incomplete = true
      for (const el of copy.querySelectorAll(
        'script,base,noscript,meta[http-equiv],meta:not([name="viewport"]),template,link,input[type=hidden],[data-prism-private],iframe,object,embed',
      )) {
        if (el.matches('iframe,object,embed')) incomplete = true
        el.remove()
      }
      if (copy.hasAttribute('data-prism-private') || !copy.querySelector('body'))
        throw Error('This whole page is marked private.')
      for (const el of [copy, ...copy.querySelectorAll('*')]) {
        for (const attr of [...el.attributes]) {
          if (
            (includeChoices && ['checked', 'selected'].includes(attr.name)) ||
            (attr.name === 'value' &&
              el.matches('input[type=button], input[type=submit], input[type=reset]'))
          )
            continue
          if (
            /^on|^nonce$|^srcdoc$|^autofocus$|^value$|^formaction$|^action$|^ping$|^checked$|^selected$|^integrity$|^data-.*(?:token|secret|auth|session|password|email|url|user)/i.test(
              attr.name,
            )
          ) {
            el.removeAttribute(attr.name)
            continue
          }
          if (attr.name === 'style') el.setAttribute('style', scrubCSS(attr.value))
          if (
            /^(?:href|xlink:href|src|poster|background|srcset|imagesrcset|cite|longdesc|manifest)$/i.test(
              attr.name,
            )
          ) {
            if (el.matches('a,area')) {
              el.setAttribute(attr.name, '#')
              continue
            }
            if (
              (attr.value.startsWith('#') || /^data:image\//i.test(attr.value)) &&
              !/srcset/i.test(attr.name)
            )
              continue
            if (/srcset/i.test(attr.name)) el.removeAttribute(attr.name)
            else el.setAttribute(attr.name, 'about:blank#omitted')
            incomplete = true
          }
        }
        if (el.matches('textarea,[contenteditable]:not([contenteditable=false])')) el.textContent = ''
      }
      if (!head) throw Error('Capture a complete HTML document with a head element.')
      const csp = inert.createElement('meta')
      csp.httpEquiv = 'Content-Security-Policy'
      csp.content =
        "default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'"
      const charset = inert.createElement('meta')
      charset.setAttribute('charset', 'utf-8')
      if (incomplete) {
        const warning = inert.createElement('meta')
        warning.name = 'prism-capture-incomplete'
        warning.content = 'resources'
        head.prepend(warning)
      }
      // CSS can reflow at replay size, but framework-selected content stays fixed.
      const viewport = inert.createElement('meta')
      viewport.name = 'prism-view-width'
      viewport.content = String(window.innerWidth)
      head.prepend(charset, csp, viewport)
      const text = '<!doctype html>\n' + copy.outerHTML
      if (new Blob([text]).size > 1048576)
        throw Error('The snapshot exceeds 1 MiB. Capture a smaller example.')
      return text
    },
    {
      includeChoices: syntheticChoices === true,
      includeImages: syntheticImages === true,
      shadowUnknown,
    },
  )
}
