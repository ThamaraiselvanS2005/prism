// Predetermined labels for named rule families. Other rules are not evaluated
// by this script. 'holdout' cases are separate templates from the booking matrix.
import { chromium } from 'playwright'
import { browserPath } from '../browser.mjs'
import { analyze } from '../analysis.mjs'
const samples = [
  [
    'sticky actions',
    'overlap',
    'de',
    390,
    {},
    '<nav style="position:sticky;top:0"><button>Profil bearbeiten</button><button style="margin-inline-start:-35px">Änderungen speichern</button></nav>',
    true,
  ],
  [
    'fixed bar',
    'overlap',
    'en',
    768,
    {},
    '<header style="position:fixed;top:10px"><a href="#">Inbox</a></header><button style="position:absolute;top:12px;left:16px">Compose</button>',
    true,
  ],
  [
    'tile transform',
    'nested-clip',
    'ta',
    430,
    { scale: 150 },
    '<section style="overflow:hidden;width:210px"><div style="transform:translateX(135px)"><span>அறிவிப்புகள்</span></div></section>',
    true,
  ],
  [
    'dialog footer',
    'text-clip',
    'ar',
    768,
    { rtl: true, scale: 200 },
    '<dialog open><footer><button style="block-size:22px;overflow:hidden">حفظ التغييرات</button></footer></dialog>',
    true,
  ],
  [
    'card grid',
    'nested-clip',
    'de',
    320,
    { expansion: 50 },
    '<div style="display:grid;grid-template-columns:1fr 2fr"><article style="min-width:0;overflow:hidden"><div><strong>Benachrichtigungseinstellungen</strong></div></article><div>23</div></div>',
    true,
  ],
  [
    'short footer',
    'text-clip',
    'hi',
    360,
    { spacing: true },
    '<footer style="height:10px;overflow:hidden">आपका खाता बनाएँ</footer>',
    true,
  ],
  [
    'responsive heading',
    'text-clip',
    'ta',
    320,
    { scale: 200 },
    '<article><h2 style="height:40px;overflow:hidden">உங்கள் கணக்கை உருவாக்கவும்</h2></article>',
    true,
  ],
  [
    'cropped action',
    'text-clip',
    'ar',
    1366,
    { rtl: true, spacing: true },
    '<button style="max-width:90px;white-space:nowrap;overflow:hidden">متابعة الدفع</button>',
    true,
  ],
  [
    'mobile drawer closed',
    'overlap',
    'en',
    320,
    {},
    '<div hidden><button style="position:absolute">Open</button><button>Close</button></div><nav><button>Menu</button></nav>',
    false,
  ],
  [
    'scrollable carousel',
    'nested-clip',
    'de',
    320,
    {},
    '<div style="overflow:hidden;width:160px"><div style="display:flex;overflow-x:auto"><button style="min-width:270px">Weiter zur Zahlung</button></div></div>',
    false,
  ],
  [
    'decorative badge',
    'overlap',
    'fr',
    360,
    {},
    '<a href="#">Profil</a><span aria-hidden="true" style="margin-left:-12px">•</span>',
    false,
  ],
  [
    'collapsed details',
    'text-clip',
    'ta',
    390,
    { spacing: true },
    '<details><summary>அமைப்புகள்</summary><p style="height:2px;overflow:hidden">மாற்றங்களைச் சேமிக்கவும்</p></details>',
    false,
  ],
  [
    'ellipsis needs manual review',
    'text-clip',
    'es',
    768,
    {},
    '<p style="text-overflow:ellipsis;overflow:hidden;width:35px;white-space:nowrap">Continuar al pago</p>',
    false,
  ],
  [
    'accessible horizontal table',
    'page-width',
    'ja',
    320,
    {},
    '<div style="overflow-x:auto"><table style="width:700px"><tr><td>注文履歴</td></tr></table></div>',
    false,
  ],
  [
    'responsive grid',
    'page-width',
    'kn',
    430,
    { scale: 200 },
    '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));overflow-wrap:anywhere"><div>ಆರ್ಡರ್ ಪರಿಶೀಲಿಸಿ</div><div>ಮುಂದುವರಿಸಿ</div></div>',
    false,
  ],
  [
    'paired label',
    'overlap',
    'en',
    360,
    {},
    '<label for="check" style="display:inline-block;padding-left:28px">Updates</label><input id="check" type="checkbox" style="position:absolute;left:10px">',
    false,
  ],
  [
    'holdout receipt',
    'page-width',
    'ml',
    360,
    {},
    '<main style="display:flex"><section style="min-width:640px">ഓർഡർ പരിശോധിക്കുക</section></main>',
    true,
  ],
  [
    'holdout pill',
    'text-clip',
    'te',
    412,
    { spacing: true },
    '<div style="display:flex"><span style="flex:none;width:70px;overflow:hidden;white-space:nowrap">ఆర్డర్‌ను సమీక్షించండి</span></div>',
    true,
  ],
  [
    'holdout flex wrap',
    'text-clip',
    'zh',
    360,
    { scale: 200 },
    '<div style="display:flex;flex-wrap:wrap"><button style="height:auto;max-width:100%">查看订单详情</button><button>付款</button></div>',
    false,
  ],
  [
    'holdout pending status',
    'overlap',
    'en',
    1440,
    {},
    '<p aria-live="polite">Processing</p><span style="display:none;position:absolute">Complete</span>',
    false,
  ],
]
const b = await chromium.launch({ executablePath: browserPath() })
const tally = { TP: 0, TN: 0, FP: 0, FN: 0, duplicates: 0 }
try {
  for (const [label, rule, lang, width, settings, markup, expected] of samples) {
    const p = await b.newPage({ viewport: { width, height: 800 }, offline: true, locale: lang })
    await p.setContent(
      `<!doctype html><html lang="${lang}"><title>Evaluation</title><style>body,button{font:18px/1.5 ${width % 3 === 0 ? 'system-ui' : 'serif'}}</style><body>${markup}</body></html>`,
    )
    const { issues } = await analyze(p, { layout: true, ...settings })
    const detections = issues.filter((i) => i.rule === rule && i.confidence !== 'Manual')
    const decision = expected ? (detections.length ? 'TP' : 'FN') : detections.length ? 'FP' : 'TN'
    tally[decision]++
    tally.duplicates += detections.length - new Set(detections.map((i) => i.selector)).size
    console.log(decision, label, rule, lang, width, detections.length)
    await p.close()
  }
} finally {
  await b.close()
}
console.log(JSON.stringify(tally))
if (tally.FN || tally.FP || tally.duplicates) process.exitCode = 1
