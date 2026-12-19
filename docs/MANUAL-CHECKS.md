# Checks before relying on a result

Use synthetic data and a site you have permission to test. Record the Prism version, operating system, browser version, language, size and settings. Mark each item pass, fail or unsupported with a short reason. Avoid identifiers or real personal data.

## Compare a website

1. Start with one viewport and one locale. In your regular browser, verify the final URL, title, visible language and direction, first and last heading, navigation, form controls, font faces, illustrations and responsive images. Note the document width and height.
2. Select Website and use an authorized public HTTPS address. Use {lang} for uniform localized paths or expand Use different URLs by language and supply each exact address. Start at 100% with no simulated changes.
3. Compare Screens against your reference at the same width. Check the header, footer, text, chosen image, missing controls, CSS and warnings. Stop interpreting findings if the intended content differs. For script-dependent pages use [snapshot capture](SNAPSHOTS.md).
4. Repeat with 200% text and Include original. Inspect the last visible character of every important action. Review changed controls even when a finding disappears. Repeat on the corrected build with identical inputs. Record skipped assets and unresolved differences.
5. Use a deliberately missing image in your own test environment. Confirm the resulting warning. Record whether partial output accurately identifies what is missing.

## Accessibility and language

- Navigate forward and backward with Tab and Shift+Tab. Check focus at the edges of sticky headers and footers while scrolling and zooming. Verify clearly visible focus, logical order and no hidden stops.
- In a controlled test only, open a modal by keyboard. Check its name, initial focus, containment, Escape behavior and focus return. Try arrow keys, Home and End in menus and composite controls. Never submit a real purchase.
- With a screen reader such as NVDA or TalkBack, check headings, landmarks, form labels, instructions, validation, dynamic announcements and image alternatives. Confirm that the language is announced correctly and the reading order matches the content.
- Inspect complex backgrounds in light and dark states, including hover, disabled, selected, error and focus. Measure representative foreground and background colors with an appropriate contrast tool. Review gradients and text over images manually.
- Ask a fluent reader to check translated meaning and pronunciation. Inspect Tamil vowel signs, Indic conjuncts, emoji, Arabic joining, isolated numbers, truncation and glyph fallback. A font count cannot prove glyph correctness.

## Physical phones

Open the approved test page on Android or iOS directly. Do not expose the local Prism server to your network. Compare a matching simulated viewport with the device in portrait and landscape. Increase text size, open the soft keyboard, switch direction, check page zoom, scrolling, touch targets and overlays. Test TalkBack or VoiceOver on the real page. Record differences between device behavior and the scan. A desktop viewport cannot verify native browser behavior.
