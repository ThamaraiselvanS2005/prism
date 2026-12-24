# Check a translation in a pull request

Prism compares two JSON files in your checkout. Missing or empty translations fail the check. A changed placeholder prompts review. Set strict to 'true' to make review findings fail too. The summary shows counts without the strings or their keys.

## Try the example in Prism

The [consumer test](../.github/workflows/translation-example.yml) runs the action against two Tamil examples. The corrected translation must pass. The deliberately incomplete file must fail. It uses the local action from the same checkout.

## Add it to a different project

Save this as .github/workflows/translations.yml in the consuming repository. Adjust the paths and replace REVIEWED_SHA with the full SHA of a reviewed Prism commit that contains action.yml. A release from before this action was added will not work.

```yaml
name: Translation check
on: [pull_request]
permissions:
  contents: read
jobs:
  translations:
    runs-on: ubuntu-latest
    timeout-minutes: 5
    steps:
      - uses: actions/checkout@v6
        with:
          persist-credentials: false
      - uses: ThamaraiselvanS2005/prism@REVIEWED_SHA
        with:
          source: locales/en.json
          translation: locales/ta.json
          strict: 'false'
```

No npm install, browser, API key or additional checkout step is needed. Use repository-relative paths to regular UTF-8 JSON files up to 1 MiB. Keep secrets out of translation files. The action runs on your runner. Use the [offline CLI](TRANSLATION-CI.md) when files must remain on your computer or you want to avoid hosted runner minutes.

An exit code of 1 means a blocking difference. Exit 2 means a configuration, file or parsing problem. To find exact keys, run the CLI with --keys locally and keep that output private. Check terminology, plural forms and rendered layout separately.
