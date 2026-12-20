# Start Prism on Windows

Install [Node.js](https://nodejs.org/) version 22 or newer with npm. Node.js 24 is the tested major version on Linux. The Windows launcher scripts and Brave still need a test on a Windows PC. These instructions assume a local folder on your computer.

1. Extract the whole ZIP to a writable local folder, for example Documents\Prism 0.5. Avoid network drives and system folders. Open the Prism folder containing package.json.
2. Double-click **Setup-Prism.bat** once. Setup checks the Node version, npm, required project files and matching package versions, creates and removes a temporary file to check folder permissions, replaces the project's node_modules from the lockfile, and downloads Playwright Chromium unless CHROME_PATH already selects a trusted local browser. If package installation fails, it tries the npm cache once without a network connection. Internet access is required for a first installation. Wait for the offline browser check to finish.
3. Double-click **Verify-Prism.bat** to check the checkout example. Wait for the final **PASS** line. If a check fails, follow the repair message below before retrying.
4. Double-click **Start-Prism.bat**. It checks sandboxed rendering and a JPEG screenshot, then opens the local workspace in your default browser. Keep the command window open. For Brave, paste the address printed in the window into Brave. The default is [http://127.0.0.1:4177](http://127.0.0.1:4177).
5. Choose **Use example settings** and then **Run test**. Compare English and Tamil in **Changes**. For a private scan, use only pages you own or are authorized to review. Reports may contain sensitive screenshots.
6. To stop, return to the command window and press **Ctrl+C**. Confirm termination if Command Prompt asks. This interrupts unfinished tests. Next time run **Start-Prism.bat** again.

**Check-System.bat** tests the Node and npm commands, temporary file creation and removal, installed packages and a sandboxed offline browser, including screenshot capture. It does not install anything. A successful result verifies that a browser can render a tiny local page. It cannot guarantee that every website will load.

## Verify an installation

**Verify-Prism.bat** runs seven checks after installation. The equivalent command is `node scripts/self-test.mjs`. It uses a temporary profile and a free local port. It opens the setup screen in a hidden browser, runs the English and Tamil shop at 100% and 200%, reads temporary JSON exports and checks for screenshots, keyboard steps and known label and clipping issues. It reruns the corrected version, shuts down the server and reopens the workspace on the same port. It removes the temporary exports. Only bundled examples are used. The result concerns these specific checks, not complete browser compatibility.

A pass ends with **PASS - 7 checks completed**. If a stage fails, note that stage and the repair advice. No screenshot, page URL or account information is required. The verifier prints platform and engine versions. To keep a local copy of its own summary, run `node scripts/self-test.mjs > verification.txt` from the Prism folder. Use a new filename if this file already exists. Review it before sharing. Avoid sharing raw setup logs that could include your personal folder path.

For **Brave** as the scanner, use the CHROME_PATH example below in Command Prompt and run `node scripts/self-test.mjs` in the same window. Confirm the summary says **Brave**. If Brave is installed elsewhere, use the actual location. Opening Prism in Brave and verifying Brave as the scanner are separate checks.

## First run and export

The preset runs the shop and cart in English and Tamil at 360 × 800 with original and enlarged text. You should see four rows finish. Open **Changes**, compare the English checkout button, then select **New test**, change the example version to **Corrected** and repeat. Fonts can change the exact results. If a finding disappears, confirm the corresponding control still exists.

To test a site you own or may inspect, choose **Website**, enter a public HTTPS address without private query data, confirm permission, choose one language and one screen, and run the test. Check the screenshot against the real page before trusting any issue count. For script-driven interfaces, try **HTML file** with a developer-captured synthetic snapshot. See [capture help](docs/SNAPSHOTS.md).

Select **Export HTML** for an interactive file in your browser's downloads, **Export JSON** for automation or **Export CSV** for a spreadsheet. Choose **Private summary** for a reduced report and inspect the exported file before sharing. Delete downloaded files separately. Closing the browser tab leaves Prism running until you stop its command window.

## Manual setup

Open Command Prompt in the extracted folder. In File Explorer, type `cmd` in the folder address bar and press Enter. Run each line separately. These commands also work on Linux and macOS with the appropriate system dependencies.

```sh
node --version
npm --version
npm ci --ignore-scripts
npx playwright install chromium
node browser.mjs
npm start
```

Open the address printed by the server. The manual method leaves your browser choice to you. For subsequent starts use `npm start`. In PowerShell use `npm.cmd` and `npx.cmd` if script execution is restricted. Keep the local server on this computer. A narrow viewport simulates a screen size and cannot confirm real phone behavior.

## Fix common problems

- **Node or npm missing.** Install Node.js with npm and open a new terminal. Avoid running the app as administrator.
- **Missing file or version mismatch.** Extract a complete fresh copy to a separate folder. Keep older files separate. Setup stops before replacing dependencies if core files are missing or the package versions disagree.
- **Missing or damaged packages.** Stop the server and repeat setup. If a dependency error persists, extract a fresh copy. Keep your own work and exports separate.
- **Browser probe failed.** On main the diagnostic names the stage. A launch failure means Prism could not start the browser. An offline page, render or screenshot failure means startup succeeded but the capture check did not. A timeout gets one retry across all candidates with the same sandbox and offline settings. A denial does not trigger a retry. Report the stage and browser version only. The beta.2 download still prints a generic error.
- **Browser download failed.** Check the connection and run `npx playwright install chromium` again. Windows checks the Playwright browser, its headless shell and common Brave, Chrome and Edge locations in that order. If a browser is missing, damaged or cannot take a screenshot, the next candidate is tried with the same sandbox requirement. The browser probe identifies the working engine without printing its executable path, or displays a repair message. Other tools such as npm may still display personal paths. Startup remembers the selection for this run only. Installed browsers sometimes differ from Playwright's preferred version. Other systems use the Playwright default unless overridden.
- **Installation stopped mid-download.** Close Prism. Check free space, your network and the write access message from Check-System.bat. If Chromium was partially installed and still fails, run `node node_modules\playwright\cli.js install --force chromium` from the Prism folder to download the matching browser again, then rerun Check-System.bat. This repair needs internet access. Do not disable sandbox protections or delete the browser cache.
- **Browser override.** To select an installed browser explicitly, run the following in Command Prompt inside the project. Replace the example with the full path to your own trusted executable. This override selects that executable alone. If it fails the check, Prism stops. Use an absolute local path with a drive letter and an .exe extension. To remove it, run `set "CHROME_PATH="` or close the command window.

```bat
set "CHROME_PATH=C:\Program Files\BraveSoftware\Brave-Browser\Application\brave.exe"
node browser.mjs
npm start
```

- **Port already in use.** Check for your previous Prism window. Avoid closing unrelated programs. To use another port, run the following in Command Prompt. Open the printed address. The accepted range is 1024–65535.

```bat
set "PRISM_PORT=4188"
npm start
```

- **Sandbox or Linux library errors.** Use a supported Chromium installation and a non-root user with browser sandbox support. Keep sandbox protections on. Check the system packages required by Playwright for your operating system.
- **Missing letters.** Install appropriate fonts for the selected scripts. Restart Prism and compare with a screenshot of the original page. OS and browser font choices can affect layout.
- **App opened in the wrong browser.** Copy the URL from the terminal into Brave. The browser displaying Prism and the separate Chromium instance used for page testing can differ.

## Windows verification checklist

[Beta.2 CI](https://github.com/ThamaraiselvanS2005/prism/actions/runs/50530464709) passed on hosted Windows and Linux. A manual Windows setup also passed the seven sample checks using Brave after Windows blocked the launchers. Direct launcher behavior under different Windows policies and screen reader use on physical devices still need testing. Keep Smart App Control on. Use the manual commands above if a batch file is blocked.

Use a standard account and the bundled sample. Keep private pages out of bug reports.

- [ ] Extract a fresh ZIP into a local folder containing spaces. Check that setup runs and no administrator prompt is needed.
- [ ] Run Check-System.bat. Record Windows version, Node and npm versions, selected scanner browser and version. Remove personal file paths before sharing the log.
- [ ] Run Verify-Prism.bat. Check that all seven checks pass. Repeat with the explicit Brave override if Brave is available.
- [ ] Open Start-Prism.bat. Confirm the workspace opens and copy the printed URL to Brave if necessary. Run English and Tamil at a mobile width, inspect a highlighted element and reopen the HTML export offline.
- [ ] Leave the first instance running and try a second one. Confirm it explains the port conflict. Use a different port from Command Prompt, then stop that instance.
- [ ] Cancel a scan and repeat. Stop with Ctrl+C. Reopen the original port with Start-Prism.bat and confirm another test completes.
- [ ] In a separate terminal, set CHROME_PATH to a nonexistent local path. Confirm a clear error. Close that terminal and rerun normally. Try installed Brave, Chrome and Edge overrides separately when available.
- [ ] On a disposable fresh extraction, check the error for an interrupted download or blocked folder. Restore normal network and folder access, then repeat setup. Keep existing working copies unchanged.

## Developers

Run `npm test` after installing Chromium. Some tests launch Playwright directly, so if using a Windows fallback set CHROME_PATH explicitly in the same terminal. Run `node scripts/matrix.mjs` for the multilingual demo matrix. Keep all private pages and reports out of the repository.
