# Contribute to Prism

## Choose a first contribution

[Browse unassigned tasks](https://github.com/ThamaraiselvanS2005/prism/issues?q=is%3Aissue+is%3Aopen+no%3Aassignee+label%3A%22help+wanted%22) or [find beginner issues on FirstIssue](https://firstissue.dev/explore?repo=ThamaraiselvanS2005/prism) and check the latest comments before starting. If someone is already working on a task, offer an independent check or pick another one.

| If you know… | Try this | What to share |
| --- | --- | --- |
| Tamil | [Review the checkout wording](https://github.com/ThamaraiselvanS2005/prism/issues/3) | Explain what you expect after pressing the button. A comment is enough. |
| Screen readers | [Follow the sample results](https://github.com/ThamaraiselvanS2005/prism/issues/23) | A repeatable manual check and what you heard. Use the online demo. |
| Node.js and JSON | [Practice comparing a baseline](https://github.com/ThamaraiselvanS2005/prism/pull/98) | Try the three files in this worked example. Why does only the full comparison fail? For an open investigation, see [missing plural families](https://github.com/ThamaraiselvanS2005/prism/issues/82). |
| ICU dates | [Catch a missing shipping date](https://github.com/ThamaraiselvanS2005/prism/issues/94) | Compare `short` and `medium` with the same two JSON files. Run `node --test --test-name-pattern='simple ICU short' tests/dictionaries.test.mjs` on Node.js 22+ without installing packages. |
| JavaScript | [Investigate missing plural messages](https://github.com/ThamaraiselvanS2005/prism/issues/82) | Compare a missing message family with a single missing form. Share a proposal before changing how the CLI reports it. |
| Qt translations | [Investigate lost train numbers and fares](https://github.com/ThamaraiselvanS2005/prism/issues/78) | Check when a numbered field can be distinguished from printf or a literal percentage. |

For a test contribution, see [the keyboard disclosure example](https://github.com/ThamaraiselvanS2005/prism/pull/16). It checks the same control before and after interaction and keeps a second case unchanged to catch false positives.

## Five minutes, no installation

Open the [Tamil checkout](https://thamaraiselvans2005.github.io/prism/#lang=ta&scale=200&width=232). Compare the two green labels at 100% and 200%. Can you read the last character in the wrapping example? Try keyboard navigation or another script. A report that everything worked on a named device is also useful in an existing test thread.

**தமிழில் கருத்து தெரிவிக்கலாம்.** எழுத்து அளவை 200% ஆக மாற்றுங்கள். இரண்டாவது பெட்டியில் கடைசி எழுத்து வரை படிக்க முடிகிறதா? எந்தச் சாதனம், உலாவி மற்றும் மொழியில் சோதித்தீர்கள் என்று குறிப்பிடுங்கள். தனிப்பட்ட தகவல்களைப் பகிர வேண்டாம்.

[Report a mismatch](https://github.com/ThamaraiselvanS2005/prism/issues/new?template=bug.md) with the language, size, width, browser and expected versus observed result. Use invented examples. Keep addresses, account details, raw reports and private screenshots out of public issues. See [security](SECURITY.md) and [conduct](CODE_OF_CONDUCT.md).

## First code change

1. Fork Prism and make a focused topic branch. For the comparison engine, Node 22+ is enough for **node --test tests/compare.test.mjs**.
2. Reproduce the problem with a small synthetic fixture. Pair it with a similar case that should pass. Confirm the new test fails before changing behavior.
3. If you edit comparison sources, run **node scripts/build-compare.mjs**, then **node scripts/build-compare.mjs --check**. Include generated changes. Never replace the bundled example inputs with personal reports.
4. For a full code check, follow [setup](SETUP.md), run **npm test** and **npm run self-test**. For UI changes, test narrow screens and keyboard navigation. Report any unavailable checks.
5. Open a pull request explaining the user impact, evidence, remaining uncertainty and any screenshots made with invented data. Link the issue if one exists.

## Reproduce the current checks

Run npm test for engine and application checks. Run npm run matrix for the booking, dynamic, labelled, diverse, combined and twelve-language sets. Keep private examples outside version control. When reporting a rendering discrepancy, include the scan status, browser version and a reduced fixture with invented data.

Run npm run evaluate for the action-language and layout sets. Include translated and intentionally unchanged controls. Keep a separate evaluation set and disclose tuning. Run npm run fidelity on a synthetic capture, then npm run self-test before sending a patch. See [maintenance](docs/MAINTENANCE.md) and [manual checks](docs/MANUAL-CHECKS.md).
