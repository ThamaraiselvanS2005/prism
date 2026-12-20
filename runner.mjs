import { sampleFonts } from './fonts.mjs'
import { chromium } from 'playwright'
import { demo } from './demo.mjs'
import { analyze } from './analysis.mjs'
import { target, reader } from './network.mjs'
import { browserPath } from './browser.mjs'

const langs = ['en', 'ta', 'de', 'ar', 'hi', 'ml', 'te', 'kn', 'fr', 'es', 'ja', 'zh']
const snapshots = new WeakMap()
const lab = (source) => source === 'lab' || source === 'lab-fixed'
const restricted = (source) => source === 'web' || source === 'snapshot'

function check(ok) {
  if (!ok) throw Error('Check your selections. Choose 1–12 runs and at least one test category.')
}

export function plan({
  baseline = false,
  source,
  authorized,
  languages,
  devices,
  settings: s,
  url,
  urlMap,
  scenario,
  html,
}) {
  check(['demo', 'fixed', 'web', 'snapshot', 'lab', 'lab-fixed'].includes(source))
  check(typeof baseline === 'boolean' && Array.isArray(languages) && Array.isArray(devices))
  check(
    languages.length * devices.length >= 1 &&
      languages.length * devices.length * (baseline ? 2 : 1) <= 12,
  )
  check(
    s &&
      [s.spacing, s.rtl, s.layout, s.accessibility].every((v) => typeof v === 'boolean') &&
      (s.layout || s.accessibility),
  )
  check(s.keyboard === undefined || typeof s.keyboard === 'boolean')
  check(
    [100, 150, 200].includes(s.scale) &&
      Number.isInteger(s.expansion) &&
      s.expansion >= 0 &&
      s.expansion <= 100,
  )
  const {
    scale,
    expansion,
    layout,
    accessibility,
    spacing,
    rtl,
    keyboard,
    focusLimit = 16,
    fontLimit = 8,
  } = s
  check([8, 16, 32, 48].includes(focusLimit))
  if (![8, 16, 32].includes(fontLimit)) throw Error('Choose 8, 16 or 32 font samples.')
  s = { scale, expansion, layout, accessibility, spacing, rtl, keyboard, focusLimit, fontLimit }
  if (restricted(source) && authorized !== true)
    throw Error('Confirm that you have permission to test this page.')
  const routes = new Map()
  if (urlMap !== undefined) {
    if (
      source !== 'web' ||
      !urlMap ||
      typeof urlMap !== 'object' ||
      Array.isArray(urlMap) ||
      ![null, Object.prototype].includes(Object.getPrototypeOf(urlMap))
    )
      throw Error('Provide a language URL map only for website tests.')
    for (const [code, address] of Object.entries(urlMap)) {
      if (
        !langs.includes(code) ||
        !languages.includes(code) ||
        typeof address !== 'string' ||
        address.includes('{lang}') ||
        address.trim() !== address
      )
        throw Error('Use a full public HTTPS URL for each selected language override.')
      routes.set(code, target(address).href)
    }
  }
  if (source === 'web' && url !== undefined && typeof url !== 'string')
    throw Error('Use an HTTPS URL or a language URL map.')
  if (
    source === 'snapshot' &&
    (typeof html !== 'string' || !html.trim() || Buffer.byteLength(html) > 1048576)
  )
    throw Error('Select a non-empty HTML snapshot up to 1 MiB.')
  if (lab(source)) check(['store', 'dashboard', 'account', 'portfolio'].includes(scenario))
  return languages.flatMap((lang) => {
    check(langs.slice(0, lab(source) ? 5 : 12).includes(lang))
    let address = 'https://prism.invalid/' + source + '/' + (lab(source) ? scenario + '/' : '') + lang
    if (source === 'web') {
      const fromTemplate = url ? target(url.replaceAll('{lang}', lang)).href : null
      address = routes.get(lang) || fromTemplate
      if (!address) throw Error('Add a website URL or a specific address for ' + lang + '.')
    }
    return devices.flatMap(([width, height]) => {
      check(
        Number.isInteger(width) &&
          width >= 320 &&
          width <= 1920 &&
          Number.isInteger(height) &&
          height >= 480 &&
          height <= 1200,
      )
      const job = { url: address, lang, width, height, settings: s, source }
      if (lab(source)) job.scenario = scenario
      let jobs = [job]
      if (baseline) {
        check(s.scale !== 100 || s.expansion || s.rtl || s.spacing)
        jobs = [
          {
            ...job,
            variant: 'Original',
            settings: { ...s, scale: 100, expansion: 0, spacing: false, rtl: false },
          },
          { ...job, variant: 'Adjusted' },
        ]
      }
      // Do not serialize snapshot markup in JSON, errors or progress.
      if (source === 'snapshot') for (const item of jobs) snapshots.set(item, html)
      return jobs
    })
  })
}

