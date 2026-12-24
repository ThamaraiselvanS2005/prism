// GitHub supplies INPUT_* to JavaScript actions. Never interpolate paths into a shell.
import { realpathSync, statSync } from 'node:fs'
import { isAbsolute, relative, resolve, sep } from 'node:path'

function dictionary(root, input) {
  if (!input || isAbsolute(input) || !/\.json$/i.test(input)) throw Error()
  const file = realpathSync(resolve(root, input))
  const path = relative(root, file)
  if (isAbsolute(path) || path === '..' || path.startsWith('..' + sep) ||
      !/\.json$/i.test(path) || !statSync(file).isFile()) throw Error()
  return file
}

try {
  const root = realpathSync(process.env.GITHUB_WORKSPACE)
  const strict = process.env.INPUT_STRICT ?? 'false'
  const failPlaceholders = process.env.INPUT_FAIL_PLACEHOLDERS ?? 'false'
  if (![strict, failPlaceholders].every(value => ['true', 'false'].includes(value))) throw Error()
  const source = dictionary(root, process.env.INPUT_SOURCE)
  const translation = dictionary(root, process.env.INPUT_TRANSLATION)
  process.argv = [process.execPath, process.argv[1], source, translation]
  const oldSource = process.env.INPUT_BASELINE_SOURCE
  const oldTranslation = process.env.INPUT_BASELINE_TRANSLATION
  if (oldSource || oldTranslation) {
    process.argv.push('--baseline', dictionary(root, oldSource), dictionary(root, oldTranslation))
  }
  if (strict === 'true') process.argv.push('--strict')
  if (failPlaceholders === 'true') process.argv.push('--fail-placeholders')
  await import('./check-translations.mjs')
} catch {
  console.error('Check the repository-relative JSON files and the true/false action inputs.')
  process.exitCode = 2
}
