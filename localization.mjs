// Runs in the inspected page before expansion. Never return page or field values.
export function languageSignals() {
  const elements = document.querySelectorAll('*')
  if (elements.length > 10000) throw Error('This page exceeds the 10,000 element limit.')
  const hints = []
  const indexes = new Map(Array.from(elements, (el, i) => [el, i]))
  // Bounded, whole-label patterns. A word inside a longer phrase is not evidence.
  const labels = [
    /^(?:submit|cancel|continue|delete|edit|next|previous|back|search|send|confirm|close|retry|dismiss|skip|accept|decline|remove|apply|update|open|finish)$/,
    /^(?:save|submit|confirm)(?: (?:changes|and (?:continue|close|exit|proceed)|your (?:order|changes)|as draft))?$/,
    /^(?:sign (?:in|out|up)|log ?(?:in|out))(?: with (?:your )?(?:e-?mail|phone|password))?$/,
    /^(?:reset|forgot|change|enter|confirm) (?:your )?password$|^create (?:an |your )?account$/,
    /^(?:add to (?:cart|basket|wishlist)|check ?out|buy now|book now|view cart|place order|pay now|remove from cart|shopping cart|start free trial)$/,
    /^(?:continue|proceed|go|back|return) to (?:the |your )?(?:payment|checkout|cart|dashboard|homepage|home|shipping|profile|settings|next step|previous step)$/,
    /^(?:download|upload|export|print|share) (?:the |your )?(?:report|invoice|file|document|receipt|results)$|^download now$/,
    /^(?:hello(?: world)?|welcome(?: back)?|home|contact us|about us|help center|my account|account settings|privacy policy|terms of service|order history|view details|learn more|read more|show more|show less|send message|open menu|close menu|settings|loading)$/,
    /^(?:choose file|password|first name|last name|full name|e-?mail address|phone number|remember me|search products|search here|enter (?:your )?(?:name|e-?mail(?: address)?|phone number|address|message|full name))$/,
  ]
  // Supplement conventional short labels with a bounded action grammar.
  // Require an imperative plus independent evidence from an English determiner,
  // complement, or object. Bare nouns and arbitrary fragments never suffice.
  const verbs = new Set(
    'accept add apply archive attach authorize back book browse buy cancel change check choose clear close complete confirm connect continue copy create customize decline delete disable dismiss download edit enable enter export fill filter find finish follow get go import invite join learn leave load log manage mark move open order pay place preview print proceed publish purchase read remove renew replace request reset retry return review save search select send set share show sign skip start submit switch try update upload use verify view visit'.split(
      ' ',
    ),
  )
  const objects = new Set(
    'account accounts address addresses alert alerts application booking bookings card cart changes checkout code contact dashboard data delivery details document documents draft email file files form home invoice invoices items member members menu message messages notification notifications order orders page password payment payments preferences product products profile project projects purchase receipt report reports request results security settings shipping statement status step subscription subscriptions team tickets users'.split(
      ' ',
    ),
  )
  const determiners = new Set(
    'a an another all every my our the their these this those your'.split(' '),
  )
  const modifiers = new Set(
    'account billing contact current delivery email first last monthly new next order payment personal previous secure selected shipping team'.split(
      ' ',
    ),
  )
  function actionPhrase(candidate) {
    if (!/^[a-z]+(?: [a-z]+){1,10}$/.test(candidate)) return false
    const words = candidate.split(' ')
    // An unfamiliar imperative can still have a clear syntactic signal.
    // Restrict this path to possessive phrases with at least two trailing
    // words, never a single brand/name or a non-English sentence fragment.
    // Repeated actions (re-send, re-print) and compound English objects.
    const repeated = words[0].startsWith('re') && verbs.has(words[0].slice(2))
    if (!verbs.has(words[0]) && !repeated)
      return (
        words.length >= 4 &&
        words.length <= 6 &&
        words[0].length >= 3 &&
        ['your', 'my', 'our'].includes(words[1]) &&
        words.slice(2).every((word) => word.length > 1)
      )
    let i = 1
    if (words[i] === 'and' && verbs.has(words[i + 1])) i += 2
    if (['to', 'for', 'with', 'from', 'in', 'as', 'on'].includes(words[i])) i++
    const determined = determiners.has(words[i])
    if (determined) i++
    const count = words.length - i
    if (count < 1 || count > 5) return false
    const noun = objects.has(words.at(-1))
    if (
      count === 2 &&
      /^(?:[a-z]{3,}ing|[a-z]{3,}ation|[a-z]{3,}ment)$/.test(words[i]) &&
      (noun ||
        /^(pass|ticket|summary|certificate|history|label|instructions|guide|notice)$/.test(
          words.at(-1),
        ))
    )
      return true
    // English possessives and demonstratives support previously unseen nouns.
    // Keep weak constructions such as “Save the Children” review-free.
    if (determined && (noun || !['the', 'a', 'an'].includes(words[i - 1]) || count >= 2)) return true
    return noun && (i > 1 || count > 1) && words.slice(i, -1).every((word) => modifiers.has(word))
  }
  const rawKey =
    /^(?:(?:common|app|actions?|auth|errors?|messages?|checkout|cart|booking|account|header|footer|nav|menu|form|buttons?|labels?|i18n|translation|home|profile|settings|validation|product)[.:][a-z][\w-]*(?:\.[a-z][\w-]*)*|[a-z][\w-]*(?:\.[a-z][\w-]*){2,})$/i
  const action =
    'button,a,label,option,summary,[role="button"],[role="link"],[role="menuitem"],[role="tab"],[role="option"]'
  const protectedRegion =
    'code,pre,kbd,samp,style,script,noscript,template,svg,math,[translate="no" i],[aria-hidden="true" i],[hidden],[inert],.notranslate,[contenteditable],.material-icons,.material-symbols-outlined,[role="img"],:is(span,i):is([data-icon],.icon,.fa,.fas,.material-symbols-rounded)'
  const visibility = new Map()
  function usable(el) {
    if (visibility.has(el)) return visibility.get(el)
    let visible =
      !el.closest(protectedRegion) &&
      el.checkVisibility({
        opacityProperty: true,
        visibilityProperty: true,
        contentVisibilityAuto: true,
      })
    // Common visually hidden utility styles can still create a layout rectangle.
    if (visible) {
      for (let p = el; p && p !== document.body; p = p.parentElement) {
        const style = getComputedStyle(p)
        if (
          style.clipPath === 'inset(50%)' ||
          (style.clip !== 'auto' && p.offsetWidth <= 1) ||
          (p.offsetWidth <= 1 && p.offsetHeight <= 1 && style.overflow === 'hidden')
        ) {
          visible = false
          break
        }
      }
    }
    visibility.set(el, visible)
    return visible
  }
  const language = (el) =>
    (el.closest('[lang]')?.getAttribute('lang') || '').trim().toLowerCase().split('-')[0]
  // Collect text in reading order once per control. Preserve space boundaries,
  // but also allow adjacent fragments like <span>Save</span><span>changes</span>.
  const groups = new Map()
  function append(owner, source, text, channel = 'visible') {
    if (!text || !usable(source)) return
    const lang = language(source)
    if (!groups.has(owner)) groups.set(owner, new Map())
    const byLanguage = groups.get(owner)
    const key = channel + '-' + lang
    if (!byLanguage.has(key)) byLanguage.set(key, { lang, parts: [], length: 0 })
    const group = byLanguage.get(key)
    if (group.length > 2000) return
    group.length += text.length
    group.parts.push(text)
  }
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) {
    const node = walker.currentNode
    const el = node.parentElement
    if (!(el instanceof HTMLElement) || el.closest('textarea,select,input') || !node.data.trim())
      continue
    const owner = el.closest(action) || el.closest('p,li,h1,h2,h3,h4,h5,h6,td,th,legend,dt,dd') || el
    append(owner, el, node.data)
  }
  for (const select of document.body.querySelectorAll('select:not([multiple])')) {
    const option = select.selectedOptions[0]
    if (option && !option.closest(protectedRegion) && language(option) === language(select))
      append(select, select, option.label)
  }
  for (const el of document.body.querySelectorAll(
    'input,textarea,button,a,[role="button"],[role="link"],[role="menuitem"],[role="tab"]',
  )) {
    // Never read an editable field value. Only button captions and displayed hints.
    if (el.matches('input[type=button],input[type=reset],input[type=submit]')) append(el, el, el.value)
    else if (el.matches(':placeholder-shown')) append(el, el, el.placeholder)
    // Keep the accessible name separate from visible text. An SVG title
    // or decorative icon must not suppress an explicit control name.
    if (el.hasAttribute('aria-label') && !el.hasAttribute('aria-labelledby'))
      append(el, el, el.getAttribute('aria-label'), 'accessible')
  }
  const normalize = (text) => text.normalize('NFKC').replace(/\s+/g, ' ').trim()
  const isAction = (text, control) => {
    const candidate = normalize(text)
      .toLowerCase()
      .replace(/[.!?…:]+$/u, '')
      .trim()
    return labels.some((pattern) => pattern.test(candidate)) || (control && actionPhrase(candidate))
  }
  for (const [el, group] of groups) {
    const found = new Set()
    const control = el.matches(action + ',input,textarea,select')
    for (const { lang, parts, length } of group.values()) {
      if (length > 2000) continue
      const text = normalize(parts.join(''))
      if (/[\u2066-\u2069]/.test(text)) {
        let depth = 0
        for (const unit of text) {
          if (/[\u2066-\u2068]/.test(unit)) depth++
          if (unit === '\u2069' && --depth < 0) break
        }
        if (depth !== 0) found.add('direction-isolation')
      }
      if (text.includes('\uFFFD')) found.add('replacement-character')
      if (
        text.length > 180 ||
        /@|:\/\/|^www\.|\.(?:com|org|edu|net|io|in|app|dev|html|js|json|pdf|png|svg|jpg|uk|de|fr|jp|au|ca|ai|co|es|us|cn|info|tech|gov)$/i.test(
          text,
        )
      )
        continue
      if (rawKey.test(text)) found.add('translation-key')
      else if (/\{\{\s*[\w.-]+\s*\}\}|\$\{[\w.-]+\}/.test(text)) found.add('placeholder-token')
      else if (lang && lang !== 'en' && (isAction(text, control) || isAction(parts.join(' '), control)))
        found.add('english-candidate')
    }
    for (const rule of found) hints.push([indexes.get(el), rule])
  }
  return hints
}