const commonPolicy =
  "default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; form-action 'none'; base-uri 'none'; frame-src 'none'; object-src 'none'"
function policy(source) {
  if (lab(source)) return commonPolicy + "; script-src 'unsafe-inline'"
  if (source === 'web')
    return commonPolicy
      .replace('style-src', "style-src 'self'")
      .replace('img-src', "img-src 'self'")
      .replace('font-src', "font-src 'self'")
  return commonPolicy
}
export function publicJob(job, finalUrl) {
  const info = { ...job, url: job.url.split('?')[0] }
  if (finalUrl !== undefined) info.finalUrl = finalUrl.split('?')[0]
  // A query can select a different view. Never keep its value or a fingerprint.
  if (job.source === 'web')
    info.queryOmitted = job.url !== info.url || finalUrl !== info.finalUrl
  return info
}
function failure(job, error, status = 'Failed') {
  return { ...publicJob(job), status, warnings: [], issues: [], passed: 0, failed: 0, review: 0, error }
}

async function loadDocument(job, signal) {
  if (job.source === 'web') {
    const read = await reader(new URL(job.url), job.lang, signal)
    const doc = await read(job.url)
    return { doc, read }
  }
  let body
  if (job.source === 'snapshot') body = snapshots.get(job)
  else if (lab(job.source)) {
    const { fixture } = await import('./fixtures.mjs')
    body = fixture(job.lang, job.scenario, job.source === 'lab')
  } else body = demo(job.lang, job.source === 'demo')
  if (!body) throw Error('No page content. Select the source again.')
  return { doc: { body, url: job.url, contentType: 'text/html; charset=utf-8' } }
}

