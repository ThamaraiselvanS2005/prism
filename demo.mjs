// A paired fixture. Only the contrast, label association and button sizing
// differ between versions. Nothing is submitted, even if opened separately.
const copy = {
  en: [
    'Day trip',
    'Munnar at dawn',
    'Kerala, India',
    '4 hours',
    'Guided walk',
    'Guests',
    'Per person',
    'Book your tickets',
  ],
  ta: [
    'ஒரு நாள் சுற்றுலா',
    'மூணாறில் விடியல்',
    'கேரளா, இந்தியா',
    '4 மணி நேரம்',
    'வழிகாட்டியுடன் நடைப்பயணம்',
    'பயணிகள்',
    'ஒருவருக்கு',
    'பயணச்சீட்டுகளை முன்பதிவு செய்யவும்',
  ],
  de: [
    'Tagesausflug',
    'Munnar bei Sonnenaufgang',
    'Kerala, Indien',
    '4 Stunden',
    'Geführte Wanderung',
    'Gäste',
    'Pro Person',
    'Tickets jetzt reservieren',
  ],
  ar: [
    'رحلة نهارية',
    'الفجر في مونار',
    'كيرالا، الهند',
    '٤ ساعات',
    'جولة سيرًا مع مرشد',
    'عدد الزوار',
    'للشخص الواحد',
    'احجز تذاكرك الآن',
  ],
  hi: [
    'एक दिन की यात्रा',
    'मुन्नार की सुबह',
    'केरल, भारत',
    '4 घंटे',
    'गाइड के साथ पैदल यात्रा',
    'यात्रियों की संख्या',
    'प्रति व्यक्ति',
    'अपनी टिकटें बुक करें',
  ],
  ml: [
    'ഏകദിന യാത്ര',
    'മൂന്നാറിലെ പുലരി',
    'കേരളം, ഇന്ത്യ',
    '4 മണിക്കൂർ',
    'ഗൈഡിനൊപ്പം നടത്തം',
    'യാത്രക്കാരുടെ എണ്ണം',
    'ഒരാൾക്ക്',
    'ടിക്കറ്റുകൾ ബുക്ക് ചെയ്യുക',
  ],
  te: [
    'ఒక రోజు పర్యటన',
    'మున్నార్‌లో సూర్యోదయం',
    'కేరళ, భారతదేశం',
    '4 గంటలు',
    'గైడ్‌తో నడక',
    'ప్రయాణికుల సంఖ్య',
    'ఒక్కొక్కరికి',
    'టికెట్లు బుక్ చేయండి',
  ],
  kn: [
    'ಒಂದು ದಿನದ ಪ್ರವಾಸ',
    'ಮುನ್ನಾರ್‌ನಲ್ಲಿ ಸೂರ್ಯೋದಯ',
    'ಕೇರಳ, ಭಾರತ',
    '4 ಗಂಟೆಗಳು',
    'ಮಾರ್ಗದರ್ಶಿಯೊಂದಿಗೆ ನಡಿಗೆ',
    'ಪ್ರಯಾಣಿಕರ ಸಂಖ್ಯೆ',
    'ಒಬ್ಬರಿಗೆ',
    'ಟಿಕೆಟ್ ಕಾಯ್ದಿರಿಸಿ',
  ],
  fr: [
    'Excursion à la journée',
    'Munnar à l’aube',
    'Kerala, Inde',
    '4 heures',
    'Balade guidée',
    'Nombre de participants',
    'Par personne',
    'Réserver vos billets',
  ],
  es: [
    'Excursión de un día',
    'Amanecer en Munnar',
    'Kerala, India',
    '4 horas',
    'Paseo guiado',
    'Número de personas',
    'Por persona',
    'Reservar entradas',
  ],
  ja: [
    '日帰り旅行',
    'ムンナールの夜明け',
    'インド、ケーララ州',
    '4時間',
    'ガイド付き散策',
    '参加人数',
    'お一人様',
    'チケットを予約する',
  ],
  zh: [
    '一日游',
    '慕那尔的黎明',
    '印度喀拉拉邦',
    '4小时',
    '导游陪同徒步',
    '参加人数',
    '每人',
    '预订行程门票',
  ],
}

