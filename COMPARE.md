# Compare two Prism scans

## When a lower count needs review

**Main branch only.** Choose **Simulate missing button**. This alters a copy of the sample evidence to model the checkout action disappearing. The example contains the same 19 missing occurrences as the corrected shop, but the control count and keyboard traces now disagree. Inspect both pages before accepting the change. Choose **Load example** to restore the recorded pair.

In the beta.2 release the same comparison can exit 0. Check both keyboard paths manually or use main for this additional safeguard. A path change can be intentional. A selector rename or revised tab order can trigger review. Matching counts and paths cannot prove that the intended content loaded.

### Reading the counts summary

Every run on main includes a **reasons** array. Values come from a fixed list. The file excludes captured selectors, action names and focus traces. The browser adds **example**, **reverse** and **simulated** flags. Existing counts and exit codes remain in place.

| Reason | Check |
| --- | --- |
| web-identity | A requested or redirected URL had a query, or the web report predates this check. Verify both pages manually. |
| control-count | Check for added or missing actions, fields and links. |
| focus-path | Trace Tab and Shift+Tab in both versions, including the way out of dialogs. |
| missing-focus, focus-coverage | Repeat with tracing enabled, increase the step limit or test manually. |
| missing-structure, scan-warning | Inspect both screens for loading states and missing content. |
| language, snapshot | Verify the language and page identity. |

### Try a pair in CI without installing packages

From a checkout of Prism with Node 22 or newer, run **node scripts/compare.mjs examples/before.json examples/after.json**. Swap the paths to exercise a regression. To use your own captures, keep matching reports outside the repository. Preserve exit 2 as manual review in CI. Never upload raw exports to public job logs.

### When two addresses look identical

A shop may show different steps at `/shop?step=cart` and `/shop?step=payment`. Both exports show `/shop`. Main records only whether a query was removed from either address in a completed website run. Compare returns exit 2 for those pairs and older website reports, including two scans with the same query. Compare the heading, language, controls and step privately. For query-free sites, rescan both versions with main to supply the missing evidence. Matching addresses alone cannot establish identical content.

## Offline page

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
