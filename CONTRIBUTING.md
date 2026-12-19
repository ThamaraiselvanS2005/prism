# Contributing

Follow SETUP.md, create a topic branch and run npm test before and after the change. Reproduce a defect using a small fixture you have permission to share. For detection changes, include a failing example and a similar intentional layout that should pass. For UI changes, try the keyboard at 320px and desktop width. Include only sample data. Keep changes focused and explain limitations.

## Starter tasks

- Verify the Tamil demo with a fluent reader. Record whether the visible action is clear and propose a shorter natural label with a meaning-preserving explanation.
- Add tests for line-clamped text with an accessible disclosure and a deliberately hidden label.
- Compare long German labels with and without overflow wrapping at 320px. Document browser and fonts.

Use SECURITY.md for private reports. Follow CODE_OF_CONDUCT.md.

## Reproduce the current checks

Run npm test for engine and application checks. Run npm run matrix for the booking, dynamic, labelled, diverse, combined and twelve-language sets. Keep private examples outside version control. When reporting a rendering discrepancy, include the scan status, browser version and a reduced fixture with invented data.

Additional starter tasks include adding a paired Malayalam dictionary example, testing an intentionally unchanged product name, and documenting keyboard focus inside the registration dialog. Each contribution should explain the expected result and attach only synthetic evidence.

Run npm run evaluate for the action-language and layout sets. Include translated and intentionally unchanged controls. Keep a separate evaluation set and disclose tuning. Run npm run fidelity on a synthetic capture, then npm run self-test before sending a patch. See [maintenance](docs/MAINTENANCE.md) and [manual checks](docs/MANUAL-CHECKS.md).
