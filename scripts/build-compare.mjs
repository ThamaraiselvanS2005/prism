import { readFile, writeFile, mkdir } from 'node:fs/promises'
const read = async (file) => (await readFile(file, 'utf8')).replaceAll('\r\n', '\n')
async function output(file, content) {
  if (process.argv.includes('--check')) {
    if ((await read(file)) !== content) throw Error('Rebuild stale file: ' + file)
  } else await writeFile(file, content)
}
const reports = []
for (const file of ['before', 'after']) {
  const r = JSON.parse(await read('examples/' + file + '.json'))
  if (
    r.runs.length !== 4 ||
    !r.runs.every(
      (run) =>
        ['lab', 'lab-fixed'].includes(run.source) && run.scenario === 'store' && !run.screenshot,
    )
  )
    throw Error('Expected bundled store examples')
  reports.push({
    version: r.version,
    planned: r.planned,
    cancelled: r.cancelled,
    runs: r.runs.map(
      ({
        lang,
        width,
        height,
        variant,
        failed,
        language,
        settings,
        scenario,
        source,
        status,
        warnings,
        structure,
        focusOrder,
        keyboardNotes,
        issues,
      }) => ({
        lang,
        width,
        height,
        variant,
        failed,
        language,
        settings,
        scenario,
        source,
        status,
        warnings,
        structure: { controls: structure.controls },
        focusOrder: focusOrder.map(({ direction, selector }) => ({ direction, selector })),
        keyboardNotes,
        issues: issues.map(({ rule, category, selector, severity, confidence }) => ({
          rule,
          category,
          selector,
          severity,
          confidence,
        })),
      }),
    ),
  })
}
const data = 'const PrismSamples=' + JSON.stringify(reports).replaceAll('<', '\\u003c') + ';\n'
await output('public/comparison-data.js', data)
let html = await read('public/compare.html')
const scripts = []
for (const name of ['compare', 'comparison-data', 'comparison-ui']) {
  scripts.push(await read('public/' + name + '.js'))
  html = html.replace('<script defer src="' + name + '.js"></script>', '')
}
const css = await read('public/compare.css')
const csp =
  "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; connect-src 'none'"
html = html
  .replace(
    '<link rel="stylesheet" href="compare.css">',
    () =>
      '<meta http-equiv="Content-Security-Policy" content="' + csp + '"><style>' + css + '</style>',
  )
  .replace('</body>', () => scripts.map((s) => '<script>' + s + '</script>').join('') + '</body>')
await mkdir('dist', { recursive: true })
await output('dist/Prism-Compare.html', html)
