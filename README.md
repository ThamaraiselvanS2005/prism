[![Prism — Test your UI across languages. At 200% text size, a single line clips the checkout label while wrapping shows it in full. Open the interactive demo.](docs/prism-spectrum-e53c37fe.webp)](https://thamaraiselvans2005.github.io/prism/)

# Prism · local accessibility and translation testing

[Build a translation workflow](https://thamaraiselvans2005.github.io/prism/start.html) · [Choose a first contribution by skill](https://thamaraiselvans2005.github.io/prism/start.html#help)

[![Windows and Linux checks](https://github.com/ThamaraiselvanS2005/prism/actions/workflows/test.yml/badge.svg?branch=main)](https://github.com/ThamaraiselvanS2005/prism/actions/workflows/test.yml) · [Test evidence](TEST_RESULTS.md) · [Known limitations](KNOWN_ISSUES.md) · [Find a first contribution](CONTRIBUTING.md#choose-a-first-contribution)

Find the checkout label that gets cut off at 200% text size. Compare keyboard paths and accessibility findings before and after a change. Prism runs on your computer using Playwright and axe-core.

**[Try the checkout in five languages](https://thamaraiselvans2005.github.io/prism/)** · [Download the public beta](https://github.com/ThamaraiselvanS2005/prism/releases/tag/v0.5.0-beta.2) · [First scan](START-HERE.md) · [Help test Prism](CONTRIBUTING.md)

**Check translations without installing a browser.** [Try three sample findings](https://thamaraiselvans2005.github.io/prism/#catalog-demo) or run the same checks locally with Node 22+ from a checkout of main. No npm install, account or API key needed.

```sh
node scripts/check-translations.mjs examples/catalog/en.json examples/catalog/incomplete.json --keys
node scripts/check-translations.mjs examples/catalog/en.json examples/catalog/ta.json --strict
```

The first command deliberately exits 1 for a missing key and a blank message. The second exits 0. [Add the GitHub Action](docs/USE-ACTION.md) · [Use the offline CLI](docs/TRANSLATION-CI.md) · [Report an incorrect finding](https://github.com/ThamaraiselvanS2005/prism/issues/new?template=catalog.md)

### Install Prism on a phone or computer

Open [Prism](https://thamaraiselvans2005.github.io/prism/) online and wait for **Ready offline**. Choose **Install Prism** if offered, or use **Add to Home screen** in Android Chrome or the Share menu in iPhone Safari. Open the Prism icon for a standalone window. **Full screen** is available in supporting browsers.

Turn on airplane mode and reopen Prism. Try the five checkout labels or compare two local translation JSON files (up to 1 MiB each). The app caches only its page, manifest and icons. Files stay on your device. It does not translate websites. **Live website scans still require the desktop setup below.** To pick up an update, open Prism online, close all Prism windows and tabs, then reopen.

<details>
<summary><strong>Try it right here. Did fixing the button remove the warning?</strong></summary>

[![Tamil checkout at 200% in the demonstration. A single line hides the end of the label. Wrapping restores the complete action.](docs/checkout-lab.png)](https://thamaraiselvans2005.github.io/prism/#lang=ta&scale=200&width=232)

Both versions below lose the warning. Only one checkout still works.

| Change | Clipping warning | What to verify |
| --- | --- | --- |
| Let the label wrap | Gone | Read the last word. Tab to the button. |
| Remove the button | Gone | The customer lost the way to pay. |

On the main branch, open **dist/Prism-Compare.html** from an extracted copy and choose **Simulate missing button**. The counts stay the same as the corrected shop. The comparison asks for review because the control count and keyboard path changed.

</details>

## Choose a starting point

| Goal | Start here |
| --- | --- |
| Explore clipping | [Open a Tamil example](https://thamaraiselvans2005.github.io/prism/#lang=ta&scale=200&width=232) and change the size. Only built-in text is used. For offline use, open **docs/index.html** from the [main ZIP](https://github.com/ThamaraiselvanS2005/prism/archive/refs/heads/main.zip). |
| Compare two reports | [Download the offline beta.2 HTML](https://github.com/ThamaraiselvanS2005/prism/releases/download/v0.5.0-beta.2/Prism-Compare.html) and open it in a recent desktop Chromium browser. Reverse the bundled pair to reveal 19 occurrences, including 10 in Tamil. No Node installation needed. |
| Check a page you control | [Set up the local scanner](SETUP.md) with Node 22+ and Chromium. Start with one language and one viewport. Review captured content before trusting results. |
| Automate review | [Compare two matching exports](COMPARE.md) using Node. Exit 0 means no new findings under the checked conditions. An incomplete comparison needs review. |

**Version note.** The published beta.2 and main use the 0.5.0 report format. The missing-button simulation and additional checks for changes in controls and keyboard paths are on main only. In beta.2, manually compare the controls even when the result appears clean.

[27-second walkthrough](docs/Prism-Demo.mp4) · [Transcript](docs/TRANSCRIPT.md) · [Sample JSON](docs/Prism-Report.json) · [Test evidence](TEST_RESULTS.md) · [Report a mismatch](https://github.com/ThamaraiselvanS2005/prism/issues/new?template=bug.md)

**Public beta.** Website mode does not run page scripts. Check the screenshot before interpreting results. If it only shows a loading message, the dashboard has not been tested. See [rendered snapshots](docs/SNAPSHOTS.md).

## Check translations in CI without installing a browser

With Node.js 22+, run `node scripts/check-translations.mjs examples/en.json examples/de.json` from the main branch. Expect exit 1 for one empty translation and two additional warnings. [Try the fix and use the GitHub Actions example](docs/TRANSLATION-CI.md).

Prism is MIT-licensed. Local checks have no monthly scan quota and require no credit card or account. Desktop website scans require Node.js 22+ and a compatible Chromium browser.

## Try a translation check without a website

In **Compare translation files**, choose the English and German examples above. The files stay in the tab. For a smaller test, save these two lines as separate JSON files, source first.

```json
{"cart":{"pay":"Pay {amount}"},"cart › pay":"Pay now"}
```

```json
{"cart":{"pay":"Bezahlen"}}
```

Look for two findings. The nested path `cart › pay` lost its placeholder. The quoted key `"cart › pay"` is a single missing key. Fixing one leaves the other unresolved. Quoted paths are available on the development branch after the public beta.

## Start on Windows

Install Node.js 22 or newer with npm. Extract the whole ZIP. Double-click **Setup-Prism.bat** once, run **Verify-Prism.bat** and wait for seven checks to pass, then use **Start-Prism.bat** each time. The server opens your default browser. If needed, paste the printed URL into Brave. **Check-System.bat** tests dependencies and offline Chromium. See [setup and troubleshooting](SETUP.md). If Windows blocks a launcher, keep Windows protection enabled and use the manual instructions below. One Windows installation passed the seven sample checks via Brave after the Chromium checks failed.

### Manual setup

Run these commands from the folder containing package.json. The first two need internet access on a fresh machine.

```sh
npm ci --ignore-scripts
npx playwright install chromium
node browser.mjs
node scripts/self-test.mjs
npm start
```

Open [the local workspace](http://127.0.0.1:4177). Stop with Ctrl+C. Open the downloaded HTML report directly to explore saved evidence without installation. Running a new scan requires the local service.

## Reproduce a regression in two minutes

1. Choose **Use example settings**. This resets the form and selects Shop & cart with issues, English, Tamil and Mobile.
2. Check **200%** text, **Include original for comparison** and **Trace keyboard focus**. Leave expansion and spacing off. Run four scans.
3. In **Changes**, open the new English clipping finding. Compare the checkout button at 100% and 200%. In Tamil the button is already clipped in the original. Look for selector #action.
4. In **Screens**, expand Focus order and select a step. Check the corresponding control on the static screenshot. Verify focus appearance separately in a live application.
5. Choose New test, change With issues to Corrected and rerun. Inspect the actual words, including the last character. Zero findings still requires human review.

## Choose a source

| Source | How it works | What to verify |
|---|---|---|
| Examples | Travel booking in 12 languages and four dynamic pages in five languages, each with broken and corrected variants | These are controlled fixtures. Their results do not predict other sites. |
| Website | Authorized public HTTPS, validated IPv4 destinations, same-origin resources and up to three same-origin redirects | Page scripts and external assets are blocked. Review screenshots, missing resources and language. |
| HTML file | A single rendered, self-contained UTF-8 snapshot up to 1 MiB. Network and scripts blocked | Export final content after loading. Verify fonts, images and CSS. See [the snapshot workflow](docs/SNAPSHOTS.md). |
| Compare translation files | Independent local check of two JSON dictionaries in the current tab | Missing, empty or extra keys, type and placeholder differences, plural hints and identical phrases. Try [English](examples/en.json) and [German](examples/de.json). |

For a site you control, replace the example domain in https://example.org/{lang}/ with your own. Prism substitutes en, ta, de, ar, hi, ml, te, kn, fr, es, ja or zh. Without the token it requests the same page with different Accept-Language headers. The site decides which content to return. Travel covers English, Tamil, German, Arabic, Hindi, Malayalam, Telugu, Kannada, French, Spanish, Japanese and Chinese. The first five also support the dynamic examples.

## Interpret the evidence

- **Completed** means the selected analysis ran without a detected rendering problem. It does not guarantee complete content. **Completed with limitations** and **Partially rendered** identify restrictions or missing resources. **Unsupported page** and **Failed** do not count as successful rule checks. Cancellation retains completed scans.
- Unique issues group category, rule and selector across runs. Occurrences count each matching instance. Rule counts include repeated runs and partial pages. A rule can implicate several elements. A disappearing warning can mean that content moved or went missing.
- Text expansion repeats grapheme clusters. It cannot translate meaning. Text scaling differs from page zoom. A browser viewport does not reproduce a physical device. Verify RTL, fonts, reading order, input, keyboard interaction and assistive technology manually.
- HTML and JSON exports can omit screenshots. CSV lists findings and scan information without images. Check URLs, selectors, text and screenshots before sharing. Keep sensitive or authenticated pages out of Prism. See [security](SECURITY.md).

### Check for clipped letter marks (main branch)

A wrapped label can fit horizontally and still lose a vowel mark above or below the text. Prism compares the estimated ink on the first and last lines of simple labels with the clipping edges of the label and its ancestors. For a single visual run with normal spacing and matching browser and canvas widths, it also checks the left and right edges. Try adding inline padding to protect overhanging glyphs. Treat `glyph-clip` as a prompt to inspect the screenshot. Try `line-height: 1.5`, more vertical padding or relaxing the overflow rule, then check the same text and font again. Complex formatting and incompatible font metrics can prevent an estimate.

After setup, run `node scripts/ink-check.mjs` to compare normal and tight spacing on the bundled Tamil checkout offline. Each rendered font set has a local `reports/ink-*/` directory. Compare the current PNGs with the first-run `*-baseline.png` files. The diagnostic records actual font names in `metrics.json` for local review only. Keep those details private when sharing results.

## Share or clear results

Choose **Private summary for all exports** to remove screenshots, selectors, page paths and detailed evidence. This limits follow-up investigation. Review every file before sharing. Quick guide → Clear session resets inputs and removes the current report. Delete downloads separately.

![Setup screen](docs/setup.png)
![Tamil checkout finding](docs/results.png)
![Original and adjusted screens](docs/compare.png)

## Verify an installation or a capture

After editing the checkout page, icons, manifest or `public/catalog.js`, run `node scripts/sync-pwa.mjs` to refresh the embedded checker and cache version. Run `node --test tests/pwa.test.mjs` after browser setup to verify offline reloads under the GitHub Pages subpath.

Run **npm run self-test** for a seven-step installation check using the bundled checkout. Run **npm run fidelity** to compare the live local setup page with a snapshot at three sizes. See [capture instructions](docs/SNAPSHOTS.md) before using your own synthetic view. Run **npm run endurance** for 20 batches including five cancellations. Linux additionally samples remaining child processes.

## Develop

After setup use `npm run demo` for a terminal example. Try [a developer-owned page and CI](docs/SNAPSHOTS.md). Use [the acceptance checklist](RELEASE_CHECKLIST.md) before release. Chromium on Linux was tested. Other desktop systems and actual phones need verification.

Run **npm test** for the automated suite and **npm run matrix** for additional checks. See [test evidence](TEST_RESULTS.md), [architecture](docs/ARCHITECTURE.md), [limits](KNOWN_ISSUES.md), [contributing](CONTRIBUTING.md), [release notes](CHANGELOG.md) and [roadmap](ROADMAP.md). Prism is a working title. The MIT license covers project code. Dependencies retain their own licenses.

## Test your own product

Use **Website** for an authorized server-rendered HTTPS page. Under Languages, open **Use different URLs by language** to override individual paths. You can also use a shared {lang} template. A locale request cannot force a translation. For a script-driven interface use the [capture example](examples/capture.mjs) after it loads. Compare the original before treating a difference as a defect.

Set **Font sampling** to 8, 16 or 32 for layout scans. A font substitution deserves inspection. English action candidates are suggestions for a fluent reviewer. The translation file tool accepts two UTF-8 JSON objects with nested structures. Duplicate keys, missing keys, type conflicts and mismatched placeholders are reported. It cannot assess grammar, translate text or fully validate ICU patterns.

In browser-extension message strings, `$KEY$` and `$key$` name the same field. Fields can move in a translation, but dropping or renaming one is flagged for review. Ordinary prices such as `$5` and literal dollars (`$$`) are not named fields. Compare the message text, not the extension manifest.

For printf placeholders, Prism compares the argument position and format. A translation can reorder `%s has %d` as `%2$d für %1$s` because the name is still argument 1 and the number is argument 2.

For [Qt arguments](https://doc.qt.io/qt-6.8/qstring.html#arg) in JSON strings, Prism checks standalone `%1` to `%99` and `%L1` to `%L99`. Fields can move. Dropping a repeat or changing `%L1` to `%1` prompts review because the `L` requests localized number formatting.

Prism reads `%1d` as printf and skips `%%` first. Check fields joined to words or URL fragments manually. A leading percentage such as `%20` can look exactly like a Qt field without locale or format information.

[First scan](START-HERE.md) · [Manual accessibility and phone checks](docs/MANUAL-CHECKS.md) · [Maintenance](docs/MAINTENANCE.md) · [MIT license](LICENSE)

![Accessibility evidence for a checkout input](docs/accessibility.png)
