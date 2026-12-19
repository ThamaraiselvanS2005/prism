# Maintaining Prism

## Triage and review

- Check incoming issues regularly. Move suspected security reports to the private channel in [SECURITY.md](../SECURITY.md). Ask reporters to remove exposed information. Never reproduce a report by signing in to someone else's account.
- For normal bugs, ask for version, platform, browser, selected language, size, settings, scan status and a synthetic fixture. Confirm permission for any live test. Distinguish missing page content from a defect in the detection rule.
- Prioritize leaks, incorrect clean results, installation failures and lost work. Reproduce on an unchanged version. Record expected and actual behavior. Use a branch for the smallest correction and retain both broken and intentional cases.
- Review each contribution for scope, permission boundaries, accessibility, performance, license compatibility and regression coverage. Review workflow and dependency changes manually before running unfamiliar code. Keep untrusted changes away from secrets. Link accepted changes and tests to the real issue.

## Verify changes

From a clean working copy with Node 24, follow [setup](../SETUP.md). Save personal exports elsewhere. The install command replaces node_modules.

```sh
npm ci --ignore-scripts
npx playwright install chromium
npm run check
npm run self-test
npm test
npm run matrix
npm run fidelity
npm run endurance
npm run demo -- --private
```

Inspect the reports, failures and warnings. Compare the original and adjusted pages at the same width. Review the manual checks, font support, privacy options and keyboard operation. Open the saved HTML offline and check JSON and CSV counts. The setup verifier checks two sample batches and restart. The CI workflow is additional evidence only after an actual run. Keep local logs out of the release.

## Dependencies

Review upstream advisories, licenses and breaking changes before updating. In a disposable development branch, change one dependency at a time. Pin the reviewed range in package.json and regenerate the lockfile with `npm install --package-lock-only --ignore-scripts`. Review both files and the registry destinations. Run a fresh locked installation and the checks above. Repeat browser installation for a Playwright update. Review axe rule changes against actual fixtures. Never automatically accept changes just to remove an alert.

## Cut a release

1. Confirm the target commit, rights and security contact. Update package versions, UI, command-line reports, changelog, support matrix and installation guide together.
2. Refresh representative synthetic reports, video and screenshots. Check the staged file list for credentials, personal paths, nonpublic screenshots, development prompts and old build artifacts. Exclude node_modules, local histories, caches and user data.
3. From a clean public repository create a ZIP of only the approved commit with `git archive --format=zip --prefix=Prism/ -o ../Prism-Public.zip HEAD`. Give the ZIP its release-specific name. Open a clean extraction and rerun setup, seven checks, automated tests and representative scans. Verify Windows paths with spaces, Brave, standalone reports and links. Record the SHA-256 checksum with `Get-FileHash` in PowerShell.
4. After owner approval, create a tag for the exact reviewed commit. Attach the matching ZIP and describe known limitations. Retain earlier downloads and checksums. For a serious defect, warn affected users, recommend the last verified release and issue a separately versioned fix after regression testing.
