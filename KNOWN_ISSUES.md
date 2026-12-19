# Limits of the 0.5.0 preview

## Comparing saved reports

The beta.2 comparator can return exit 0 when a missing button removes the associated findings. Inspect the controls and keyboard trace in both original captures. Main adds a manual review state for changed control counts and sampled keyboard paths. Replacement content with the same control count and selectors may still escape detection. See [comparison guidance](COMPARE.md).

## Rendering

- An authorized live application displayed only a loading message in four Windows scans. The beta now rejects short loading messages matching the page title, but it cannot detect every incomplete view. Website networking was tested with controlled DNS and HTTPS doubles and real browser rendering. Verify live redirects, TLS, fonts and layouts before making compatibility claims.
- Only public HTTPS sites with public IPv4 addresses and same-origin assets are supported. Restricted mode blocks website JavaScript. Redirected styles have controlled tests. Other asset configurations need live checks. CMS login pages, challenge screens, missing images, shadow DOM, frames and loading states can defeat heuristics. Empty or unsupported views may be misclassified. Check the screenshot.
- Bundled JavaScript apps are trusted fixtures. External React, Vue and other applications require static captured HTML. Replayed snapshots cannot reproduce interaction. Browser width simulation is not real-device testing. One Windows Brave run repeated a two-stop Shift+Tab sequence even on the corrected example. Manually confirm whether keyboard users can exit before treating it as a trap. Broader browser, assistive technology and hosted CI checks are pending.
- Each batch allows up to 12 runs. The service accepts one active scan. The page budget is 10,000 elements, 50 reads including redirects, 10 MiB of decoded resources and a 30-second deadline per job. Oversized captures are refused. Results may briefly remain in memory after cancellation. A quick retry can encounter a busy service until Chromium closes.

## Interpretation

- Layout analysis checks nearby boxes with limited ancestry. Sticky overlays, intentional overlap, complex transforms, dynamic grids, hidden custom widgets and clipped glyphs can escape or confuse it. Ellipsis can be intentional. Check each selector visually.
- The English action list is narrow. Names, brands and words shared between languages can match. Page-language metadata and requested language do not establish translation accuracy. JSON comparisons focus on nonempty source strings and common named placeholders. Extra keys and structural mismatches are flagged. Nuanced pluralization and translation meaning need human review.
- Chromium font sampling reports up to 8, 16 or 32 representative elements, prioritizing different scripts. Several fonts can be legitimate. A sample cannot establish glyph coverage. Expansion skips text above 5,000 characters and protected regions. Font scaling differs from zoom.
- The secondary contrast check covers a subset of solid layers including simple alpha compositing. It can disagree with axe. Gradients, opacity, antialiasing, shadows, images and overlays need manual inspection.
- Keyboard checks observe 8, 16, 32 or 48 stops per direction. A static marker shows the selector position, not a live focus ring. Parent indicators, focus changes during scrolling, positive tabindex, composite controls, modal traps and focus restoration outside controlled fixtures need manual testing. No automated WCAG certification.
- Grouping matches category, rule and selector. Template changes can cause false matches or split repeated issues. A missing warning may mean missing content. A content change, missing selector or shifted rule now raises a comparison warning. Check both captures. Large reports can contain repeated or omitted issues. Review before sharing even when screenshots are omitted.
