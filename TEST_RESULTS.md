# Prism 0.5.0 · Test evidence

## Main branch · Tamil checkout marks

Run `node --test tests/ink.test.mjs` after browser setup. The screenshot test compares hidden and visible overflow on the same machine, avoiding a fixed image across operating systems.

In a Linux Chromium 158 run with Noto Sans Tamil Regular, the 232 px checkout at 200% had zero horizontal overflow in both cases. Normal spacing (49.6 px line height) produced no ink warning. With zero padding, hidden overflow and 22.4 px line height, Prism estimated 4.0 px above and 11.6 px below the clipping edges. Changing overflow affected the tight screenshot only. These measurements depend on font and browser. The test checks behavior without requiring these exact values.

## Main branch · missing action reproduction

A synthetic checkout lost a control and two keyboard stops while its issue totals matched the corrected checkout. The beta.2 comparator returned exit 0. On main this requires exit 2 with control-count and focus-path reasons. The regression suite covers both edited fixtures and a new pair of browser captures. It also checks that moving a control without changing its identity or path does not by itself trigger review.

Run **node --test tests/compare.test.mjs** for the dependency-free tests. After [setup](SETUP.md), run **node --test tests/compare-ui.test.mjs tests/playground.test.mjs**. The latter covers five languages × three text sizes × three maximum widths × three viewports, including Arabic direction, reset and bookmark restoration. It checks actual browser geometry rather than relying on identical fonts. These are synthetic cases. They establish neither demand nor conformance.

## Comparison release · 0.5.0-beta.2

The comparison suite covers matching, status codes, keyboard operation, offline behavior, safe counts output and integration with the local workspace. Run **npm test** after setup and **node scripts/build-compare.mjs --check** to verify the standalone page matches its sources. See [acceptance checks](ACCEPTANCE.md) for the scope.

On Linux x64 with Node 24 and Chromium-compatible 158, the bundled shop pair produced 19 absent occurrences and zero additions. Reversing the inputs produced nine English and ten Tamil additions. The sample passed automated axe checks at 320, 768 and 1440 CSS pixels. Windows assistive technology testing and independent maintainer trials remain open. Automated checks alone cannot establish accessibility.

## Earlier scanner evidence


> These baseline results predate the beta update. A later Windows manual install passed all seven sample checks using Brave. The launchers were blocked on that PC. A live JavaScript application returned only its loading screen. See [known issues](KNOWN_ISSUES.md).

19 December 2026. Linux x86-64, Node 24.24.0, Playwright 1.66.1, axe-core 4.14.1, Chromium 158.0.8127.0 selected through CHROME_PATH. The Playwright download previously returned HTTP 403 here. No executable ships in the archive. Browser versions and installed fonts can change results. No independent website was supplied for testing.

## Reproduce

Follow SETUP.md. Install with npm ci --ignore-scripts and run npm run check, npm test, npm run self-test, npm run matrix, npm run evaluate, npm run fidelity and npm run endurance -- 60. The last command is separate from the regular tests. See [maintenance](docs/MAINTENANCE.md) for release checks.

| Check | Observed | Evidence |
|---|---|---|
| Previous suite | 119 passed on the previous version | Local regression baseline |
| Automated tests | 142 passed, 0 failed, 0 skipped, 38.97 seconds in integrated run | [Individual names and timings](docs/tests.txt) |
| Installation verifier | Seven checks, including two four-scan checkouts, evidence, shutdown and restart | [Verification](docs/installation.txt) |
| Booking | 90 scans across nine widths, five languages and paired examples | [Booking](docs/matrix.txt) |
| Dynamic applications | 80 scans across shop, dashboard, account and portfolio | [Dynamic](docs/dynamic-matrix.txt) |
| Labelled clipping | 72 cases, 36 TP and 36 TN | [Labels](docs/labelled.txt) |
| Diverse layouts | 20 cases, 10 TP and 10 TN | [Layouts](docs/diverse.txt) |
| Combined conditions | 12 combinations × four scans, 0 assertion failures. Includes Kannada enlargement and Japanese compact layout | [Comparisons](docs/combined.txt) |
| Booking translations | 24 scans, broken and corrected at 200% with spacing | [Languages](docs/languages.txt) |