// Runs before simulations so a large stress setting cannot hide an incomplete page.
async function readiness(isSnapshot) {
  const visible = (el) =>
    el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
    el.getClientRects().length
  let cleared = false
  if (isSnapshot) {
    // Direct HTML imports may bypass the snapshot helper. Clear common form
    // values and honor explicit privacy markers before measuring or capturing.
    if (
      document.documentElement.hasAttribute('data-prism-private') ||
      document.body?.hasAttribute('data-prism-private')
    )
      throw Error('Page marked private. Remove private content before testing.')
    for (const el of document.querySelectorAll('[data-prism-private]')) {
      el.remove()
      cleared = true
    }
    for (const el of document.querySelectorAll(
      'input,textarea,[contenteditable]:not([contenteditable=false])',
    )) {
      if (el instanceof HTMLInputElement) {
        if (
          ['button', 'submit', 'reset', 'image', 'checkbox', 'radio', 'color', 'range'].includes(
            el.type,
          )
        )
          continue
        if (!el.value && !el.hasAttribute('value')) continue
        el.value = ''
        el.removeAttribute('value')
      } else {
        if (!el.textContent) continue
        el.textContent = ''
        if (el instanceof HTMLTextAreaElement) el.value = ''
      }
      cleared = true
    }
  }
  for (const img of document.images) if (img.loading === 'lazy') img.loading = 'eager'
  for (const animation of document.getAnimations()) {
    try {
      animation.finish()
    } catch {
      animation.pause()
    }
  }
  // Trigger layout before requesting the active font set. A large responsive
  // image must not hold up other captures indefinitely.
  document.body?.getBoundingClientRect()
  const undecodable = new Set()
  const ready = await Promise.race([
    Promise.all([
      document.fonts.ready,
      ...Array.from(document.images, (img) => img.decode().catch(() => undecodable.add(img))),
    ]).then(() => true),
    new Promise((resolve) => setTimeout(() => resolve(false), 2600)),
  ])
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
  const content = document.body?.innerText?.trim() || ''
  const title = document.title.trim()
  // innerText can include fully transparent text. A loading heading alongside useful
  // copy should still be inspected, so require a short, isolated shell message.
  function hasPaintableText() {
    if (!document.body) return false
    const nodes = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let n = nodes.nextNode(); n; n = nodes.nextNode()) {
      if (
        !n.data.trim() ||
        !n.parentElement ||
        n.parentElement.closest('script,style,noscript,template')
      )
        continue
      const css = getComputedStyle(n.parentElement)
      if (parseFloat(css.fontSize) <= 0) continue
      if (!visible(n.parentElement) && !(css.display === 'contents' && css.visibility === 'visible'))
        continue
      if (
        css.webkitTextFillColor === 'rgba(0, 0, 0, 0)' &&
        css.backgroundClip !== 'text' &&
        css.textShadow === 'none' &&
        !parseFloat(css.webkitTextStrokeWidth)
      )
        continue
      const range = document.createRange()
      range.selectNodeContents(n)
      const box = range.getBoundingClientRect()
      if (box.width > 0 && box.height > 0 && box.right > 0 && box.bottom > 0) return true
    }
    return false
  }
  const loader =
    /^(?:loading|please wait|just a moment|initializing|wird geladen|laden|chargement|cargando|ஏற்றுகிறது|ஏற்றப்படுகிறது|جار[يٍ]? التحميل|लोड हो रहा है|読み込み中|加载中|ലോഡ് ചെയ്യുന്നു|లోడ్ అవుతోంది|ಲೋಡ್ ಆಗುತ್ತಿದೆ|कृपया प्रतीक्षा करें|bitte warten|veuillez patienter|espere por favor)[ .…!،。]*$/iu
  const needsScript =
    /^(?:enable javascript|javascript (?:is )?required|please enable javascript|you need to enable javascript)\b/i
  // A short branded progress message can be the entire pre-script document.
  const opening = /^(?:opening|loading|starting) ([^.…\n]{1,64})(?:…|\.{3})$/iu.exec(content)
  const titleName = title.split(/\s+[·|–—-]\s+/u)[0].trim()
  const brandedLoader = opening && opening[1].trim().toLowerCase() === titleName.toLowerCase()
  const unsupported =
    !content ||
    !hasPaintableText() ||
    loader.test(content) ||
    !!brandedLoader ||
    (needsScript.test(content) && content.length < 160)
  // A translated loader inside a page with real navigation should not
  // suppress the rest of the inspection, but the view is still incomplete.
  const loadingRegion = Array.from(
    document.querySelectorAll('main,[role=main],[role=status],#root,#app,#__next,app-root'),
  ).some((el) => visible(el) && loader.test(el.innerText?.trim()))
  const captureWidth =
    isSnapshot && Number(document.querySelector('meta[name=prism-view-width]')?.content)
  const styles = Array.from(document.querySelectorAll('link[rel~="stylesheet"]')).filter((el) => {
    if (el.hasAttribute('disabled') || (el.media && !matchMedia(el.media).matches)) return false
    // Chromium may create an inaccessible CSSStyleSheet for a blocked URL.
    try {
      return isSnapshot || new URL(el.href).origin !== location.origin || !el.sheet
    } catch {
      return true
    }
  }).length
  const fonts = Array.from(document.fonts).filter(
    (font) => font.status === 'error' || font.status === 'loading',
  ).length
  const images = Array.from(document.images).filter(
    (img) => visible(img) && (!img.complete || !img.naturalWidth || undecodable.has(img)),
  ).length
  const password = Array.from(document.querySelectorAll('input[type=password]')).some(visible)
  const credentials = Array.from(
    document.querySelectorAll(
      'input[type=password],input[autocomplete=one-time-code],input[autocomplete^=cc-]',
    ),
  )
  for (const el of credentials) {
    el.value = ''
    el.removeAttribute('value')
  }
  const challenge =
    /(?:verify you are human|checking your browser|captcha required|enable cookies to continue)/i.test(
      content.slice(0, 220),
    )
  const embedded = Array.from(document.querySelectorAll('canvas,object,embed,video')).some(visible)
  const skipped = !!document.querySelector('meta[name="prism-capture-incomplete"]')
  const replacement = content.includes('\ufffd')
  const failures = window.__prismBlocked || {}

  const busy =
    /^(?:loading|please wait|just a moment|initializing)\b/i.test(content) ||
    Array.from(
      document.querySelectorAll('[aria-busy=true],[role=progressbar],.skeleton,.loading'),
    ).some(visible)
  const error =
    /^(?:40[134]|50[023]|access denied|not found|page not found|server error|just a moment|attention required)\b/i
  const translatedError =
    /^(?:seite nicht gefunden|page introuvable|página no encontrada|पेज नहीं मिला|பக்கம் கிடைக்கவில்லை|لم يتم العثور على الصفحة|ページが見つかりません|页面未找到)/iu
  const errorPage = [
    title,
    content.slice(0, 80),
    ...Array.from(document.querySelectorAll('h1'))
      .filter(visible)
      .map((h) => h.innerText.trim()),
  ].some((text) => error.test(text) || translatedError.test(text))
  const shell =
    Array.from(document.querySelectorAll('#root,#app,#__next,app-root')).some(
      (el) => !el.textContent.trim(),
    ) && content.length < 200
  const frames = Array.from(document.querySelectorAll('iframe')).some(visible)
  const scripts = !!document.querySelector('script[src],script:not([type]),script[type="module"]')
  const signIn =
    !password &&
    !!document.querySelector('input[type=email],input[autocomplete=username]') &&
    Array.from(document.querySelectorAll('h1,h2,[role=heading]')).some(
      (el) =>
        visible(el) &&
        /^(?:sign in|log in|login|anmelden|connexion|iniciar sesión|உள்நுழைய|تسجيل الدخول|साइन इन|ログイン|登录)(?:$|\s)/iu.test(
          el.innerText.trim(),
        ),
    )
  const applicationMissing = Array.from(
    document.querySelectorAll('main,[role=main],#root,#app,#__next,app-root'),
  ).some((el) => {
    if (!visible(el)) return false
    const body = el.innerText?.trim() || ''
    return (
      (!body && scripts && !el.querySelector('img,button,input,select,textarea')) ||
      (body.length < 160 && needsScript.test(body))
    )
  })
  const controls = Array.from(
    document.querySelectorAll(
      'button,input:not([type=hidden]),select,textarea,a[href],[role=button],[role=link],[role=checkbox],[role=radio],[role=combobox]',
    ),
  )
  // Detect same-length substitutions without sending text, IDs or fingerprints
  // to the report. This digest lives only for the current comparison pair.
  const signature = JSON.stringify([
    content,
    title,
    document.documentElement.lang,
    document.images.length,
    controls.map((el) => [
      el.localName,
      el.id,
      el.getAttribute('role'),
      el.getAttribute('aria-label'),
      !!visible(el),
    ]),
  ])
  const fingerprint = Array.from(
    new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(signature))),
  ).join(',')
  return {
    fingerprint,
    signIn,
    applicationMissing,
    differentWidth:
      Number.isInteger(captureWidth) && captureWidth > 0 && captureWidth !== window.innerWidth,
    unsupported,
    cleared,
    structure: {
      elements: document.querySelectorAll('*').length,
      textLength: content.length,
      controls: controls.length,
      images: document.images.length,
      stylesheets: document.styleSheets.length,
      navigation: document.querySelectorAll('nav,[role=navigation]').length,
      hasTitle: !!title,
    },
    encoding: document.characterSet,
    replacement,
    challenge,
    embedded,
    skipped,
    failures,
    ready,
    styles,
    fonts,
    images,
    password,
    busy: busy || loadingRegion,
    errorPage,
    shell,
    frames,
    scripts,
  }
}

