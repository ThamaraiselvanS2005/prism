import { chromium } from 'playwright'
import { analyze } from '../analysis.mjs'
import { browserPath } from '../browser.mjs'

// Each locale gets two fixed-size crops, a nested mask and three controls.
const labels = {
  en: 'Review order',
  ta: 'ஆர்டரைச் சரிபார்க்கவும்',
  de: 'Bestellung prüfen',
  ar: 'مراجعة الطلب',
  hi: 'ऑर्डर की समीक्षा करें',
  ml: 'ഓർഡർ പരിശോധിക്കുക',
  te: 'ఆర్డర్‌ను సమీక్షించండి',
  kn: 'ಆರ್ಡರ್ ಪರಿಶೀಲಿಸಿ',
  fr: 'Vérifier la commande',
  es: 'Revisar pedido',
  ja: '注文内容を確認する',
  zh: '查看订单详情',
}
const b = await chromium.launch({ executablePath: browserPath() })
const counts = { truePositive: 0, trueNegative: 0, falsePositive: 0, falseNegative: 0, duplicate: 0 }
try {
  for (const [lang, caption] of Object.entries(labels)) {
    const p = await b.newPage({ offline: true, viewport: { width: 360, height: 800 } })
    await p.setContent(`<!doctype html><html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}"><title>Test</title>
 <style>body,button{font:20px/1.6 system-ui}body>*{display:block;margin:8px;max-width:100%;box-sizing:border-box}
 .narrow{white-space:nowrap;width:32px;overflow:hidden}#row{overflow:auto}#vertical{height:12px;overflow:hidden}
 #nested {width:54px;display:grid;grid-template-columns:1fr;overflow:hidden}#nested span{white-space:nowrap}
 #fit{max-width:290px;overflow-wrap:anywhere}#hidden{display:none}</style>
 <body><button class="narrow" id="button">${caption}</button>
 <section id="vertical">${caption}</section><div id="nested"><div><span>${caption}</span></div></div>
 <button id="fit">${caption}</button><div id="row" class="narrow">${caption}</div>
 <div id="hidden" class="narrow">${caption}</div></body></html>`)
    const result = await analyze(p, { layout: true, accessibility: false })
    const clips = result.issues.filter((i) => ['text-clip', 'nested-clip'].includes(i.rule))
    for (const id of ['button', 'vertical', 'nested', 'fit', 'row', 'hidden']) {
      const expected = ['button', 'vertical', 'nested'].includes(id)
      const n = clips.filter((i) => i.selector === '#' + id).length
      const kind = expected
        ? n
          ? 'truePositive'
          : 'falseNegative'
        : n
          ? 'falsePositive'
          : 'trueNegative'
      counts[kind]++
      counts.duplicate += Math.max(0, n - 1)
      console.log(lang, id, kind, n)
    }
    await p.close()
  }
} finally {
  await b.close()
}
console.log(JSON.stringify(counts))
if (counts.falsePositive || counts.falseNegative || counts.duplicate) process.exitCode = 1
