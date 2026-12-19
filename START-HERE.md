# Prism 0.5.0 · Your first scan

Find cut-off translations and accessibility issues on the same screen. No account or API key is needed.

**Just exploring?** Open [the example report](docs/Prism-Report.html) directly in Brave. This shows a saved checkout test. To run a new scan, use the steps below.

**Compare two scans without installing anything.** Open dist/Prism-Compare.html in a recent desktop Chromium browser. Choose Reverse order and try the Tamil filter. See [Compare](COMPARE.md) for supported JSON exports.

## Windows

1. Install [Node.js](https://nodejs.org/) with npm. Use Node 24 or a compatible version from 22 onward.
2. Right-click the public ZIP, select **Extract All** and open the extracted **Prism** folder. The four batch files and package.json should be together. Keep any earlier version in its own folder.
3. Double-click **Setup-Prism.bat** while online. Wait for **Setup complete**. This installs dependencies into the project and downloads a Chromium browser when needed.
4. Double-click **Verify-Prism.bat**. Look for **PASS - 7 checks completed**. If you get a failure, run **Check-System.bat** and follow [repair instructions](SETUP.md).
5. Double-click **Start-Prism.bat** and keep the command window open. Paste the printed local address into Brave if it opens elsewhere.
6. Select **Use example settings** then **Run test**. Open **Changes** and compare the checkout button at both text sizes. Try **Export HTML**. Open the saved file and confirm it contains the expected evidence.
7. Press **Ctrl+C** in the command window to stop Prism. Next time use only **Start-Prism.bat**.

Windows and Brave still need physical verification. Other desktop systems can use [manual setup](SETUP.md). A real page may contain private text, URL paths and screenshots. Use authorized, synthetic examples and inspect reports before sharing.
