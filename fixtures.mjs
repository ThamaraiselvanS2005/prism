// Trusted local examples. No URL, file content or user input is interpolated.
const phrases = {
  store: {
    en: [
      'Stationery',
      'Field journal',
      'Linen cover · 160 pages',
      'Quantity',
      'Shopping cart',
      'Total',
      'Continue to checkout',
    ],
    ta: [
      'எழுதுபொருட்கள்',
      'பயணக் குறிப்பேடு',
      'லினன் அட்டை · 160 பக்கங்கள்',
      'எண்ணிக்கை',
      'வாங்கும் பொருட்கள்',
      'மொத்தம்',
      'பணம் செலுத்தத் தொடரவும்',
    ],
    de: [
      'Schreibwaren',
      'Reisetagebuch',
      'Leineneinband · 160 Seiten',
      'Anzahl',
      'Warenkorb',
      'Gesamt',
      'Weiter zur Kasse',
    ],
    ar: [
      'قرطاسية',
      'دفتر الرحلات',
      'غلاف من الكتان · ١٦٠ صفحة',
      'الكمية',
      'سلة التسوق',
      'المجموع',
      'المتابعة إلى الدفع',
    ],
    hi: [
      'लेखन सामग्री',
      'यात्रा डायरी',
      'लिनन का कवर · 160 पृष्ठ',
      'मात्रा',
      'खरीदारी की टोकरी',
      'कुल',
      'भुगतान के लिए आगे बढ़ें',
    ],
  },
  dashboard: {
    en: [
      'Workspace',
      'Project activity',
      'Last 7 days',
      'Project',
      'Views',
      'Changes',
      'Filter projects',
      'All projects',
      'Last 30 days',
    ],
    ta: [
      'பணியிடம்',
      'திட்டச் செயல்பாடு',
      'கடந்த 7 நாட்கள்',
      'திட்டம்',
      'பார்வைகள்',
      'மாற்றங்கள்',
      'திட்டங்களை வடிகட்டவும்',
      'அனைத்துத் திட்டங்களும்',
      'கடந்த 30 நாட்கள்',
    ],
    de: [
      'Arbeitsbereich',
      'Projektaktivität',
      'Letzte 7 Tage',
      'Projekt',
      'Aufrufe',
      'Änderungen',
      'Projekte filtern',
      'Alle Projekte',
      'Letzte 30 Tage',
    ],
    ar: [
      'مساحة العمل',
      'نشاط المشاريع',
      'آخر ٧ أيام',
      'المشروع',
      'المشاهدات',
      'التغييرات',
      'تصفية المشاريع',
      'كل المشاريع',
      'آخر ٣٠ يومًا',
    ],
    hi: [
      'कार्यस्थल',
      'परियोजना गतिविधि',
      'पिछले 7 दिन',
      'परियोजना',
      'दृश्य',
      'बदलाव',
      'परियोजनाएँ फ़िल्टर करें',
      'सभी परियोजनाएँ',
      'पिछले 30 दिन',
    ],
  },
  account: {
    en: [
      'Members',
      'Welcome back',
      'Sign in',
      'Email address',
      'Password',
      'Full name',
      'Create an account',
      'Close',
    ],
    ta: [
      'உறுப்பினர்கள்',
      'மீண்டும் வரவேற்கிறோம்',
      'உள்நுழையவும்',
      'மின்னஞ்சல் முகவரி',
      'கடவுச்சொல்',
      'முழுப் பெயர்',
      'கணக்கை உருவாக்கவும்',
      'மூடவும்',
    ],
    de: [
      'Mitglieder',
      'Willkommen zurück',
      'Anmelden',
      'E-Mail-Adresse',
      'Passwort',
      'Vollständiger Name',
      'Konto erstellen',
      'Schließen',
    ],
    ar: [
      'الأعضاء',
      'مرحبًا بعودتك',
      'تسجيل الدخول',
      'البريد الإلكتروني',
      'كلمة المرور',
      'الاسم الكامل',
      'إنشاء حساب',
      'إغلاق',
    ],
    hi: ['सदस्य', 'फिर से स्वागत है', 'साइन इन करें', 'ईमेल पता', 'पासवर्ड', 'पूरा नाम', 'खाता बनाएँ', 'बंद करें'],
  },
  portfolio: {
    en: [
      'Design studio',
      'Shapes in motion',
      'Visual identities for cultural spaces.',
      'Work',
      'Contact',
      'Poster series',
      'Explore the collection',
    ],
    ta: [
      'வடிவமைப்பகம்',
      'இயங்கும் வடிவங்கள்',
      'கலை அரங்குகளுக்கான காட்சி அடையாளங்கள்.',
      'படைப்புகள்',
      'தொடர்பு',
      'சுவரொட்டித் தொடர்',
      'தொகுப்பைப் பாருங்கள்',
    ],
    de: [
      'Designstudio',
      'Formen in Bewegung',
      'Visuelle Identitäten für Kulturräume.',
      'Arbeiten',
      'Kontakt',
      'Plakatserie',
      'Sammlung entdecken',
    ],
    ar: [
      'استوديو التصميم',
      'أشكال متحركة',
      'هويات بصرية للمساحات الثقافية.',
      'الأعمال',
      'تواصل معنا',
      'سلسلة ملصقات',
      'استكشف المجموعة',
    ],
    hi: [
      'डिज़ाइन स्टूडियो',
      'गतिमान आकृतियाँ',
      'सांस्कृतिक स्थलों के लिए दृश्य पहचान।',
      'काम',
      'संपर्क',
      'पोस्टर शृंखला',
      'संग्रह देखें',
    ],
  },
}