function assess(info, ignored, source, warnings) {
  let partial = false
  function warn(text) {
    warnings.add(text)
    partial = true
  }
  if (info.differentWidth)
    warnings.add(
      'Snapshot captured at another viewport width. CSS can reflow but dynamic menus may differ. Capture again at the selected width.',
    )
  if (info.cleared)
    warnings.add(
      'Private regions or form values were cleared before capture. Review any resulting layout changes.',
    )
  if (info.skipped)
    warn(
      'Some styles, shadow content or resources could not be captured. Scroll and modal states may differ. Compare the original page.',
    )
  if (info.replacement)
    warn('Replacement characters appeared. Check the original page encoding and glyphs.')
  if (info.challenge) warn('A verification challenge may be blocking the intended page.')
  if (info.embedded)
    warn('Canvas, video or embedded objects need manual review. Their contents may not replay.')
  for (const key of ['image', 'font', 'stylesheet'])
    if (info.failures[key])
      warn(info.failures[key] + ' ' + key + ' request(s) blocked by the resource policy.')
  if (!info.ready) warn('Images or fonts did not settle before the capture deadline.')
  if (info.styles) warn(info.styles + ' stylesheet(s) missing. Layout measurements may differ.')
  if (info.fonts) warn(info.fonts + ' font(s) failed or are still loading. Check for fallback fonts.')
  if (info.images) warn(info.images + ' visible image(s) failed to decode or are still loading.')
  if (info.applicationMissing)
    warn(
      'A main region is empty or requires JavaScript. Capture the application after its content has loaded.',
    )
  if (info.busy || info.shell)
    warn('Possible application shell or loading placeholder. Check the screenshot.')
  if (info.errorPage) warn('Possible error or access challenge page. Confirm the expected content.')
  if (info.frames) warn('Embedded frames were not loaded.')
  if (ignored) warn('Some requested resources were blocked or unavailable.')
  if (restricted(source)) {
    if (info.signIn)
      warnings.add(
        'Possible sign-in page. Verify the intended page was reached. No sign-in was attempted.',
      )
    if (info.password)
      warnings.add(
        'Password field detected. Verify the intended page was reached. No sign-in was attempted.',
      )
    if (info.scripts)
      warnings.add('Page scripts were blocked. Interactive or dynamic content may be missing.')
    if (source === 'snapshot')
      warnings.add('Offline snapshot only. External assets and scripts cannot load.')
  }
  return partial ? 'Partially rendered' : warnings.size ? 'Completed with limitations' : 'Completed'
}

