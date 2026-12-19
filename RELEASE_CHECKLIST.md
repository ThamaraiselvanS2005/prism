# Prism 0.5.0 release checklist

> These baseline results predate the beta update. A later Windows manual install passed all seven sample checks using Brave. The launchers were blocked on that PC. A live JavaScript application returned only its loading screen. See [known issues](KNOWN_ISSUES.md).

Results are scoped to controlled local inputs and Linux Chromium. See TEST_RESULTS.md for measurements and failed attempts. The expanded review covers the previous 66 checks. No external distribution or publication is recorded here.

## Application Foundation

| Check | Result | Evidence or limitation |
|---|---|---|
| Application starts successfully. | PASSED | startup, windows3, setup4, setup5 and clean install |
| Application shuts down successfully. | PASSED | startup, windows3, setup4, setup5 and clean install |
| Application restarts successfully. | PASSED | startup, windows3, setup4, setup5 and clean install |
| Locked dependencies install correctly. | PASSED | startup, windows3, setup4, setup5 and clean install |
| Browser initialization works. | PASSED | startup, windows3, setup4, setup5 and clean install |
| Browser fallback works where supported. | PASSED | startup, windows3, setup4, setup5 and clean install |
| Installation instructions are accurate. | PARTIAL | Native Windows and first browser download need confirmation. |
| Important errors explain recovery steps. | PASSED | startup, windows3, setup4, setup5 and clean install |
| Application runs from the extracted release ZIP. | PASSED | startup, windows3, setup4, setup5 and clean install |

## Website Compatibility

| Check | Result | Evidence or limitation |
|---|---|---|
| Supported static websites render correctly. | PARTIAL | Controlled HTTPS and offline captures only. Compare with an approved domain. |
| Unsupported websites produce clear warnings. | PARTIAL | Fixtures cover shells, login, shadows and localization. Unseen cases remain. |
| Failed resources are detected. | PARTIAL | Missing and corrupt resources tested. A successful but incorrect resource can escape detection. |
| Missing stylesheets are communicated. | PASSED | render, compatibility, render4, render5, replay4 and release5 |
| Missing fonts are communicated. | PASSED | render, compatibility, render4, render5, replay4 and release5 |
| Empty application shells are identified. | PASSED | render, compatibility, render4, render5, replay4 and release5 |
| Incomplete pages do not receive misleading success reports. | PASSED | render, compatibility, render4, render5, replay4 and release5 |
| Snapshot testing works. | PASSED | render, compatibility, render4, render5, replay4 and release5 |
| Supported developer integration works. | PASSED | render, compatibility, render4, render5, replay4 and release5 |
| Screenshot accuracy is verified. | PARTIAL | Four local frameworks and Prism tested. Independent site reference needed. |
| External website limitations are documented. | PASSED | render, compatibility, render4, render5, replay4 and release5 |

## Multilingual Testing

| Check | Result | Evidence or limitation |
|---|---|---|
| Text overflow detection works. | PASSED | analysis, analysis5, detection, phrases, dictionaries, language5 and docs/actions.txt |
| Text clipping detection works. | PASSED | analysis, analysis5, detection, phrases, dictionaries, language5 and docs/actions.txt |
| Nested clipping detection works. | PASSED | analysis, analysis5, detection, phrases, dictionaries, language5 and docs/actions.txt |
| Element overlap detection works. | PASSED | analysis, analysis5, detection, phrases, dictionaries, language5 and docs/actions.txt |
| Text expansion works. | PASSED | analysis, analysis5, detection, phrases, dictionaries, language5 and docs/actions.txt |
| RTL simulation works. | PASSED | analysis, analysis5, detection, phrases, dictionaries, language5 and docs/actions.txt |
| Unicode content is preserved. | PASSED | analysis, analysis5, detection, phrases, dictionaries, language5 and docs/actions.txt |
| Translation dictionary checking works. | PASSED | analysis, analysis5, detection, phrases, dictionaries, language5 and docs/actions.txt |
| SVG plus Save regression remains fixed. | PASSED | analysis, analysis5, detection, phrases, dictionaries, language5 and docs/actions.txt |
| Save and continue regression remains fixed. | PASSED | analysis, analysis5, detection, phrases, dictionaries, language5 and docs/actions.txt |
| Save and return to dashboard issue is investigated. | PASSED | analysis, analysis5, detection, phrases, dictionaries, language5 and docs/actions.txt |
| Proceed to secure checkout issue is investigated. | PASSED | analysis, analysis5, detection, phrases, dictionaries, language5 and docs/actions.txt |
| Unfamiliar English phrase detection is improved. | PASSED | analysis, analysis5, detection, phrases, dictionaries, language5 and docs/actions.txt |
| Protected content is respected. | PASSED | analysis, analysis5, detection, phrases, dictionaries, language5 and docs/actions.txt |
| False positives are evaluated. | PASSED | analysis, analysis5, detection, phrases, dictionaries, language5 and docs/actions.txt |
| Language limitations are documented. | PASSED | analysis, analysis5, detection, phrases, dictionaries, language5 and docs/actions.txt |

