# Prism 0.5.0-beta.2 · local interface testing

Find clipped translations, inspect keyboard focus and compare accessibility findings across screen sizes and languages.

**Try Prism Compare without installing Node.** Download the [beta.2 ZIP](https://github.com/ThamaraiselvanS2005/prism/releases/tag/v0.5.0-beta.2), extract it and open **dist/Prism-Compare.html** in a desktop Chromium browser. The bundled English and Tamil checkout shows 19 occurrences disappearing. Choose **Reverse order** to see them return, then filter by language. The example works offline.

**Compare your own scans.** Use two full Prism 0.5.0 JSON exports with matching pages and settings. Keep the reports on your device. [Comparison guide](COMPARE.md) · [Test evidence](TEST_RESULTS.md) · [Contributing](CONTRIBUTING.md)

The beta tag identifies this distribution. The underlying scanner and JSON format remain at 0.5.0 for compatibility with earlier exports.

[Interactive example](docs/Prism-Report.html) · [27-second walkthrough](docs/Prism-Demo.mp4) · [Transcript](docs/TRANSCRIPT.md) · [JSON](docs/Prism-Report.json) · [CSV](docs/Prism-Report.csv)

![A checkout label fits initially and clips at double text size](docs/changes.png)

**Public beta.** Website mode does not run page scripts. Check the screenshot before interpreting results. If it only shows a loading message, the dashboard has not been tested. See [rendered snapshots](docs/SNAPSHOTS.md).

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
| Compare translation files | Independent local check of two JSON dictionaries in the current tab | Missing, empty or extra keys, type and placeholder differences, plural hints and identical phrases. Try examples/en.json and examples/de.json. |

For a site you control, replace the example domain in https://example.org/{lang}/ with your own. Prism substitutes en, ta, de, ar, hi, ml, te, kn, fr, es, ja or zh. Without the token it requests the same page with different Accept-Language headers. The site decides which content to return. Travel covers English, Tamil, German, Arabic, Hindi, Malayalam, Telugu, Kannada, French, Spanish, Japanese and Chinese. The first five also support the dynamic examples.

## Interpret the evidence

- **Completed** means the selected analysis ran without a detected rendering problem. It does not guarantee complete content. **Completed with limitations** and **Partially rendered** identify restrictions or missing resources. **Unsupported page** and **Failed** do not count as successful rule checks. Cancellation retains completed scans.
- Unique issues group category, rule and selector across runs. Occurrences count each matching instance. Rule counts include repeated runs and partial pages. A rule can implicate several elements. A disappearing warning can mean that content moved or went missing.
- Text expansion repeats grapheme clusters. It cannot translate meaning. Text scaling differs from page zoom. A browser viewport does not reproduce a physical device. Verify RTL, fonts, reading order, input, keyboard interaction and assistive technology manually.
- HTML and JSON exports can omit screenshots. CSV lists findings and scan information without images. Check URLs, selectors, text and screenshots before sharing. Keep sensitive or authenticated pages out of Prism. See [security](SECURITY.md).

## Share or clear results

Choose **Private summary for all exports** to remove screenshots, selectors, page paths and detailed evidence. This limits follow-up investigation. Review every file before sharing. Quick guide → Clear session resets inputs and removes the current report. Delete downloads separately.

![Setup screen](docs/setup.png)
![Tamil checkout finding](docs/results.png)
![Original and adjusted screens](docs/compare.png)

## Verify an installation or a capture

Run **npm run self-test** for a seven-step installation check using the bundled checkout. Run **npm run fidelity** to compare the live local setup page with a snapshot at three sizes. See [capture instructions](docs/SNAPSHOTS.md) before using your own synthetic view. Run **npm run endurance** for 20 batches including five cancellations. Linux additionally samples remaining child processes.

## Develop

After setup use `npm run demo` for a terminal example. Try [a developer-owned page and CI](docs/SNAPSHOTS.md). Use [the acceptance checklist](RELEASE_CHECKLIST.md) before release. Chromium on Linux was tested. Other desktop systems and actual phones need verification.

Run **npm test** for the automated suite and **npm run matrix** for additional checks. See [test evidence](TEST_RESULTS.md), [architecture](docs/ARCHITECTURE.md), [limits](KNOWN_ISSUES.md), [contributing](CONTRIBUTING.md), [release notes](CHANGELOG.md) and [roadmap](ROADMAP.md). Prism is a working title. The draft MIT license covers project code. Dependencies retain their own licenses.

## Test your own product

Use **Website** for an authorized server-rendered HTTPS page. Under Languages, open **Use different URLs by language** to override individual paths. You can also use a shared {lang} template. A locale request cannot force a translation. For a script-driven interface use the [capture example](examples/capture.mjs) after it loads. Compare the original before treating a difference as a defect.

Set **Font sampling** to 8, 16 or 32 for layout scans. A font substitution deserves inspection. English action candidates are suggestions for a fluent reviewer. The translation file tool accepts two UTF-8 JSON objects with nested structures. Duplicate keys, missing keys, type conflicts and mismatched placeholders are reported. It cannot assess grammar, translate text or fully validate ICU patterns.

[First scan](START-HERE.md) · [Manual accessibility and phone checks](docs/MANUAL-CHECKS.md) · [Maintenance](docs/MAINTENANCE.md) · [MIT license](LICENSE)

![Accessibility evidence for a checkout input](docs/accessibility.png)
