# Check translation files in a real project

[Try the offline-capable sample](https://thamaraiselvans2005.github.io/prism/#catalog-demo). Look for a missing amount placeholder, a missing cancel action and an empty greeting. Choose your own two local files and select **Compare files** to replace the sample results.

## Reuse without installing Prism

From a reviewed checkout of main copy these three files to the same paths under a new `tools/prism/` folder in your project. Preserve the MIT license.

- [scripts/catalog.mjs](../scripts/catalog.mjs)
- [public/catalog.js](../public/catalog.js)
- [LICENSE](../LICENSE)

If your project sets `"type": "module"`, put a package.json containing `{"type":"commonjs"}` inside tools/prism. The CLI is an ES module. The shared browser checker is CommonJS under Node.

Run with Node 22 or later. Replace the two paths with your locale files.

```sh
node tools/prism/scripts/catalog.mjs locales/en.json locales/ta.json
```

For an existing GitHub Actions job with the repository checked out and Node configured, add this step. It needs no secrets, extra actions, dependencies or network access.

```yaml
- name: Check Tamil strings
  run: node tools/prism/scripts/catalog.mjs locales/en.json locales/ta.json
```

| Exit | Meaning |
| --- | --- |
| 0 | No blocking findings. Review any warnings. |
| 1 | Missing key, empty translation or type mismatch. With `--strict`, any finding fails. |
| 2 | Check could not run. Check arguments, readability, UTF-8, duplicate keys and limits. |

Use `--keys` locally for the first 250 key paths. The default prints aggregate counts only. Key names may contain confidential details. Keep untrusted paths and file contents out of public logs.

Start in reporting mode on projects with intentional fallback languages. A missing key can be intentional. Extra keys, locale-specific plural differences, raw keys, placeholder changes and identical phrases need human review. Strict mode is suitable only after reviewing these rules. This is a structural check, not an ICU parser or a translation quality score.

Each input must be a UTF-8 JSON object of at most 1 MiB, 10,000 entries and 25 levels with keys up to 512 characters. Supply regular files only.

## Reproduce an independent compatibility check

Using the [Excalidraw locale snapshot](https://github.com/excalidraw/excalidraw/tree/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/locales), compare en.json with de-DE.json, fr-FR.json and ta-IN.json. In our local check each pair had 694 non-empty English strings, 53 missing keys and 5 extra keys. Tamil also had 177 empty translations and German had one identical phrase for review. All three returned 1. These are file differences, not verified upstream bugs or evidence of upstream use.

[Share a reproducible mismatch](https://github.com/ThamaraiselvanS2005/prism/issues/new?template=catalog.md) with two synthetic entries and the result you expected. No private files needed.
