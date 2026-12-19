// Separate fixtures for named rules. Unrelated issues need their own labels.
import { chromium } from 'playwright'
import { browserPath } from '../browser.mjs'
import { analyze } from '../analysis.mjs'
const cases = [
  [
    'filters',
    'select-fit',
    'ta',
    360,
    true,
    '<form><label>நகரம் <select style="width:72px"><option>திருவனந்தபுரம் மற்றும் கோயம்புத்தூர்</option></select></label></form>',
  ],
  [
    'category',
    'select-fit',
    'es',
    430,
    false,
    '<fieldset><legend>Otros</legend><select style="width:180px"><option>Todos</option></select></fieldset>',
  ],
  [
    'side rail',
    'nested-clip',
    'de',
    768,
    true,
    '<aside style="overflow:hidden;width:86px"><nav><ul><li><a href="#">Versandbedingungen</a></li></ul></nav></aside>',
  ],
  [
    'compact lead',
    'text-clip',
    'ja',
    320,
    true,
    '<article><h1 style="overflow:clip;block-size:24px">研修会の申込みとお問い合わせ</h1><time>14:30</time></article>',
    { scale: 200 },
  ],
  [
    'billing list',
    'nested-clip',
    'fr',
    390,
    false,
    '<section style="overflow-x:auto;overflow-y:hidden;width:97px"><table><tbody><tr><th>Compte</th><td>Remboursement</td><td>Mutuelle</td></tr></tbody></table></section>',
  ],
  [
    'article artwork',
    'text-clip',
    'en',
    768,
    false,
    '<a style="display:block;overflow:hidden;width:220px" href="#">Article<img aria-hidden="true" alt="" style="display:block;width:420px;height:40px" src="data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22%3E%3C/svg%3E"></a>',
  ],
  [
    'compact carousel',
    'nested-clip',
    'kn',
    320,
    false,
    '<div style="display:flex;overflow-x:scroll;overflow-y:hidden;width:160px"><button style="min-width:160px">ಮೊದಲನೆಯದು</button><button style="min-width:160px">ಮುಂದೆ</button></div>',
  ],
  [
    'receipt truncation',
    'text-clip',
    'ar',
    360,
    false,
    '<section dir="rtl"><p style="overflow:hidden;width:68px;text-overflow:ellipsis;white-space:nowrap" title="رقم الطلب">رقم الطلب ٤٣٥٦٧</p></section>',
  ],
  [
    'sticky header',
    'overlap',
    'hi',
    390,
    true,
    '<header style="position:sticky;top:0"><button>अधिसूचना</button><a href="#" style="display:inline-block;transform:translateX(-32px)">खाता</a></header>',
  ],
  [
    'translated popover',
    'overlap',
    'ml',
    430,
    true,
    '<nav><details open><summary>മെനു</summary><button>തുറക്കുക</button><button style="margin-left:-25px">പുറത്ത്</button></details></nav>',
  ],
  [
    'inactive menu',
    'overlap',
    'fr',
    360,
    false,
    '<nav><details><summary>Menu</summary><button>Ouvrir</button><button style="margin-left:-25px">Fermer</button></details></nav>',
  ],
  [
    'shipping form',
    'placeholder-fit',
    'te',
    1366,
    true,
    '<form><label>నగరం <input style="width:84px" placeholder="నగరం పేరు నమోదు చేయండి"></label></form>',
    { spacing: true },
  ],
  [
    'fluid column',
    'page-width',
    'de',
    320,
    false,
    '<section style="display:grid;grid-template-columns:minmax(0,1fr) auto"><p style="overflow-wrap:anywhere">Bestellbestätigungsbenachrichtigungen</p><b>42</b></section>',
  ],
  [
    'status update',
    'text-clip',
    'ta',
    360,
    true,
    '<output style="display:block;overflow:hidden;height:13px" id="state"></output><script>requestAnimationFrame(()=>state.textContent="கட்டணம் உறுதிப்படுத்தப்பட்டது")</script>',
    { scale: 150 },
  ],
  [
    'fixed help',
    'offscreen-control',
    'en',
    1440,
    true,
    '<footer><button style="position:fixed;left:-22px;bottom:8px">Help desk</button></footer>',
  ],
  [
    'deliberate rotation',
    'overlap',
    'zh',
    768,
    false,
    '<button>查看详情</button><span aria-hidden="true" style="display:inline-block;transform:translateX(-22px) rotate(25deg)">新</span>',
  ],
]
const tally = { TP: 0, TN: 0, FP: 0, FN: 0, duplicates: 0, unsupported: 0 }
const browser = await chromium.launch({ executablePath: browserPath() })
try {
  for (const [name, rule, lang, width, expected, markup, settings] of cases) {
    const page = await browser.newPage({
      viewport: { width, height: 800 },
      locale: lang,
      offline: true,
    })
    try {
      await page.setContent(
        '<!doctype html><html lang="' +
          lang +
          '"><title>Review</title><style>body,input,button,select{font:18px/1.5 ' +
          (width % 7 ? 'system-ui' : 'serif') +
          '}</style><main>' +
          markup +
          '</main></html>',
      )
      if (name === 'status update')
        await page.waitForFunction(() => document.querySelector('#state').textContent)
      const { issues } = await analyze(page, { layout: true, ...settings })
      const findings = issues.filter((i) => i.rule === rule && i.confidence !== 'Manual')
      const verdict = expected ? (findings.length ? 'TP' : 'FN') : findings.length ? 'FP' : 'TN'
      tally[verdict]++
      tally.duplicates += findings.length - new Set(findings.map((i) => i.selector)).size
      console.log(verdict, name, lang, width, rule, findings.length)
    } catch (e) {
      tally.unsupported++
      console.error(name, e.message)
    } finally {
      await page.close()
    }
  }
} finally {
  await browser.close()
}
console.log(JSON.stringify(tally))
if (tally.FN || tally.FP || tally.unsupported || tally.duplicates) process.exitCode = 1
