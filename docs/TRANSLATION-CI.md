# Check translations in a build

Use Node.js 22 or newer from the repository root. No browser, npm install, service or login is needed for this command.

```sh
node scripts/check-translations.mjs examples/en.json examples/de.json
```

**The example deliberately exits 1.** Six source strings produce three findings. The empty checkout label blocks the build. The changed name placeholder and identical save phrase need review. In a copy of the German file, set checkout to "Weiter zur Kasse", guest to "Hallo {{name}}" and save to "Änderungen speichern". Rerun with your copy as the second argument and expect zero findings.

## Python numeric fields

Prism compares simple named fields such as `{amount:,.2f}` and `{count:04d}`. It checks the name, format and number of occurrences. Named fields can move within the translation. Doubled braces in `{{amount:,.2f}}` represent literal text.

This check covers ASCII identifiers with an optional sign, width, comma or underscore grouping and precision, followed by `d`, `f`, `e`, `E`, `g`, `G` or `%`. Review nested format expressions such as `{amount:{precision}f}` manually.

## Use with your app

Run `node scripts/check-translations.mjs path/to/en.json path/to/de.json`. The first file defines expected structure. Both must be UTF-8 JSON objects, at most 1 MiB each. Duplicate keys, oversized files, invalid input and unreadable files exit 2 and write an error to stderr. Use repository-owned regular files.

| Exit | Meaning |
| --- | --- |
| 0 | No blocking differences under the selected policy, or a completed comparison with `--report-only`. |
| 1 | Missing, extra, empty or mistyped entries, or any finding in strict mode. |
| 2 | The comparison did not complete. Check syntax, limits and paths. |

For a trial run, add `--report-only` to the CLI command. A completed comparison exits 0 even when the report includes blocking findings. Invalid arguments, missing files and malformed dictionaries still exit 2.

```sh
node scripts/check-translations.mjs examples/en.json examples/de.json --report-only
```

The example still reports one blocking finding and two reviews. With `--strict` or `--fail-placeholders`, the same rules determine the blocking count. With `--baseline`, inspect `newBlocking` for new gaps. The flag changes only the exit code for a completed comparison.

Use `--fail-placeholders` to block placeholder differences without blocking other review findings. For example, deleting an anonymous `{}` from a message now triggers review, while doubled braces `{{}}` are treated as literal. Counts are compared. Prism cannot infer the intended meaning of two unnamed arguments or validate every formatting language. The review count includes review items promoted to blocking. With both flags, strict mode takes precedence.

Ruby-style named fields such as `%<item>s` and `%<amount>.2f` can change order. Prism checks each occurrence, including the format, so translating `%<amount>s + %<amount>s` as `%<amount>s` needs review. Names can contain ASCII letters, digits, underscores, dots and hyphens. The supported conversions are `s`, `d`, `f`, `i` and `u`, with an optional `-`, `+` or `0` flag, numeric width and precision. In `%%<amount>s` the doubled percent sign makes the field literal.

The JSON summary on stdout groups findings by reason. Add `--strict` to block on review findings, including placeholders, plural variants, identical phrases and possible raw keys. Locale-specific plurals and brands may be intentional. Review complex ICU messages and actual language quality manually. A clean check says nothing about rendered width.

Use `--keys` only for local diagnosis. It adds key paths that can reveal private information. Neither mode emits the translated values. Keep dictionaries and reports out of public issue attachments.

## GitHub Actions

[Use the pinned translation action](USE-ACTION.md) for a single check. The following example is for projects that need the CLI files available to subsequent steps.

For a project with translations in `locales/`, copy this workflow to `.github/workflows/translations.yml`. Review the pinned Prism revision before running. The checker needs the two source files and package metadata listed in sparse-checkout. No npm registry or browser downloads are required.

```yaml
name: Translation review
on: [pull_request]
permissions:
  contents: read
jobs:
  translations:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v6
        with:
          persist-credentials: false
      - uses: actions/checkout@v6
        with:
          repository: ThamaraiselvanS2005/prism
          ref: c108477bdb681d2597acebec7eea1f22c0831091
          path: .prism-tool
          persist-credentials: false
          sparse-checkout-cone-mode: false
          sparse-checkout: |
            /scripts/check-translations.mjs
            /public/catalog.js
            /package.json
      - uses: actions/setup-node@v6
        with:
          node-version: 24
      - run: node .prism-tool/scripts/check-translations.mjs locales/en.json locales/de.json
```

## Help verify a language

Try one pair of invented strings from a language you use. If the checker produces a misleading result, [open an issue](https://github.com/ThamaraiselvanS2005/prism/issues/new) with the two synthetic entries, expected result, actual reason and Node version. Please omit company text, real names and private paths.

## Reproduce an independent compatibility check

Using the [Excalidraw locale snapshot](https://github.com/excalidraw/excalidraw/tree/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/locales), compare en.json with de-DE.json, fr-FR.json and ta-IN.json. In our local check each pair had 694 non-empty English strings, 53 missing keys and 5 extra keys. Tamil also had 177 empty translations and German had one identical phrase for review. All three returned 1. These are file differences, not verified upstream bugs or evidence of upstream use.

[Share a reproducible mismatch](https://github.com/ThamaraiselvanS2005/prism/issues/new?template=catalog.md) with two synthetic entries and the result you expected. No private files needed.

## Introduce checks when older translations are incomplete

Compare the proposed source and target with the same pair from a trusted base commit. Use Node 22 or newer.

```sh
node scripts/check-translations.mjs proposed/en.json proposed/fr.json --baseline base/en.json base/fr.json
```

Exit 0 allows existing findings and fixes. Exit 1 means at least one new blocking path and reason. Exit 2 still means invalid input or configuration. An unchanged missing key passes. Fixing one key while losing another fails, even when totals match. Both pairs use the same flag policy.

The summary retains the current total in `blocking`. In baseline mode it also reports `baselineBlocking`, `newBlocking` and `resolvedBlocking`. Locally, `--keys` adds `newItems` alongside the full `items`. An issue that changes wording at the same path with the same reason counts as existing. A changed reason counts as a resolution plus a new finding. Removing a key from both files is invisible to parity checks. Keep tests for keys used by your application.

Use the PR base SHA each time so fixes stay fixed. Keep running the full comparison periodically. Use the full check for a new locale with no baseline.