const view = `<svg aria-hidden="true" viewBox="0 0 600 360" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="sky" x2="0" y2="1">
      <stop stop-color="#ffdba9"/><stop offset=".64" stop-color="#fff0cb"/>
    </linearGradient>
    <path id="tree" d="M0 0l-9 25 5-2-11 23 8-3-13 25 17-3v14h6V65l17 3L7 43l8 3-11-23 5 2Z"/>
  </defs>
  <rect width="600" height="360" fill="url(#sky)"/>
  <circle fill="#ff9954" cx="381" cy="114" r="61"/>
  <path fill="#ecaf80" d="M0 173L55 114 80 128 124 109 183 145 239 125 283 152 336 118 396 150 466 97 500 108 572 63 600 92V360H0Z"/>
  <path fill="#7cae9d" d="M0 114L50 136 98 130 162 167 219 176 301 213 348 196 395 182 452 140 487 142 558 102 600 130V360H0Z"/>
  <path fill="#438781" d="M0 150Q92 170 133 191T301 225Q421 224 600 143V360H0Z"/>
  <path fill="#1c625d" d="M0 190Q68 194 183 240T404 265Q506 236 600 226V360H0Z"/>
  <path fill="#0b4645" d="M0 259Q123 304 270 290T600 191V360H0Z"/>
  <g fill="#073737">
    <path d="M0 247Q135 278 256 336T600 262V360H0Z"/>
    <use href="#tree" transform="translate(28 124) scale(2.3)"/>
    <use href="#tree" transform="translate(82 170) scale(1.7)"/>
    <use href="#tree" transform="translate(119 227) scale(1.1)"/>
    <use href="#tree" transform="translate(175 256) scale(.9)"/>
    <use href="#tree" transform="translate(511 239) scale(.9)"/>
    <use href="#tree" transform="translate(565 185) scale(1.6)"/>
  </g>
  <path fill="none" stroke="#154f4c" stroke-width="3" stroke-linecap="round" d="M208 70q11-2 16 8 5-10 16-8M245 47q8-2 12 6 4-8 12-6M176 48q6-1 10 5 3-6 10-5"/>
</svg>`

export function demo(lang = 'en', broken = true) {
  if (!Object.hasOwn(copy, lang)) lang = 'en'
  const [trip, title, place, duration, guide, guests, unit, book] = copy[lang]
  // The Malayalam variant demonstrates clipping of a wrapped second line.
  const constraint =
    lang === 'ml'
      ? 'width:195px;max-height:54px;overflow:hidden;'
      : 'width:108px;white-space:nowrap;overflow:hidden;'
  return `<!doctype html>
<html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · Canopy</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#eff4ee;color:#153c37;font:16px/1.55 system-ui,sans-serif;overflow-wrap:anywhere;padding:0 16px 28px}
header,main{max-width:880px;margin:auto}
header{display:flex;align-items:center;gap:9px;font-size:20px;font-weight:750;letter-spacing:-.5px;padding:20px 0}
header svg{flex:none;width:30px;height:30px}
main{display:grid;background:white;border-radius:18px;box-shadow:0 8px 26px #0b46450f}
main>img{object-fit:cover;width:100%;height:clamp(140px,45vw,232px);border-radius:18px 18px 0 0}
article{min-width:0;padding:clamp(18px,4vw,34px)}
small{font-size:14px;color:#18655b;font-weight:650}
h1{font:600 clamp(27px,4vw,38px)/1.35 Georgia,serif;letter-spacing:-.03em;margin:6px 0}
body:lang(hi),h1:lang(hi){font-family:"Noto Sans Devanagari","Nirmala UI",sans-serif;line-height:1.75;letter-spacing:normal}
p{margin:0;color:${broken ? '#b2bdb9' : '#4a635e'}}
ul{padding:0;display:flex;gap:8px;flex-wrap:wrap;list-style:none;margin:18px 0}
li{background:#edf5ee;border-radius:8px;padding:6px 10px;font-size:14px;min-width:0}
.row{border-top:1px solid #dde6e1;padding-top:16px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px}
.row>*{min-width:0}
input,button{font:inherit;border-radius:9px;max-width:100%;padding:10px 14px}
input{border:1px solid #697b76;background:white;color:inherit;width:86px}
button{border:0;background:#076156;color:white;font-weight:650;${broken ? constraint : ''}}
.price{display:grid;gap:1px}
bdi{font-size:21px}
footer{margin-top:18px}
@media(min-width:760px){
  body{padding:5vh 32px}
  main{grid-template-columns:42% minmax(0,1fr)}
  main>img{height:100%;min-height:320px;border-radius:18px 0 0 18px}
  [dir=rtl] main>img{border-radius:0 18px 18px 0}
}
</style>
</head>
<body>
<header lang="en"><svg aria-hidden="true" viewBox="0 0 32 32"><circle cx="22" cy="10" r="8" fill="#ff9856"/><path d="M0 27L11 4l11 23zm18 0l6-14 8 14z" fill="#076156"/></svg>Canopy</header>
<main><img alt="" src="data:image/svg+xml;base64,${Buffer.from(view).toString('base64')}">
<article>
<small>${trip}</small>
<h1>${title}</h1>
<p>${place}</p>
<ul><li>${duration}</li><li>${guide}</li></ul>
<div class="row">
${broken ? `<span>${guests}</span>` : `<label for="guests">${guests}</label>`}
<input type="number" id="guests" min="1" max="8" value="2">
</div>
<footer class="row">
<div class="price"><small>${unit}</small><bdi dir="ltr">₹850</bdi></div>
<button type="button" id="book">${book}</button>
</footer>
</article>
</main>
</body>
</html>`
}
