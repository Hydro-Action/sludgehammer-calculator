# TDH & Flow Calculator (Hydro-Action and SludgeHammer)

Pump sizing (design flow + total dynamic head) for wastewater dispersal systems, with a printable calculation report.

## Running it
- **Online:** https://hydro-action.github.io/tdh-calculator/ (always the current release).
- **Offline:** download or copy the folder and double-click `index.html`. It opens in your web browser and needs no installation. Both calculators work without an internet connection. Edge or Chrome is recommended.

Saved projects and user-added pumps are stored in the browser for the address the calculator was opened from. The online copy and an offline copy keep separate lists; use **Export** to move a project between them.

## Tabs
- **Start**: recent projects, New / Open / Browse, project information, project type, and system type.
- **Parameters**: inputs on the left. The calculations, friction losses, cautions, TDH summary, pipe volumes, and dosing update as you type.
- **Chart**: system curve, pump curves from your library, operating points, and **Find Pumps** (GPM + TDH + % margin).
- **Report**: the calculation report. Click **Print / Save as PDF**.

## System types
| Type | Method |
|---|---|
| Low Pressure Distribution | Orifice-by-orifice step analysis of each lateral (q = 19.64·Cd·d²·√h), with the manifold solved so the most critical orifice gets the design residual head |
| Drip | PC (constant q) or non-PC (q = k·Pˣ) emitters, a dosing condition, and a field-flushing condition (flush velocity + return manifold/line losses). The pump must meet both points |
| Spray | Heads modeled as q = k·Pˣ from the rated flow and pressure |
| Non-pressurized | Pump to a distribution box or gravity system, with a known flow and residual head |
| Discharge: outfall or sewer main | **Open outfall:** head at the outlet = tailwater + exit loss (K·v²/2g). **Pressurized sewer main tie-in:** designed to the main's maximum pressure at the connection. It also checks the required pump shutoff head and, if a minimum pressure is entered, the pump runout point on a second system curve |
| Other device | Any device with a known flow and pressure requirement |

Friction is calculated with Hazen-Williams, C = 150 for PVC. Fittings use the standard K-values listed in the report (90° elbow 0.9, 45° elbow 0.4, tee run 0.6, tee branch 1.8, open ball/gate valve 0.2, swing check 2.5, union/coupling 0.08). Where a manifold (or spray header) serves two or more laterals, a tee at its inlet (flow through branch, K = 1.8) is added automatically at the manifold inlet velocity; it is listed as its own line in the TDH. Velocity guidelines are 2 ft/s minimum (scouring) and 5 ft/s maximum (surge); they raise cautions and do not change the TDH. These values are fixed and are not user inputs; they are set in `defaultState()` in `js/app.js` and `FITTINGS` in `js/calc.js`. Projects saved with other values are recalculated with these when opened.
Indexing valve and supplemental device losses (flow meters, filters, regulators, etc.) are entered at a reference flow and scaled by (Q/Qref)².

## Saving
- **Save** (Ctrl+S) keeps the project in this browser's Recent Projects list.
- **Export** downloads a `.tdh.json` file. Open it later with **Browse…** on the Start tab.

## Pump library
Pumps are grouped by category on the Chart tab. The categories are high-head effluent (filtered), effluent, sewage/solids-handling, grinder, and other. **Find Pumps** can be limited to one category.

- **Built-in pumps** ship with the app in `js/pump-data.js` and are read-only. They come from the spec sheets in the `Pumps` folder. Currently included:
  - **High-head effluent (filtered):** Ashland CPM Series 10CPM, 20CPM, 20+CPM, 30CPM.
  - **Effluent:** Liberty FL30, FL50, FL60, FLH60, FL100, FL150 and FL200; Barnes SP33.
  - **Sewage / solids-handling:** Liberty LE40; Zoeller 264 Waste-Mate (M/N/BN/D/E/BE264).

  The Zoeller points come from its published flow/head table. The others were read from the published graphs and are approximate. Each pump's source note says which.
- **Your own pumps:** Chart → **Manage pump library…** → **+ New pump**, or use **Duplicate to edit** on a built-in pump. These are saved in the browser. Use **Export my pumps** / **Import…** to share them.
- To add a built-in pump, add an entry to `js/pump-data.js` with its category, manufacturer, hp, solids handling, order numbers, source document, and curve points.

