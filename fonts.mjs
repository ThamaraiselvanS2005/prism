// Chromium reports the faces it actually used. This is a bounded sample, not
// evidence that every character is drawn correctly. Avoid exporting local face names.
export async function sampleFonts(page, limit = 8) {
  if (![8, 16, 32].includes(limit)) throw Error('Choose a font sample limit of 8, 16 or 32.')
  let session
  try {
    const ids = await page.evaluate((budget) => {
      // Give distinct writing systems a turn before adding more font styles.
      const families = [
        /\p{Script=Tamil}/u,
        /\p{Script=Arabic}/u,
        /\p{Script=Devanagari}/u,
        /\p{Script=Malayalam}/u,
        /\p{Script=Telugu}/u,
        /\p{Script=Kannada}/u,
        /\p{Script=Han}/u,
        /[\p{Script=Hiragana}\p{Script=Katakana}]/u,
        /\p{Extended_Pictographic}/u,
        /\p{Script=Latin}/u,
      ]
      const represented = new Set(),
        spare = []
      const seen = new Set(),
        ids = []
      const els = document.querySelectorAll('*')
      for (let index = 0; index < els.length && ids.length < budget; index++) {
        const el = els[index]
        if (
          !el.matches(
            'button,h1,h2,h3,p,span,a,label,li,td,th,small,strong,div,h4,h5,h6,legend,summary,output,bdi,em,b',
          ) ||
          !el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) ||
          !el.getClientRects().length
        )
          continue
        const text = Array.from(el.childNodes)
          .filter((n) => n.nodeType === 3)
          .map((n) => n.data)
          .join('')
          .slice(0, 2048)
        if (!/[\p{L}\p{Extended_Pictographic}]/u.test(text)) continue
        const script =
          families
            .map((re, i) => (re.test(text) ? i : -1))
            .filter((n) => n >= 0)
            .join(',') || 'other'
        const style = getComputedStyle(el)
        const group = style.fontFamily + '|' + style.fontWeight + '|' + script
        if (seen.has(group)) continue
        seen.add(group)
        const family = style.fontFamily.split(',')[0].replace(/["']/g, '').trim().toLowerCase()
        const generic =
          /^(?:serif|sans-serif|monospace|cursive|fantasy|system-ui|emoji|math|fangsong|ui-.*|-apple-system)$/.test(
            family,
          )
        const candidate = { index, wanted: generic ? '' : family }
        if (!represented.has(script)) {
          represented.add(script)
          ids.push(candidate)
        } else if (spare.length < budget) spare.push(candidate)
      }
      return ids.concat(spare).slice(0, budget)
    }, limit)
    if (!ids.length) return null
    session = await page.context().newCDPSession(page)
    await session.send('DOM.enable')
    await session.send('CSS.enable')
    const { root } = await session.send('DOM.getDocument', { depth: 0 })
    const { nodeIds } = await session.send('DOM.querySelectorAll', {
      nodeId: root.nodeId,
      selector: '*',
    })
    let sampled = 0,
      mismatches = 0,
      multiple = 0,
      web = 0
    for (const { index, wanted } of ids) {
      const nodeId = nodeIds[index]
      if (!nodeId) continue
      const { fonts } = await session.send('CSS.getPlatformFontsForNode', { nodeId })
      const used = fonts.filter((f) => f.glyphCount > 0)
      if (!used.length) continue
      if (wanted && !used.some((f) => f.isCustomFont || f.familyName.toLowerCase() === wanted))
        mismatches++
      sampled++
      if (used.length > 1) multiple++
      if (used.some((f) => f.isCustomFont)) web++
    }
    return sampled ? { sampled, multiple, web, mismatches } : null
  } catch {
    return null
  } finally {
    await session?.detach().catch(() => {})
  }
}
