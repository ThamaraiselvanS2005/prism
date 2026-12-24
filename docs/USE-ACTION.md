# Check a translation in a pull request

Prism compares two JSON files in your checkout. Missing or empty translations fail the check. A changed placeholder prompts review. For projects using placeholders, set `fail_placeholders: 'true'` under `with` to block changed placeholders while keeping identical phrases advisory. The pinned example predates this option, so use a reviewed revision containing the new input. Set strict to 'true' to make review findings fail too. The summary shows counts without the strings or their keys.

## Try the example in Prism

The [consumer test](../.github/workflows/translation-example.yml) runs the action against two Tamil examples. The corrected translation must pass. The deliberately incomplete file must fail. It uses the local action from the same checkout.

## Add it to a different project

1. Copy [translations.yml](../examples/translations.yml) to `.github/workflows/translations.yml` in your repository. It pins Prism to [the reviewed action revision](https://github.com/ThamaraiselvanS2005/prism/commit/c108477bdb681d2597acebec7eea1f22c0831091).
2. Change the source and translation paths to match your files. If the folder differs, update the paths filter too. For a first trial, use [English](../examples/catalog/en.json) and [Tamil](../examples/catalog/ta.json) in `locales/`.
3. Open a pull request adding the workflow. Expect zero findings with those samples. In a follow-up commit, replace the Tamil content with [the incomplete sample](../examples/catalog/incomplete.json). Expect three findings, two blocking. Restore the corrected sample before merging.
4. After merging, you can run the check manually from Actions. To share a problem, [report a mismatch](https://github.com/ThamaraiselvanS2005/prism/issues/new?template=catalog.md) using invented strings.

The workflow skips unrelated pull requests. If you require this check on every PR, remove the paths filter.

No npm install, browser, API key or additional checkout step is needed. Use repository-relative paths to regular UTF-8 JSON files up to 1 MiB. Keep secrets out of translation files. The action runs on your runner. Use the [offline CLI](TRANSLATION-CI.md) when files must remain on your computer or you want to avoid hosted runner minutes.

An exit code of 1 means a blocking difference. Exit 2 means a configuration, file or parsing problem. To find exact keys, run the CLI with --keys locally and keep that output private. Check terminology, plural forms and rendered layout separately.