const styles = `
*{box-sizing:border-box;overflow-wrap:anywhere}
body{background:#f5f4ed;color:#183e38;margin:0 auto;padding:22px clamp(16px,5vw,54px) 48px;max-width:1050px;font:16px/1.55 system-ui,sans-serif}
header,.row,nav{display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap}
header{padding-bottom:18px;border-bottom:1px solid #cad2c7;margin-bottom:24px}
header strong{font:700 28px/1.2 Georgia,serif;letter-spacing:-1px}
header strong:before{content:"";display:inline-block;width:18px;height:18px;margin-inline-end:7px;border-radius:60% 10%;background:#dc5f3e}
p,h1,h2{margin:0 0 12px}
h1{font:600 clamp(30px,4vw,46px)/1.34 Georgia,serif}
body:lang(hi),h1:lang(hi){font-family:"Noto Sans Devanagari","Nirmala UI",sans-serif;line-height:1.75}
h2{font-size:21px}
small,th{font-size:14px;font-weight:600}
.grid{display:grid;grid-template-columns:1fr;gap:22px;align-items:start}
.grid>*,.row>*{min-width:0}
article,section,dialog{background:white;border-radius:18px;padding:clamp(16px,3vw,30px);border:1px solid #d5dcd3}
article{padding:0;background:none;border:0}
img{width:100%;display:block;border-radius:15px;margin:0 auto 20px}
input,select,button,.action{font:inherit;color:inherit;max-width:100%;min-height:44px;padding:10px 14px;border:1px solid #6d827b;border-radius:9px;background:white}
input{display:block;width:100%}
input[type=number]{width:122px}
label,.label{display:block;margin:14px 0 4px;font-weight:600}
button,.action{cursor:pointer;font-weight:600;white-space:normal}
:focus-visible{outline:3px solid #924300;outline-offset:3px}
a{color:#183e38;font-weight:600;text-underline-offset:5px}
.action{display:block;width:100%;margin-top:18px;text-align:center;text-decoration:none;background:#174f45;color:#fff;border:0}
.broken .action{white-space:nowrap;width:232px;overflow:hidden;outline:none}
.broken a.action:lang(ta){width:288px}
.broken :is(a,button,select,input,[tabindex]){outline:none;outline-offset:0}
.broken .faint{color:#b8c7bb}
.total{padding-top:18px;margin-top:18px;border-top:1px solid #d5dcd3}
.scroll{overflow:auto;margin:18px 0}
table{border-collapse:collapse;width:100%;min-width:420px;text-align:start}
td,th{padding:13px 10px;text-align:start;border-bottom:1px solid #d5dcd3}
td{background:#fff;color:#183e38}
th{background:#e5f2ed}
.stats{display:flex;flex-wrap:wrap;gap:14px;margin:22px 0}
.stats section{min-width:0;flex:1 1 158px;background:#174f45;color:white}
.stats section+section{background:#fbdcbf;color:#573119}
.stats b{display:block;font-size:32px}
dialog{width:min(94%,450px);color:inherit}
dialog::backdrop{background:#123a3680}
#register{margin-top:12px;width:100%}
#login{max-width:480px;margin:auto}
#work{margin-top:32px}
#contact{margin-top:24px}
@media(min-width:760px){.grid{grid-template-columns:1.2fr 1fr}main{padding-top:14px}.split{align-items:center}}
`

// All artwork is local to the fixture and decorative.
function art(book = false) {
  const drawing = book
    ? '<rect width="600" height="340" fill="#efd8bd"/><g transform="rotate(-12 300 170)"><rect x="213" y="49" width="192" height="263" rx="9" fill="#caa88c"/><rect x="204" y="43" width="192" height="258" rx="8" fill="#fff9e6" stroke="#18463e" stroke-width="5"/><rect x="196" y="36" width="193" height="254" rx="7" fill="#185348"/><path d="M216 36V290 M353 36V290" stroke="#d4af74" stroke-width="4"/><circle cx="282" cy="150" r="34" fill="#f6b565"/><path d="M240 179L276 133L302 161L335 124V205H240Z" fill="#9eb7a4"/></g>'
    : '<rect width="600" height="340" fill="#ffba76"/><circle cx="438" cy="76" r="173" fill="#e65238"/><path d="M0 0Q270 0 270 340H0Z" fill="#174f45"/><path d="M50 340Q150 100 325 100Q500 100 570 340Z" fill="#efe5cc"/><path d="M174 340Q236 201 317 201Q406 201 459 340Z" fill="#353370"/>'
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 340">' + drawing + '</svg>'
  return '<img alt="" src="data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64') + '">'
}