async function inspect(browser, job, signal, stage, pair) {
  const { width, height, lang, settings, source } = job
  const { doc, read } = await loadDocument(job, signal)
  signal.throwIfAborted()
  if (!/^text\/html(?:\s*;|$)/i.test(doc.contentType))
    return failure(job, 'Expected a static HTML document.', 'Unsupported page')
  const context = await browser.newContext({
    viewport: { width, height },
    locale: lang,
    serviceWorkers: 'block',
    reducedMotion: 'reduce',
    acceptDownloads: false,
    offline: true,
  })
  const close = () => context.close().catch(() => {})
  signal.addEventListener('abort', close, { once: true })
  try {
    signal.throwIfAborted()
    const page = await context.newPage()
    const warnings = new Set()
    const failures = { image: 0, font: 0, stylesheet: 0 }
    const redirectedCSS = new Map()
    if (restricted(source))
      await page.addInitScript(() => {
        const blocked = { image: 0, font: 0, stylesheet: 0 }
        Object.defineProperty(window, '__prismBlocked', { value: blocked })
        document.addEventListener('securitypolicyviolation', (event) => {
          const type = {
            'img-src': 'image',
            'font-src': 'font',
            'style-src': 'stylesheet',
            'style-src-elem': 'stylesheet',
          }[event.effectiveDirective]
          if (type) blocked[type]++
        })
      })
    let ignored = 0,
      first = true
    await context.route('**/*', async (route) => {
      const r = route.request()
      try {
        if (
          first &&
          r.url() === doc.url &&
          r.resourceType() === 'document' &&
          r.frame() === page.mainFrame()
        ) {
          first = false
          return await route.fulfill({
            body: doc.body,
            contentType: doc.contentType,
            headers: {
              'Content-Security-Policy': policy(source),
              'X-DNS-Prefetch-Control': 'off',
              'X-Content-Type-Options': 'nosniff',
            },
          })
        }
        const type = r.resourceType()
        if (!read || r.method() !== 'GET' || !['image', 'font', 'stylesheet'].includes(type))
          throw Error()
        const cached = type === 'stylesheet' && redirectedCSS.get(r.url())
        const asset = cached || (await read(r.url()))
        const allowed = {
          image: /^image\//i,
          stylesheet: /^text\/css\b/i,
          font: /^(font\/|application\/(?:font|x-font|octet-stream))/i,
        }
        if (!allowed[type].test(asset.contentType)) throw Error()
        if (type === 'stylesheet' && !cached && asset.redirects && asset.url !== r.url()) {
          // Fulfill a local @import shim so Chromium resolves nested relative URLs
          // against the validated final stylesheet location. No browser redirects.
          redirectedCSS.set(asset.url, asset)
          return await route.fulfill({
            contentType: 'text/css; charset=utf-8',
            body: '@import url(' + JSON.stringify(asset.url) + ');',
          })
        }
        await route.fulfill({ body: asset.body, contentType: asset.contentType })
      } catch {
        ignored++
        if (Object.hasOwn(failures, r.resourceType())) failures[r.resourceType()]++
        await route.abort().catch(() => {})
      }
    })
    try {
      await page.goto(doc.url, { timeout: 14000 })
    } catch (e) {
      if (e.name !== 'TimeoutError' || page.url() !== doc.url)
        throw Error('Page could not load within 14 seconds or navigation was blocked.')
      warnings.add('Page load timed out. The capture may omit late resources.')
      ignored++
    }
    if (lab(source))
      await page.waitForFunction(() => window.prismReady === true, null, { timeout: 4000 })
    if ((await page.locator('*').count()) > 10000)
      throw Error('This page exceeds the 10,000 element limit.')
    stage('Checking content, styles and fonts')
    // Declarative shadow trees are not traversed by normal DOM redaction
    // and layout checks. Reject both open and closed trees before screenshot.
    if (restricted(source)) {
      const session = await context.newCDPSession(page)
      try {
        const { documents, strings } = await session.send('DOMSnapshot.captureSnapshot', {
          computedStyles: [],
        })
        if (
          documents.some((doc) =>
            doc.nodes.shadowRootType?.value.some((i) => ['closed', 'open'].includes(strings[i])),
          )
        )
          return failure(
            job,
            'Shadow DOM cannot be safely inspected. Provide an equivalent light DOM snapshot.',
            'Unsupported page',
          )
      } finally {
        await session.detach().catch(() => {})
      }
    }
    const info = await page.evaluate(readiness, source === 'snapshot')
    if (page.url() !== doc.url) throw Error('Unexpected navigation. Choose the final page.')
    const language = await page.evaluate(() => document.documentElement.lang.slice(0, 80))
    let result
    if (info.unsupported) {
      result = failure(
        job,
        'No usable page text. This may be an empty page or a JavaScript application shell. Try an offline rendered snapshot.',
        'Unsupported page',
      )
    } else {
      stage('Measuring layout and checking rules')
      result = await analyze(page, settings)
      if (settings.layout) result.fontSample = await sampleFonts(page, settings.fontLimit)
      if (restricted(source) && language && language.toLowerCase().split('-')[0] !== lang) {
        result.review++
        result.issues.unshift({
          category: 'Localization',
          severity: 'Needs review',
          confidence: 'Manual',
          selector: 'html',
          title: 'Requested language differs from the page declaration',
          rule: 'locale-mismatch',
          rect: null,
          description: 'Requested ' + lang + ' but the page declares ' + language.slice(0, 60) + '.',
          fix: 'Check the visible copy and language attribute. For websites try the translated URL with {lang}.',
        })
      }
    }
    stage('Capturing evidence')
    const size = await page.evaluate(() => [
      document.documentElement.scrollWidth,
      document.documentElement.scrollHeight,
    ])
    if (size[0] > 4096 || size[1] > 12000 || size[0] * size[1] > 14000000)
      throw Error('Page exceeds screenshot size limit.')
    if (page.url() !== doc.url) throw Error('Navigation changed the tested page. Use a stable capture.')
    const shot = await page.screenshot({
      type: 'jpeg',
      quality: 84,
      fullPage: true,
      animations: 'disabled',
      timeout: 6000,
    })
    if (shot.length > 3500000) throw Error('Screenshot too large.')
    const resourceFailures = {}
    for (const key of Object.keys(failures)) {
      resourceFailures[key] = failures[key] + (info.failures[key] || 0)
      if (failures[key])
        warnings.add(failures[key] + ' ' + key + ' request(s) unavailable. Verify the rendered page.')
    }
    if (job.variant === 'Original' && !signal.aborted) pair.fingerprint = info.fingerprint
    if (job.variant === 'Adjusted' && pair.fingerprint) {
      result.contentChanged = pair.fingerprint !== info.fingerprint
      if (result.contentChanged)
        warnings.add(
          'Text or control identity changed before adjustments. Compare matching content before attributing changes to test settings.',
        )
    }
    return {
      ...publicJob(job, doc.url),
      structure: info.structure,
      encoding: info.encoding,
      resourceFailures,
      status: assess(info, ignored, source, warnings),
      ...result,
      warnings: [...warnings],
      language,
      ignored,
      redirects: doc.redirects || 0,
      screenshot: 'data:image/jpeg;base64,' + shot.toString('base64'),
    }
  } finally {
    signal.removeEventListener('abort', close)
    await close()
  }
}