## Accessibility Testing

| Check | Result | Evidence or limitation |
|---|---|---|
| axe-core integration works. | PASSED | analysis5, keyboard, focus3, focus4, contrast3, contrast4 and docs/MANUAL-CHECKS.md |
| Accessible names are tested. | PASSED | analysis5, keyboard, focus3, focus4, contrast3, contrast4 and docs/MANUAL-CHECKS.md |
| Missing labels are detected. | PASSED | analysis5, keyboard, focus3, focus4, contrast3, contrast4 and docs/MANUAL-CHECKS.md |
| Contrast findings are supported by evidence. | PASSED | analysis5, keyboard, focus3, focus4, contrast3, contrast4 and docs/MANUAL-CHECKS.md |
| Text resizing works. | PASSED | analysis5, keyboard, focus3, focus4, contrast3, contrast4 and docs/MANUAL-CHECKS.md |
| Increased spacing works. | PASSED | analysis5, keyboard, focus3, focus4, contrast3, contrast4 and docs/MANUAL-CHECKS.md |
| Keyboard traversal works. | PARTIAL | Bounded Tab and reverse traces. Activation and custom widgets require human checks. |
| Focus obstruction detection works. | PARTIAL | Sampled visible areas. Complex layering requires manual testing. |
| Modal focus behaviour is tested where supported. | PASSED | analysis5, keyboard, focus3, focus4, contrast3, contrast4 and docs/MANUAL-CHECKS.md |
| Remaining manual accessibility checks are explained. | PASSED | analysis5, keyboard, focus3, focus4, contrast3, contrast4 and docs/MANUAL-CHECKS.md |

## Combined Testing

| Check | Result | Evidence or limitation |
|---|---|---|
| Multilingual accessibility combinations work. | PASSED | combined and compare4 tests, docs/combined.txt |
| Original screenshots are available. | PASSED | combined and compare4 tests, docs/combined.txt |
| Adjusted screenshots are available. | PASSED | combined and compare4 tests, docs/combined.txt |
| Baseline comparisons work. | PASSED | combined and compare4 tests, docs/combined.txt |
| Newly introduced issues are identified. | PASSED | combined and compare4 tests, docs/combined.txt |
| Changed content is communicated. | PASSED | combined and compare4 tests, docs/combined.txt |
| Missing content does not produce misleading conclusions. | PASSED | combined and compare4 tests, docs/combined.txt |

## Reporting