## Branding
The calculator has two brands, Hydro-Action and SludgeHammer. Both use the same calculations, pumps, tests and version number. Only the names, logos and colors change. `js/brand.js` picks the brand from the web address. A host name with "sludgehammer" in it gets SludgeHammer, and every other address gets Hydro-Action. To see a brand on this computer, add `?brand=sludgehammer` or `?brand=hydroaction` to the address.

Hydro-Action uses the hydro-action.com colors (blue #1B75BC and #5697D1, green #006738 and #3B8E57, navy #0C222E) and fonts (Public Sans for headings, Source Sans for body text). The fonts for both brands are in the `fonts` folder. The logo is `img/logo.svg`. If that file is missing, the page loads the logo from hydro-action.com.

SludgeHammer matches sludgehammer.net and the SludgeHammer Design Calculator. It uses orange #F7982A, black #111, slate #4B5557 and Fira Sans. Write "SludgeHammer®" the first time the name appears, and use SludgeHammer Group, Ltd. as the company name. The page footers and the Design Calculator PDF say "SludgeHammer Group, Ltd., a subsidiary of AK Industries". The logo is `img/sludgehammer-web-logo.svg`, copied from sludgehammer.net. The report prints it 0.6 in high, which is above the 1/2 in minimum in the graphic standards. Orange is used for fills, rules and text on black. Links on a white background use a darker orange (#9A5200) so the text is easy to read.

### Two calculators on the SludgeHammer site
The SludgeHammer site has two calculators that share one header and footer (`css/sh-site.css` and `js/sh-site.js`). The header is a white bar with the logo and a switch between Treatment Design and Pump TDH & Flow. The footer is a black bar.

`design.html` and `js/design.js` are the SludgeHammer Design Calculator. It sizes the ABG count, airflow, treatment zone volumes and grease interceptor. Its page styles are inside `design.html`. The PDF is built with jsPDF and jsPDF-AutoTable, which are in `js/vendor`. Inputs are saved in the browser under the key `shcalc1`.

Blower airflow comes from `js/blower-data.js`, which has the 60 Hz curve and maximum pressure of each HiBlow model. The operating pressure is the diffuser submersion at 0.0361 psi per inch plus the air line and diffuser loss in Design Settings. The HiBlow sheets are the manufacturer's documents, so they aren't in the repository.

`index.html` is this TDH & Flow Calculator, shown in the SludgeHammer colors and fonts.

The Hydro-Action brand hides the header and footer. To test on this computer, open `http://localhost:8765/design.html?brand=sludgehammer`. The switch carries `?brand=` over to the other page.

To change a brand's names or logo files, edit its entry in `js/brand.js`. The brand colors are in `css/app.css` under `html.brand-<id>`.

## Input checks
Values that are valid but outside the usual range for onsite dispersal raise a **Check the input** caution in the results and the report. These catch typos and unit mix-ups, such as emitter spacing entered in feet instead of inches, emitter flow in gpm instead of gph, or a float drawdown height in feet. Nothing is blocked; if the value is correct, the caution can be ignored. The ranges are listed in `PLAUSIBLE` near the top of the checks in `js/calc.js` and should be reviewed by the engineer responsible for the tool.

The Design Calculator has its own ranges, in `USUAL` in `js/design.js`.

Size limits are different. They stop the calculation, because a mistake such as an extra zero in the lateral count could lock up the page. They are `MAX_LINES`, `MAX_OUTLETS`, `MAX_EMITTERS` and `MAX_HEAD` in `js/calc.js`.

## Copyright and licenses
`LICENSE` has the copyright notice. The license files for jsPDF are in `js/vendor`, and the ones for the fonts are in `fonts`. Check https://osv.dev for jsPDF security notices before each release.

## Versions
The version number and release date are set at the top of `js/calc.js` and printed in the app header, the report header, and the report footer. The Design Calculator shows them in its page footer and PDF footer. They are there so a printed report can be traced to the calculator release that produced it. Exported project files record the version they were saved with. `CHANGELOG.md` lists each release and the release procedure.

## Publishing
The same files are published to two sites.

| Site | Address | Repository | How it publishes |
|---|---|---|---|
| Hydro-Action | https://hydro-action.github.io/tdh-calculator/ | https://github.com/Hydro-Action/tdh-calculator | GitHub Pages from the `main` branch |
| SludgeHammer | https://calc.sludgehammer.net | https://github.com/Hydro-Action/sludgehammer-calculator | GitHub Actions (`.github/workflows/sludgehammer-pages.yml`) on each push to `main` |

Both repositories are public and hold the same files. `js/brand.js` picks the brand from the address. In this folder the Hydro-Action repository is the git remote `origin` and the SludgeHammer repository is the remote `sludgehammer`. Each site updates about a minute after a push, and users get the new version the next time they load the page.

To publish a change (a new pump, a fix):
1. Make the change and run `tests/run.html`. All checks must pass.
2. Follow the release steps in `CHANGELOG.md` (version number, `?v=` links, changelog entry).
3. Commit and push to both repositories:
   ```
   git add -A
   git commit -m "Describe the change"
   git tag -a v3.0.0 -m "Release 3.0.0"
   git push origin main --follow-tags
   git push sludgehammer main --follow-tags
   ```
   The tag needs `-a`. `--follow-tags` skips a tag made without it.

   The push has to be signed in as Hydro-Action. If it fails with error 403, git is using another GitHub account. Run `gh auth switch --user Hydro-Action`, then push with the GitHub CLI sign-in:
   ```
   git -c credential.https://github.com.helper= -c credential.https://github.com.helper='!gh auth git-credential' push origin main --follow-tags
   git -c credential.https://github.com.helper= -c credential.https://github.com.helper='!gh auth git-credential' push sludgehammer main --follow-tags
   ```
The SludgeHammer address needs a DNS record at the sludgehammer.net DNS host. The record is type `CNAME`, name `calc`, value `hydro-action.github.io`. In the SludgeHammer repository, Settings > Pages has the source set to "GitHub Actions", the custom domain set to `calc.sludgehammer.net`, and "Enforce HTTPS" turned on.

To work on a change without publishing it, commit on a separate branch (`git switch -c my-change`) and merge it into `main` when it is ready.

The manufacturer spec sheets in `Pumps` are kept on the local computer only (they are listed in `.gitignore`), because they are the manufacturers' documents. `js/pump-data.js` records the source document for each built-in pump.

## Tests
`tests/run.html` runs the automated test suite (`tests/tests.js`). It must be opened through a local web server, the same way the app is previewed. The suite covers:
- Every system type across a matrix of options (about 1,200 scenarios). Each result is compared with independent hand-calculation formulas, and the generated report is checked against the results: TDH table rows sum to the total, and the summary matches.
- Invalid inputs (each must give a clear error, not a crash) and inputs that must raise a caution.
- Input plausibility cautions: defaults raise none, and each unit mix-up case raises one.
- Engineering trend checks, such as longer pipe giving higher TDH, and textbook hand calculations.
- SludgeHammer Design Calculator: inputs are typed into `design.html` and the results on the page are compared with separate formulas. Missing inputs must stop the PDF, and unusual entries must raise a design note.
- Pump library checks: curve shape, operating points, and drip/spray over-pressure.
- **Reference cases** (`tests/reference-cases.js`): designs with an answer from outside this calculator (hand calculations, PumpSelect, design manuals, manufacturer tools, past sealed designs). The test page shows each one as expected vs. calculated. A case starts as *pending* (listed, not enforced); once any difference is explained, set it to *active* so a later change that moves the answer fails the suite. Instructions are at the top of the file.

Run it after any change to the calculations, and before every release.

## Files
- `js/brand.js`: brand (Hydro-Action or SludgeHammer) picked from the web address
- `design.html`, `js/design.js`: SludgeHammer Design Calculator
- `js/blower-data.js`: HiBlow pressure and airflow curves for the Design Calculator
- `tools/build-offline.py`: builds the offline copies in `Share`, one file each. Run it from the project folder after a release
- `css/sh-site.css`, `js/sh-site.js`: SludgeHammer site header (logo, calculator switch) and footer
- `img/sludgehammer-web-logo.svg`: SludgeHammer logo (from sludgehammer.net)
- `js/calc.js`: hydraulics engine (no UI code)
- `js/report.js`: report generator
- `js/chart.js`: SVG chart
- `js/app.js`: user interface
- `css/app.css`: styles, including print styles
- `tests/run.html`, `tests/tests.js`, `tests/reference-cases.js`: test suite and reference cases
- `CHANGELOG.md`: release history and release procedure