The six matrix scripts total 334 executions, including the earlier 326. These overlap with unit and integration tests. They do not represent 334 sites. Additional evaluations are separate.

## Accuracy and limitations

- [Action phrases](docs/actions.txt) cover 95 labels. Original short-label matching missed all 15 supplied English phrases including Save and return to dashboard and Proceed to secure checkout. The revised grammar found 15/15 and left all 15 German alternatives clear. A separate development set initially missed Reserve your preferred seat. A later set missed Download boarding pass and Resend verification code. Possessive and compound-object handling addressed those cases. Across the first 75 cases after tuning, 35 positives and 40 negatives matched expectations.
- The last internal check used 20 additional cases after tuning. Eight true positives, ten true negatives, zero false positives, two false negatives and zero duplicates. Precision was 8/8 and recall 8/10. Continue to identity verification and Reopen recent invoice were missed. This small set is not an independent benchmark. A candidate always requires linguistic review.
- [Additional layouts](docs/layouts.txt) first exposed one false positive on intentionally cropped artwork and one missed native select. After correction the 16 cases had 8 TP, 8 TN, zero FP, FN, duplicates or unsupported cases for the designated rules. The new check also exposed a long Tamil project option in the corrected dashboard. The shorter label fits the controlled example at 200% plus spacing. Reassess meaning and native rendering on real devices.
- In the separate 92 labelled matrix cases the designated checks gave 46 TP and 46 TN with no FP, FN or duplicates. Precision and recall are 46/46 on those cases only. False negatives on unfamiliar layouts remain possible.

## Capture and reporting

[Live local comparisons](docs/frameworks.txt) used synthetic React 19.3.1 orders, Vue 3.5.48 settings, Angular 22.3.4 library and Next.js 16.5.3 booking views. The last two were expanded after rendering. At 360, 768 and 1366 pixels all twelve comparisons matched dimensions and no decoded JPEG pixels differed by over 20 in any RGB channel. Next.js was built locally after correcting the test project's module setting. These are specific states. Static replay does not exercise later interactions or certify framework compatibility.

[Prism setup](docs/fidelity.txt) had 3,767, 4,217 and 4,205 pixels over tolerance with choices cleared. Opting into synthetic choices reduced these to zero. The UI and report were reviewed in Chromium at narrow, tablet, laptop and wide sizes. The offline report fitted 320, 360, 768 and 1366 CSS pixels. No physical phones were used.

The English and Tamil checkout produced 5 unique issues, 19 occurrences, 63 passed, 8 failed and 7 review rule outcomes across four runs. CSV rows matched JSON by rule and selector, including group counts and batch metrics. Offline search and filtering yielded 7 occurrences for #action and 4 for that selector in Tamil. The 27-second walkthrough uses captioned captures and removes wait time. The corrected checkout produced no automated findings in the same four conditions. Review both captures manually.

The terminal demo saved private summaries. An authorized Tamil Angular replay returned limited status. A German Vue replay with --fail-on-findings produced findings. Missing authorization was refused. The Playwright capture recipe saves a rendered file and private summaries. Review the raw HTML before sharing.

## Repeated use

Two 60-batch runs each completed 195 scans with 15 intentional cancellations. Zero direct child processes remained at the sampled checkpoints 120 ms after completion. [Direct execution](docs/direct.txt) measured 134 MiB resident after batch one and 257 MiB after batch 60. [Isolated execution](docs/endurance.txt) measured 109 and 93 MiB for the long-lived parent. The last 20 isolated samples were 93 MiB. Median four-scan batch time including the cleanup wait increased from 1,915 to 2,388 ms. The runs took place during development with varying concurrent load. These figures exclude browser memory and the separate child process. They cannot establish total peak memory or prove absence of a leak. Direct library integrations should monitor their own process.

## Open verification

Windows and Brave execution, hosted CI, device accessibility, independent security review, fluent reading and authorized external comparisons remain open. See [release checks](RELEASE_CHECKLIST.md) and [manual verification](docs/MANUAL-CHECKS.md).
