// Import this from an authorized Playwright test after choosing the application
// state and locale. Only use invented content. No navigation or login here.
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { snapshot } from '../scripts/snapshot.mjs'
import { scanSnapshot, saveReports } from '../scripts/audit.mjs'
import { verifyReplay } from '../scripts/fidelity.mjs'

export async function captureView(
  page,
  { ready, lang, authorized, syntheticChoices = false, syntheticImages = false },
) {
  if (authorized !== true) throw Error('Confirm permission for this synthetic page first.')
  await page.locator(ready).first().waitFor({ state: 'visible', timeout: 15000 })
  const options = { lang, authorized, syntheticChoices, syntheticImages }
  const comparison = await verifyReplay(page, options)
  const html = await snapshot(page, options)
  const report = await scanSnapshot(html, {
    ...page.viewportSize(),
    lang,
    authorized,
    settings: { scale: 200, keyboard: true, fontLimit: 16 },
  })
  await mkdir('reports', { recursive: true, mode: 0o700 })
  const parent = await mkdtemp(join('reports', 'capture-'))
  await writeFile(join(parent, 'view.html'), html, { flag: 'wx', mode: 0o600 })
  const folder = await saveReports(report, { parent, privateSummary: true })
  return { comparison, folder, status: report.runs.map((r) => r.status) }
}
