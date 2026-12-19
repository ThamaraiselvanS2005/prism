# Compare two Prism scans

Open **dist/Prism-Compare.html** in a recent desktop Chromium browser after extracting the archive. The example loads locally. Select **Reverse order** to see the same checkout change from 19 missing occurrences to 19 new occurrences. Select Tamil to isolate the two Tamil runs. **Save counts** always covers the entire comparison, including rows hidden by filters. **Clear** removes the selected reports from the page. Close the tab when done.

## Use your own reports

1. Run the same page in Prism 0.5.0 before and after a change. Keep the browser, fonts, account state, languages, screen sizes and check settings consistent. Confirm the screenshots show the intended content.
2. Export each scan as JSON. Turn off private summary. Omit screenshots to reduce size. Keep the originals private. Use only trusted unmodified reports up to 24 MiB each.
3. Choose Before and After, then **Compare files**. For saved HTML, open **Which exports can I use?** after choosing both files and confirm the views match. Website mode requires identical requested and final addresses. Compare different deployments through equivalent snapshots with manual review.
4. Review new and higher severity findings first. Recheck missing items against both screenshots. A changed selector, a different browser or a missing component may explain a disappearance. The software cannot certify a fix, detect all state changes or establish WCAG conformance.

## Command line

Run from the Prism directory using Node 22 or newer. Comparison alone has no third-party runtime dependencies.

```sh
node scripts/compare.mjs examples/before.json examples/after.json
node scripts/compare.mjs examples/after.json examples/before.json
node scripts/compare-benchmark.mjs
```

Use --same-view only after visually checking saved HTML pairs. The CLI writes one JSON object to stdout. Inspect the exit code directly. An npm wrapper may add text.

| Exit | Meaning |
| --- | --- |
| 0 | No new, raised or reclassified occurrences detected in comparable runs. Existing findings can remain. |
| 1 | New or higher severity occurrences, possibly alongside other changes. |
| 2 | Review needed or comparison blocked. Check blocked, limited and counts. Limited evidence takes precedence over new issues. |

Runs match by page or fixture, language, viewport, variant and scan settings. Within a run, category, rule and selector identify an occurrence group. Exact severity and confidence pairs cancel first. Remaining occurrences pair from highest severity down. The comparison preserves multiplicity. It cannot identify individual elements with identical keys. Changed confidence or reduced severity alone requires review. Partial, missing, duplicate, truncated or cancelled runs and private summaries are blocked. Limits are 12 runs per report, 500 issues per run and 20 displayed rows per page. The parser checks expected structure and trusts report provenance. It cannot detect forged or silently edited reports.

## Privacy and maintenance

The standalone file embeds the example and comparison logic. Its content policy blocks network connections. The page displays raw rules and selectors locally. Counts include languages, viewport sizes, text scale, variants, flags and totals. Review even those before sharing. Local downloads, browser extensions, synced folders and device history are outside Prism's control. Scanner website mode separately makes network requests. See SECURITY.md.

To check for stale generated files without overwriting them, run **node scripts/build-compare.mjs --check**. To rebuild, run **node scripts/build-compare.mjs** from the root. It overwrites the generated HTML and public/comparison-data.js. Keep the two bundled example files synthetic. To recreate them in a development copy, move the original examples outside the examples directory first and run **node scripts/comparison-samples.mjs** with the scanner installed. Results can vary with browser and fonts. Review changes to expected counts before rebuilding. Never substitute private reports. Run **npm test** and **npm run self-test** using the setup in README.md. The MIT license covers this increment. See ACCEPTANCE.md for evaluation criteria.
