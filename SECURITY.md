# Local preview security

Prism is intended for one user on a trusted computer. Test only authorized, public, non-sensitive pages or synthetic fixtures. Never expose the service to the internet, a shared host or a LAN. There are no server accounts. Loopback, Host, origin and media type checks limit browser requests. Other local processes can imitate headers.

## Boundaries

- A website request starts with an HTTPS domain on its default port. The service checks every DNS IPv4 result, pins one public address, retains TLS host verification and validates up to three same-origin redirects per resource. Same-origin stylesheets, images and fonts share a 50-request and 10 MiB wire and decoded budgets with an eight-second request deadline per run. The server sees the user's IP, requested path, URL query and language preference. Do not put credentials or secrets in URLs.
- Browser contexts are fresh, offline and block service workers. Requests are intercepted. The content policy excludes page scripts in website and snapshot modes. Chromium sandboxing is requested for those modes. Only trusted, bundled dynamic fixtures run inline scripts and the demo browser configuration is for these examples only. Do not replace a bundled fixture with external input.
- An HTML snapshot must be authorized, up to 1 MiB, and should contain synthetic data. It cannot fetch assets. Raw snapshot markup is held outside public job objects. Report metadata omits URL queries. Selectors, page text, errors, screenshots and paths may still reveal data.
- JSON dictionaries are processed in the browser tab. Closing the comparison clears file selections. No report database, account, analytics or persistent scan history. New test removes the report while retaining form choices. Reload or close the tab to clear current selections. Delete exported files and synced copies manually.
- Private summary strips detailed evidence including selectors and images. Omit screenshots alone leaves text intact. Mark sensitive regions with data-prism-private before capture. Redaction is best effort. Clear session resets form choices and current results. Use HTML from a trusted origin only. Prism escapes serialized content, uses a script nonce and restricts active content in offline reports. CSV cells are quoted and formula-like prefixes are guarded. Import as text when opening untrusted CSV in a spreadsheet.

## Residual risks

DNS timeouts, malicious resources, CPU or memory exhaustion, unexpected browser behavior and rendered data leakage require wider evaluation. Time, element, request and screenshot budgets reduce exposure. They do not make this an untrusted multi-user service. Keep browser and Node dependencies updated. No independent security review has been completed.

For a suspected vulnerability, keep a minimal sanitized example private. During a pilot, use a private channel agreed with its organizer. Before publishing, enable private vulnerability reporting and provide a monitored contact. Never post private evidence publicly.

## Capture and comparison in 0.5.0

Use only synthetic data in the optional replay comparison. It holds both screenshots temporarily and compares them in a separate offline browser page. Selected choices can reveal a preference. Keep syntheticChoices disabled except in controlled examples. The default snapshot helper removes choice state. Raw HTML files supplied directly can already contain checked or selected controls. Browser tracing, local extensions, recordings or synced downloads might retain data outside Prism. The server never receives a reference image from this helper. Structural comparisons use a transient content digest and export a difference flag. The digest is excluded from reports.

The server restricts local responses to same-origin resource use and requests no referrer. UI scans use a temporary worker. Reports remain in the current tab until cleared or replaced. CLI reports and developer captures are written under reports by default. Delete them manually when finished, including backups. Selected images may contain sensitive content. Enable syntheticImages only for invented data. It copies a bounded number of loaded same-origin images and omits inaccessible assets. The reference comparison does not store its live screenshot. The separate developer capture example deliberately writes a rendered HTML file.

The release candidate has no public reporting inbox yet. Do not post private details in a public issue. Before distribution, enable a monitored private reporting channel. Use that channel for the minimum necessary evidence, affected version, impact and a sanitized reproduction. Maintainers should acknowledge the report, triage privately, test a correction and coordinate disclosure.
