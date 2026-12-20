# Changelog

## Unreleased · main

- Flag possible vertical clipping of letter marks even when text fits horizontally. Add a local Tamil screenshot diagnostic inspired by [Rugved3012’s checkout test](https://github.com/orgs/community/discussions/216021#discussioncomment-20561529).
- Require review when a website comparison might hide a different view behind a removed query. Keep query values out of exported page addresses.
- Show the stage of a failed browser check and retry one timeout after cleanup.

- Flag a change in the control count or sampled keyboard path even if all previous issues have disappeared. Add fixed reason codes to the counts summary. The beta.2 download predates this check.
- Compare a simulated missing checkout button with a corrected checkout. Show the direction of comparison and distinguish adjusted runs at 100% scale.
- Try the multilingual checkout playground with no install. Change language, text size and available width, then share the URL containing only the selected presets.

## 0.5.0-beta.2 · 20 December 2026

- Compare saved scans in a standalone offline page, the local workspace or a Node command.
- Match occurrences by rule, category and selector within equivalent test conditions. Keep duplicate counts and flag severity increases.
- Block incomplete comparisons and distinguish review cases from clean results. Export aggregate counts without selectors or URLs.
- Keep the 0.5.0 scanner and report version. See [comparison limits](COMPARE.md) before interpreting differences.

## 0.5.0 · release candidate · 19 December 2026

- Review longer English actions in localized controls, detect duplicate dictionary keys and test language-specific URLs.
- Check selected dropdown text, heading sequence, keyboard-only controls and representative fonts across writing systems.
- Capture bounded synthetic images from an existing developer test. Try the new Angular and Next.js examples.
- Scan Kannada and Japanese combinations, inspect screenshot and CSV evidence, reset filters and compare changed content.
- Run UI batches in temporary processes. Verify installation and package completeness before setup.
- See TEST_RESULTS.md for the tested scope. Native Windows, Brave and independent live websites need verification before a stable release.

## 0.4.0 · local preview · 19 December 2026

- Added a Windows verification launcher, clearer setup errors and repeatable recovery checks.
- Added Playwright replay comparison and optional synthetic selection preservation.
- Improved localized loading and failure detection, corrupt image handling and shadow tree rejection.
- Detect content substitutions before stress. Warn on possible selector changes in reports and exports.
- Added complex contrast evidence, partial obstruction detection and responsive screenshot marker tests.

## 0.3.0 · local preview · 19 December 2026

- Added multilingual checkout preset, 12 booking translations, SVG and multiword action matching, grid clipping and deeper dictionary comparisons.
- Improved resource limits, replay fidelity, keyboard observations, color and font evidence, comparison warnings and private exports.
- Added developer capture and CLI, browser fallback checks, 46 new automated tests, additional matrices and refreshed example artifacts.

## 0.2.0 · private preview · 19 December 2026

- Added restricted same-origin redirects, response decoding, page-readiness checks, per-run warnings, timeout recovery and preservation of completed runs on cancellation.
- Added offline HTML replay and a Playwright snapshot helper. Four bundled JavaScript examples cover shopping, dashboards, account forms and portfolio navigation in five languages.
- Added nested clipping, control overlap, input placeholder fit, script spacing, direction and likely untranslated text checks. Added a browser-only JSON dictionary comparison.
- Added bounded keyboard focus traversal, focus-step markers and Chromium font sampling.
- Separated unique findings from occurrences. Added a Changes tab, CSV, optional omission of screenshots and safer standalone exports.
- Added Windows setup, diagnostics, launch scripts, port handling, automated tests and repeatable sample matrices.

## 0.1.0 · private preview · 18 December 2026

- Local Node service, Playwright browser, five booking translations, eight viewport presets, custom screen, URL language preferences and simulated text stress.
- Initial clipping, overlap, axe-core, supplemental contrast, screenshots, comparisons, JSON and offline HTML.
- Original ZIP preserved separately.