function content(scenario, t, broken) {
  const label = (id, title) =>
    broken ? `<span class="label">${title}</span>` : `<label for="${id}">${title}</label>`
  const action = `<button class="action" id="action" type="button">${t[6]}</button>`
  switch (scenario) {
    case 'store':
      return `<div class="grid"><article>${art(true)}<h1>${t[1]}</h1><p class="faint">${t[2]}</p></article>
        <section><h2>${t[4]}</h2><div class="row"><span>${t[1]}</span><bdi>₹ 840</bdi></div>
        ${label('qty', t[3])}<input id="qty" type="number" value="1" min="1" max="8">
        <div class="row total"><strong>${t[5]}</strong><bdi id="sum">₹ 840</bdi></div>${action}</section></div>`
    case 'dashboard':
      return `<h1>${t[1]}</h1><p class="faint">${t[2]}</p>
        <div class="stats"><section><small>${t[4]}</small><b>12,804</b></section><section><small>${t[5]}</small><b>384</b></section></div>
        <section>${label('projects', t[3])}<select id="projects"><option>${t[7]}</option><option>01</option><option>02</option><option>03</option></select>
        <div tabindex="0" class="scroll" role="region" aria-label="${t[1]}">
        <table><thead><tr><th scope="col">${t[3]}</th><th scope="col">${t[4]}</th><th scope="col">${t[5]}</th></tr></thead>
        <tbody>${[
          ['01', '6,412', '203'],
          ['02', '4,230', '101'],
          ['03', '2,162', '80'],
        ]
          .map((row) => `<tr><th scope="row">${row[0]}</th><td>${row[1]}</td><td>${row[2]}</td></tr>`)
          .join('')}</tbody></table></div>${action}</section>`
    case 'account':
      return `<section id="login"><h1>${t[1]}</h1><form autocomplete="off">
        ${label('mail', t[3])}<input id="mail" type="email" autocomplete="off">
        <label for="pass">${t[4]}</label><input type="password" id="pass" autocomplete="off">
        <button type="button" class="action" id="action">${t[2]}</button>
        <button type="button" id="register">${t[6]}</button></form></section>
        <dialog aria-labelledby="title"><h2 id="title">${t[6]}</h2>
        <form method="dialog"><label for="name">${t[5]}</label><input id="name">
        <label for="newmail">${t[3]}</label><input id="newmail" type="email">
        <label for="newpass">${t[4]}</label><input id="newpass" type="password" autocomplete="new-password">
        <button class="action">${t[6]}</button><button type="button" id="close">${t[7]}</button></form></dialog>`
    case 'portfolio':
      return `<div class="grid split"><article><h1>${t[1]}</h1><p class="faint">${t[2]}</p>
        <a href="#work" class="action" id="action">${t[6]}</a></article>${art()}</div>
        <section id="work"><h2>${t[5]}</h2><div class="row"><span>01 / 03</span><strong>2026</strong></div></section>
        <footer id="contact"><h2>${t[4]}</h2><bdi>studio@example.invalid</bdi></footer>`
  }
}

export function fixture(lang, scenario, broken = true) {
  if (
    !Object.hasOwn(phrases, scenario) ||
    !Object.hasOwn(phrases[scenario], lang) ||
    typeof lang !== 'string' ||
    typeof scenario !== 'string'
  )
    throw Error('Unknown sample or language')
  const t = [...phrases[scenario][lang]]
  if (!broken && scenario === 'dashboard' && lang === 'ta') t[7] = 'அனைத்தும்'
  const links =
    scenario === 'portfolio'
      ? `<nav><a href="#work">${t[3]}</a><a href="#contact">${t[4]}</a></nav>`
      : ''
  const markup = `<header><strong lang="en">Mira</strong><small>${t[0]}</small>${links}</header><main>${content(scenario, t, broken)}</main>`
  return `<!doctype html><html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}">
    <head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Mira · ${t[1]}</title><style>${styles}</style></head>
    <body class="${broken ? 'broken' : 'correct'}"><script>
    window.prismReady=false
    setTimeout(()=>{
      document.body.innerHTML=${JSON.stringify(markup).replaceAll('<', '\\u003c')}
      const get=id=>document.getElementById(id)
      if(get('qty'))get('qty').oninput=()=>{get('sum').textContent='₹ '+(get('qty').valueAsNumber||0)*840}
      if(get('projects'))get('action').onclick=()=>document.querySelectorAll('tbody tr').forEach((row,i)=>{
        const filter=get('projects').selectedIndex
        row.hidden=filter!==0&&filter!==i+1
      })
      if(get('register')){
        const modal=document.querySelector('dialog')
        get('register').onclick=()=>modal.showModal()
        get('close').onclick=()=>modal.close()
        document.querySelector('#login form').onsubmit=e=>e.preventDefault()
      }
      window.prismReady=true
    },35)
    </script></body></html>`
}
