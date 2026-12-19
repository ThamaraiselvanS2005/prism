// Labelled English actions in non-English interfaces. Keep the final set
// separate from regression examples. Each case tests an entire control.
import { chromium } from 'playwright'
import { browserPath } from '../browser.mjs'
import { languageSignals } from '../localization.mjs'
import { fileURLToPath } from 'node:url'

const controls = [
  'Save and return to dashboard',
  'Proceed to secure checkout',
  'Continue with your order',
  'Review your payment details',
  'Update your account settings',
  'Return to previous page',
  'View all notifications',
  'Manage your subscription',
  'Complete your purchase',
  'Continue to shipping details',
  'Download your monthly statement',
  'Confirm your email address',
  'Change your delivery address',
  'Create a new project',
  'Invite another team member',
]
const translated = [
  'Speichern und zum Dashboard zurückkehren',
  'Weiter zur sicheren Kasse',
  'Bestellung fortsetzen',
  'Zahlungsdetails prüfen',
  'Kontoeinstellungen aktualisieren',
  'Zurück zur vorherigen Seite',
  'Alle Benachrichtigungen anzeigen',
  'Abonnement verwalten',
  'Kauf abschließen',
  'Weiter zum Versand',
  'Monatsauszug herunterladen',
  'E-Mail-Adresse bestätigen',
  'Lieferadresse ändern',
  'Neues Projekt erstellen',
  'Weiteres Teammitglied einladen',
]

const evaluation = [
  ['ta', 'Save your preferred delivery window', true],
  ['ar', 'Review the selected itinerary', true],
  ['fr', 'Send a separate receipt', true],
  ['de', 'Change my accessibility preferences', true],
  ['hi', 'Open the archived records', true],
  ['es', 'Show all pending transactions', true],
  ['de', 'Cancel this recurring transfer', true],
  ['ar', 'Edit the emergency contact', true],
  ['ml', 'Reserve your preferred seat', true],
  ['ja', 'Download this tax certificate', true],
  ['ta', 'உங்கள் கட்டண விவரங்களைச் சரிபார்க்கவும்', false],
  ['ar', 'متابعة الدفع', false],
  ['fr', 'Afficher les documents', false],
  ['de', 'Save the Children', false],
  ['de', 'Microsoft Visual Studio', false],
  ['de', 'Go to Berlin GmbH', false],
  ['de', 'Open Source Initiative', false],
  ['de', 'Download für Windows', false],
  ['ja', 'Apple Pay', false],
  ['de', 'Review your profile.json', false],
  ['ta', 'Mail an team@example.org', false],
  ['hi', 'JavaScript and Python', false],
  ['ar', 'إعدادات الحساب', false],
  ['de', 'Save and return to dashboard', false, 'lang="en-GB"'],
  ['de', 'Proceed to secure checkout', false, 'translate="no"'],
]
// Additional evaluation after the action grammar was frozen. The first
// evaluation set informed the rule for unfamiliar imperative verbs.
const finalEvaluation = [
  ['de', 'Track your parcel delivery', true],
  ['de', 'Compare your shortlisted products', true],
  ['ta', 'View my recent invoices', true],
  ['ta', 'Schedule your next appointment', true],
  ['ar', 'Review the shipment details', true],
  ['ml', 'Verify this phone number', true],
  ['es', 'Browse our latest offers', true],
  ['fr', 'Download boarding pass', true],
  ['ja', 'Create another workspace', true],
  ['zh', 'Resend verification code', true],
  ['de', 'Mein Paket verfolgen', false],
  ['ta', 'உங்கள் கணக்கை உருவாக்கவும்', false],
  ['ar', 'إلغاء حجز الغرفة', false],
  ['fr', 'Suivre votre colis', false],
  ['de', 'Update auf Version 10', false],
  ['de', 'Google Cloud Console', false],
  ['es', 'Node.js', false],
  ['de', 'Continue with your order', false, 'class="notranslate"'],
  ['de', 'View my recent invoices', false, 'lang="en"'],
  ['hi', 'Save my notes.txt', false],
]
export async function evaluateLabels(page) {
  const result = {}
  for (const [key, rows] of Object.entries({
    regression: [...controls.map((x) => ['de', x, true]), ...translated.map((x) => ['de', x, false])],
    evaluation,
    finalEvaluation,
    independentCheck: [
      ['de', 'Print shipping label', true],
      ['ta', 'Review your scheduled deliveries', true],
      ['ar', 'Request a replacement card', true],
      ['hi', 'Upload supporting documents', true],
      ['de', 'Continue to identity verification', true],
      ['de', 'Select an arrival date', true],
      ['fr', 'Check the delivery status', true],
      ['de', 'Unlock your saved drafts', true],
      ['de', 'Reopen recent invoice', true],
      ['es', 'View the reservation summary', true],
      ['de', 'Open Office', false],
      ['es', 'Microsoft Teams', false],
      ['fr', 'PayPal', false],
      ['de', 'Google Shopping', false],
      ['de', 'Zur Zahlung', false],
      ['de', 'Frage an den Support', false],
      ['ar', 'تحميل المستندات', false],
      ['hi', 'अपना खाता खोलें', false],
      ['ta', 'விவரங்களைச் சரிபார்க்கவும்', false],
      ['de', 'View your scheduled deliveries', false, 'translate="no"'],
    ],
  })) {
    const report = { TP: 0, TN: 0, FP: 0, FN: 0, duplicates: 0, misses: [] }
    await page.setContent(
      '<html lang="de"><title>Example</title><main>' +
        rows
          .map(
            ([lang, text, _, attr], i) =>
              '<section lang="' +
              lang +
              '"><button id="case' +
              i +
              '" ' +
              (attr || '') +
              '>' +
              text +
              '</button></section>',
          )
          .join('') +
        '</main></html>',
    )
    const signals = await page.evaluate(languageSignals)
    const found = await page.evaluate(
      (rows) =>
        rows
          .filter(([, rule]) => rule === 'english-candidate')
          .map(([index]) => document.querySelectorAll('*')[index].id),
      signals,
    )
    const unique = new Set(found)
    report.duplicates = found.length - unique.size
    rows.forEach(([, label, expected], i) => {
      const seen = unique.has('case' + i)
      if (seen !== expected) report.misses.push({ label, expected })
      report[expected ? (seen ? 'TP' : 'FN') : seen ? 'FP' : 'TN']++
    })
    report.precision = report.TP + report.FP ? report.TP / (report.TP + report.FP) : null
    report.recall = report.TP / (report.TP + report.FN)
    result[key] = report
  }
  return result
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const b = await chromium.launch({ executablePath: browserPath() })
  try {
    const result = await evaluateLabels(await b.newPage({ offline: true }))
    console.log(JSON.stringify(result, null, 2))
    if (result.regression.misses.length || result.regression.duplicates) process.exitCode = 1
  } finally {
    await b.close()
  }
}