| Check | Result | Evidence or limitation |
|---|---|---|
| Screenshot highlighting works. | PASSED | app, frontend5, compare4, release5, report3 and exported examples |
| Screenshot zooming works. | PASSED | app, frontend5, compare4, release5, report3 and exported examples |
| Issue search works. | PASSED | app, frontend5, compare4, release5, report3 and exported examples |
| Filtering works. | PASSED | app, frontend5, compare4, release5, report3 and exported examples |
| Sorting works. | PASSED | app, frontend5, compare4, release5, report3 and exported examples |
| Unique issue grouping works. | PASSED | app, frontend5, compare4, release5, report3 and exported examples |
| HTML export works. | PASSED | app, frontend5, compare4, release5, report3 and exported examples |
| JSON export works. | PASSED | app, frontend5, compare4, release5, report3 and exported examples |
| CSV export works. | PASSED | app, frontend5, compare4, release5, report3 and exported examples |
| Exported data is consistent. | PASSED | app, frontend5, compare4, release5, report3 and exported examples |
| Screenshot privacy controls work. | PASSED | app, frontend5, compare4, release5, report3 and exported examples |
| Exported reports open independently. | PASSED | app, frontend5, compare4, release5, report3 and exported examples |

## Reliability

| Check | Result | Evidence or limitation |
|---|---|---|
| Cancellation works. | PASSED | network, render, release5, workflows and docs/endurance.txt |
| Partial results are preserved. | PASSED | network, render, release5, workflows and docs/endurance.txt |
| Failed tests are handled correctly. | PASSED | network, render, release5, workflows and docs/endurance.txt |
| Timeouts are handled correctly. | PASSED | network, render, release5, workflows and docs/endurance.txt |
| Browser cleanup works. | PASSED | network, render, release5, workflows and docs/endurance.txt |
| Repeated scans work. | PASSED | network, render, release5, workflows and docs/endurance.txt |
| Memory behaviour has been investigated. | PASSED | network, render, release5, workflows and docs/endurance.txt |
| Resource limits work. | PASSED | network, render, release5, workflows and docs/endurance.txt |
| Previous regression tests pass. | PASSED | network, render, release5, workflows and docs/endurance.txt |
| New regression tests pass. | PASSED | network, render, release5, workflows and docs/endurance.txt |
| Known limitations are documented. | PASSED | network, render, release5, workflows and docs/endurance.txt |

## User Experience

| Check | Result | Evidence or limitation |
|---|---|---|
| Main workflow is understandable. | PARTIAL | End-to-end checks passed. Independent beginner session pending. |
| Mobile interface is usable. | PARTIAL | Emulation passed. Android and iOS hardware untested. |
| Desktop interface is usable. | PASSED | app, adoption, frontend5 and rendered viewport review |
| Navigation is consistent. | PASSED | app, adoption, frontend5 and rendered viewport review |
| Every visible primary button works. | PARTIAL | Primary paths tested. Full cross-platform control coverage unverified. |
| Error messages are understandable. | PARTIAL | Actionable errors and keyboard focus tested. Independent usability unverified. |
| Installation onboarding is clear. | PARTIAL | First-run guide reviewed. Windows user walkthrough pending. |
| Important information is easy to locate. | PARTIAL | Screens reviewed. Verify findability with new users. |

## Public Release

| Check | Result | Evidence or limitation |
|---|---|---|
| README is complete. | PASSED | Repository files and package verification |
| License has been reviewed. | PASSED | Repository files and package verification |
| Setup instructions are complete. | PASSED | Repository files and package verification |
| Windows scripts are prepared. | PASSED | Repository files and package verification |
| Repository templates are present. | PASSED | Repository files and package verification |
| Automated workflow configuration is prepared. | PASSED | Repository files and package verification |
| Documentation matches the application. | PASSED | Repository files and package verification |
| Private information is excluded. | PASSED | Repository files and package verification |
| Example reports are accurate. | PASSED | Repository files and package verification |
| Public source package is created. | PASSED | Repository files and package verification |
| Public source package is extracted and verified. | PASSED | Repository files and package verification |
| Remaining external verification is identified. | PASSED | Repository files and package verification |
| Release notes are complete. | PASSED | Repository files and package verification |

## External release gates

- UNVERIFIED — Native Windows installation, Brave and physical phones. See SETUP.md and docs/MANUAL-CHECKS.md.
- UNVERIFIED — Independent authorized site accuracy, fluent language review and assistive technology.
- UNVERIFIED — Independent security review, real hosted CI and long-session peak browser memory.
- DEFERRED WITH JUSTIFICATION — Public publication, final copyright attribution, brand and private security channel require owner confirmation.
