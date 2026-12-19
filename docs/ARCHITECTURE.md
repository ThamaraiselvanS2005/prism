# How a scan works

1. public/app.js reads the form and counts combinations. server.mjs accepts only the configured loopback host and checks the POST origin and media type. One active batch is allowed.
2. runner.mjs validates the choices and creates an ordered list of jobs. An optional baseline precedes each adjusted variant. Each job gets a fresh context and CSS-pixel viewport. A disconnect requests cancellation. A per-run timeout closes that context and allows later jobs to continue. Cancellation preserves completed results in the UI.
3. demo.mjs supplies paired translations. For authorized sites, network.mjs resolves and pins HTTPS reads. Interception serves a document and same-origin assets to offline Chromium. Pages get up to 50 requests and 10 MiB per run. The renderer waits for load and font readiness.
4. analysis.mjs captures original computed font sizes, applies adjustments, measures page and text dimensions and compares nearby sibling boxes and controls in separate wrappers. The analyzer uses a two-pixel overflow tolerance and requires over three pixels of intersection along both axes. It compares at most 50 following candidates per element. Four core layout rule outcomes are counted per page. Supplemental checks add review outcomes when a candidate is found. axe-core runs selected A/AA tags through WCAG 2.2. The main frame is tested. Incomplete rules go to review.
5. The runner checks the declared language, captures a JPEG and streams a newline-delimited event for each stage and result. If supported, the report scrolls a document-coordinate outline into view. JSON includes URLs, settings, screenshots, selectors and rule outcomes. The offline HTML wraps the same data and renderer with escaped serialized text.

## Reuse

Import plan and execute from runner.mjs in a local Node module. Call plan with source, languages, devices and settings as in tests/app.test.mjs. Pass the returned jobs, an AbortSignal and an event callback to execute. Consume event.run objects or event.message progress strings. Validate untrusted inputs with plan before execution. Use analyze only once on a fresh page because simulations mutate the DOM.

Runtime dependencies from the lockfile are Playwright (Apache-2.0), ipaddr.js (MIT) and axe-core (MPL-2.0). They are installed separately. The draft MIT license covers original code. Retain upstream notices and review source obligations if bundling or modifying dependencies. No browser or installed modules are included in the source package.

## Supplemental contrast review

For visible leaf labels on a solid background, compare the relative luminance of composited sRGB text and the estimated stack of solid ancestor backgrounds. Use the [W3C contrast minimum guidance](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) for the 4.5 or 3 threshold. Large text is approximated using CSS pixels and weight. Ignore a label already flagged by axe for contrast. Add a single review rule outcome if any candidate remains, and one potential finding per candidate. This heuristic cannot see all layers or exceptions. Its absence does not count as a pass.

## Version 0.5.0 data flow

- Browser discovery is shared by browser.mjs and runner.mjs. Server requests have a strict loopback origin, a single batch slot, and an 8 KiB body limit for regular scans and 32 KiB for per-language URL mappings, with a separate limit for encoded snapshots. The decoded HTML limit is 1 MiB.
- Public HTTPS reads are pinned after IPv4 validation. Each of at most three redirects must remain on the original origin. Recheck resource type, decoded byte budget and end URL. Readiness samples image decoding, stylesheets, fonts, page text, progress indicators and navigation. See SECURITY.md for boundaries.
- fixtures.mjs supplies trusted local scripts. They create controls asynchronously and set a readiness marker. No arbitrary JavaScript can be supplied through the lab interface. The separate snapshot helper accepts an existing Playwright page. Offline replay blocks page scripts and uses a fresh context.
- localization.mjs identifies advisory language signals before text adjustments, preserving context when captions change. Layout checks use measured DOM geometry after stress. fonts.mjs samples Chromium platform font usage through the browser debugging protocol. It returns counts including likely substitutions without local face names. The snapshot helper copies readable CSSOM and removes marked private areas. scripts/audit.mjs connects existing tests to the same runner and report renderer.
- keyboard.mjs sends Tab and Shift+Tab, up to 48 stops, default 16, per direction. It checks sampled hit points and changes in focus styling and restores scroll offsets. Review [focus visibility](https://www.w3.org/WAI/WCAG22/Understanding/focus-visible.html) and [focus obstruction](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html) manually.
- public/catalog.js compares local dictionaries independently. public/report.js computes groups, unmatched and repeated rows and output statistics. CSV excludes image data. HTML uses a restrictive content policy and escapes untrusted text. JSON retains per-run details, optional captured images, changes and summary statistics.

## Process lifetime

The UI validates a request and starts a short-lived Node process via batch.mjs. A local IPC pipe carries the input and streamed results. No HTML is placed in process arguments. The child validates again and exits after browser cleanup. Disconnection requests cancellation. The next batch gets a new worker. This isolates allocations between scans and costs one extra Node startup per batch. Direct library use of execute, scanState or scanSnapshot stays inside the caller process. Long-running integrations should separate batches or monitor memory independently.