export async function execute(jobs, signal, emit, { timeoutMs = 30000 } = {}) {
  if (signal.aborted || !jobs.length) return
  const browser = await chromium.launch({
    executablePath: browserPath(),
    chromiumSandbox: jobs.some((j) => restricted(j.source)),
    timeout: 15000,
    args: ['--disable-background-networking', '--host-resolver-rules=MAP * ~NOTFOUND'],
  })
  const close = () => browser.close().catch(() => {})
  signal.addEventListener('abort', close, { once: true })
  try {
    let pair
    for (const [index, job] of jobs.entries()) {
      if (job.variant !== 'Adjusted' || !pair || jobs[index - 1]?.variant !== 'Original') pair = {}
      if (signal.aborted) break
      const controller = new AbortController()
      const stop = AbortSignal.any([signal, controller.signal])
      const stage = (message) => {
        if (!stop.aborted)
          emit({
            message: job.variant ? job.variant + ' · ' + message : message,
            index,
            lang: job.lang,
            width: job.width,
            height: job.height,
          })
      }
      const start = performance.now()
      const publish = (run) =>
        emit({ run: { ...run, elapsedMs: Math.round(performance.now() - start) } })
      stage('Loading page')
      if (signal.aborted) break
      let timer, cancel
      try {
        const limit = new Promise((_, reject) => {
          cancel = () => reject(Error('Cancelled'))
          signal.addEventListener('abort', cancel, { once: true })
          timer = setTimeout(
            () => reject(Error('Page exceeded the per-run time limit. Try a smaller page.')),
            Math.min(timeoutMs, 30000),
          )
        })
        const run = await Promise.race([inspect(browser, job, stop, stage, pair), limit])
        if (!signal.aborted) publish(run)
      } catch (e) {
        if (signal.aborted) break
        const error = e.message
          .split('\n')[0]
          .replace(/https?:\/\/\S+/g, '[page]')
          .slice(0, 220)
        publish(failure(job, error))
      } finally {
        clearTimeout(timer)
        signal.removeEventListener('abort', cancel)
        controller.abort()
      }
    }
  } finally {
    signal.removeEventListener('abort', close)
    await close()
  }
}
