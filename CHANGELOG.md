# Changelog

Every report prints the calculator version that produced it. Each release below lists what changed and whether the change can move a calculated result (TDH, flow, dose volume, or a check).

## Release procedure
1. Make the change.
2. Open `tests/run.html` (served from the project folder). All checks must pass, including the active reference cases.
3. Change `VERSION` and `RELEASE_DATE` at the top of `js/calc.js`, and the `?v=` number on the CSS and script links in `index.html` and `design.html` to match (this makes browsers load the new files; the test suite fails if they differ):
   - patch (1.0.**x**): wording, layout or report formatting; no calculated value changes
   - minor (1.**x**.0): new inputs, system types, checks or pumps; existing results unchanged
   - major (**x**.0.0): a change that moves the result of an existing design (method, constant, default K-value or C-factor)
4. Add an entry below. For a major change, list which results move and by how much.
5. Commit, tag the commit with the version (`git tag -a v3.0.0 -m "Release 3.0.0"`), and push to both sites (`git push origin main --follow-tags`, then `git push sludgehammer main --follow-tags`). Both sites publish the new version about a minute later.

## 3.0.0 (2026-12-23)
Major version for the SludgeHammer Design Calculator. Existing designs can change. The TDH & Flow Calculator gives the same results.

What moves in an existing design
- **ABG count.** Each unit used to give its rated airflow at any depth, 80 L/min for the HP-80. It now gives what HiBlow's curve shows at the operating pressure. An HP-80 gives 81.7 L/min at 48 in of liquid depth, 74.6 at 60 in, 67.5 at 72 in and 60.9 at 84 in. The starting example stays at 4 units. Tanks deeper than about 94 in are above the HP-80's maximum pressure and get no result until another blower is picked.
- **Small primary tanks.** BOD₅ removal is now in proportion to the tank's retention. A 1 gal tank used to get the full 25%. At 1,500 GPD, 600 gal now gets 10%, so the treatment zone volume and airflow go up.
- **Total nitrogen.** Nitrogen taken up by biomass now counts only the BOD₅ removed in the treatment zone. It used to count the septic tank's share too. In the starting example the predicted total N without denitrification goes from 38.0 to 44.2 mg/L. For a 20 mg/L target the recirculation goes from 1.8 to 2.4 times the flow. The anoxic volume by rate and the alkalinity used go up as well.
- **Small anoxic zones.** The predicted total N, alkalinity and status now use the volume entered. They used to show the target as met at any size.

Added
- HiBlow blowers are picked from a list of 27 models, with airflow from HiBlow USA's published 60 Hz curves. "Other" takes a typed airflow, which isn't adjusted for depth. Saved designs with a HiBlow name at its rated airflow use the curve. Anything else is kept as typed.
- A design setting for the pressure loss in the air line and diffuser, 0.5 psi to start.
- Treatment zone retention and the air pressure at the blower are next to the totals, in the PDF and in the summary.
- The final clarifier shows its surface overflow rate and the peak flow it can take at the Ten States Standards limit of 1,000 GPD/ft². Solids loading isn't checked.

Fixed
- The status says "Check the design notes" whenever a note needs action. It used to show spare oxygen even when a zone was overloaded or the nitrogen target was missed.
- A total nitrogen target that isn't met now has a design note. The starting example has no total nitrogen target. Turning on denitrification asks for one.
- A blank influent TSS or alkalinity asks for the value. Both used to count as 0.
- With a separate anoxic zone, the carbon available is the BOD₅ left after the septic tank.
- Copy Summary includes the design notes and the predicted total N.
- Loads are called daily averages everywhere. Some lines said peak daily.
- "Tank depth" is now "Liquid depth".
- Sources & Limitations prints the values the design used and names the Ten States Standards sections.
- On a phone, each zone under Zone Volumes is its own block, so the numbers and status aren't cut off.
- The PDF file has a title, and a one-unit design says "1 unit".

Files
- `js/blower-data.js` has the blower curves. `tools/build-offline.py` builds the offline copies in `Share`.

## 2.6.0 (2026-12-22)
Minor version. The formulas are the same, so existing designs give the same results.

SludgeHammer Design Calculator
- A design volume of 0 under Zone Volumes removes that zone. It used to be ignored, and the recommended volume was used with no message. The page, PDF and summary show the zone as removed, and its volume is left out of the total.
- Removing the primary tank also takes out its BOD₅ removal, so the treatment zone load and airflow go up. Removing the anoxic zone takes out denitrification, so the predicted total nitrogen goes up.
- The SludgeHammer Treatment Zone can't be removed, because the ABG units go in it.
- A 0 saved by an earlier version still uses the recommended volume.

## 2.5.0 (2026-12-22)
Minor version. The formulas are the same, so a design with every box filled in gives the same results.

Both calculators
- Number boxes accept a comma between thousands, so "1,200" reads as 1200. They also accept the box's own unit, so "12 ft" in a ft box reads as 12. A box that can't be read as a number, like "1,5" or "12 psi" in a ft box, says so once the box is left. These boxes used to go blank.
- A new input error waits until the box is left, so a half-typed number doesn't flash a message.
- Undo replaces the OK/Cancel boxes. Removing a recent project, deleting a pump, starting a new project over unsaved changes, and resetting the Design Calculator can be undone from the message that follows.

TDH & Flow Calculator
- Opening or starting a project over unsaved changes keeps those changes under Recent projects, so they can still be opened after the Undo message is gone. The list holds the last 10.
- A blank or unreadable point on a pump curve used to be saved as 0. It now stays blank with a message under the box, and the pump isn't used until the point is filled in. Check any pump you added that has a 0 you didn't type.

SludgeHammer Design Calculator
- A blank box is never counted as 0. Without an input it needs, the page shows no result and the message is under the box as well as in the design notes. A blank diffuser height or oxygen reserve used to lower the required airflow with no warning.
- After a reset, Bring Back Last Job opens the job that was there before.
- The screen, PDF and summary say the oxygen demand is based on daily average loads, and that Ten States Standards 92.331 uses the design peak hourly BOD₅.

## 2.4.0 (2026-12-17)
Minor version. The formulas are the same, so existing designs give the same results.

Both calculators
- The starting values are marked as examples, in grey italics, until they are changed. A note above the inputs counts them and has a button to mark the rest as checked. Only the fields the design uses are counted.
- A report, PDF or summary made with example values still in place lists them at the top.
- The screen and the report say what the results have been checked against so far.
- Projects saved with an older version mark the values that are still at their starting value.

TDH & Flow Calculator
- Print report opens the report without printing when example values are left, so the list can be read first.
- Input boxes are 16 px. An iPhone zoomed the whole page when a smaller box was tapped.

SludgeHammer Design Calculator
- The first click on Download PDF or Copy Summary names the example values left. A second click goes ahead.

## 2.3.0 (2026-12-16)
Minor version. The formulas are the same, so existing designs give the same results.

SludgeHammer Design Calculator
- The PDF and the summary aren't made while a needed input is missing or the tank is below the model's minimum depth. A message says what to fix. The PDF used to print with 0.0 CFM and one unit.
- Entries outside the usual range, or a target higher than the influent, now add a design note, and the status says "Check the design notes". The design still runs. The ranges are in `USUAL` in `js/design.js`.
- The status shows the spare oxygen. "Oxygen demand met" was removed because the unit count is rounded up and the demand was always met.
- The BOD₅, TSS, FOG and TKN status says "90% or less" in place of "OK". It describes the removal entered and isn't a predicted result.
- The note under Zone Volumes now says the other zones are at the design flow. It used to say average flow.
- The PDF prints the load conversion as 0.00000834. It used to print as 8.34×10-6.
- The version number is in the page footer, the PDF footer and the summary.

Tests
- `tests/run.html` now checks the Design Calculator (airflow, unit count, zone volumes, denitrification, missing inputs and unusual entries).

## 2.2.1 (2026-12-16)
Patch version. The formulas are the same. Every design that stays within the new limits below gives the same results.

TDH & Flow Calculator
- A very large lateral count, a very long lateral or a very small outlet spacing used to lock up the page, and reloading didn't clear it. These inputs now show an error. The limits are 500 laterals or distribution lines per zone, 5,000 orifices or spray heads per zone, 20,000 drip emitters per zone, and 10,000 ft of head at the zone inlet.
- A size limit, a blank length or a negative length now shows its message next to the field as well as above the results.
- Saved projects can be opened with the keyboard. The project name in Recent projects is now a button that opens the project.
- The page buttons (Start, Parameters, Chart, Report) tell screen readers which page is open.
- The unit on grayed-out pipe fields and the OK and CAUTION labels are darker.
- The Start tab and the report say "For design guidance only. Final designs must meet local regulations."

SludgeHammer Design Calculator
- The PDF library was updated (jsPDF 2.5.1 to 4.2.1, jsPDF-AutoTable 3.8.2 to 5.0.9). The old jsPDF version had published security problems.

Both calculators
- The PDF library and the fonts are now stored with the calculator. Nothing loads from Google or cdnjs, and the PDF works without an internet connection.
- A privacy note says what is saved and where.
- A `LICENSE` file states the copyright and lists the licenses of the PDF library and fonts.

## 2.2.0 (2026-12-16)
Minor version. The formulas are the same, so a design with every input filled in gives the same results.

TDH & Flow Calculator
- A blank static head, discharge assembly, force main or manifold length is now an error. It used to count as zero, which made the TDH too low. A typed 0 is still accepted. A negative length is also an error.
- There is a new caution when the force main is set to drain back and the fittings include a check valve.
- A new project starts with a 2 in LPD manifold and with drainback off, so the starting example raises no cautions. Saved projects keep their own values.
- The Start tab now lists only Hazen-Williams, which is the friction method used.
- Labels say "pump to valve" only when the design has an indexing valve.
- Help text and units are darker, and every field on the Parameters and Chart tabs is tied to its label for screen readers.
- The header uses two rows on narrow windows, so the title no longer covers the tabs.
- HTML in a project file's number and list values is removed when the file is opened.
- The note on pipe inside diameters now says they use the minimum wall. The diameters did not change.

SludgeHammer Design Calculator
- A blank influent BOD₅, TKN or FOG now shows "Check inputs" when the design uses it. It used to count as zero and could still show "Oxygen demand met".
- The starting example has new round numbers, and its TKN target is now below its total nitrogen target.
- Reset to Defaults asks before it clears the project.
- The page and the PDF now say that airflow is corrected by alpha only, not for dissolved oxygen, beta or temperature.
- The grease interceptor note now says which parts of the older UPC Appendix H formula are used.
- The footers and the PDF use the full company name.

## 2.1.0 (2026-12-15)
Minor version. No calculated values change.

- Added a SludgeHammer brand. Opened from a SludgeHammer web address, the calculator shows SludgeHammer names, logo and colors. Any other address shows Hydro-Action (`js/brand.js`). The brand name appears in the report header, the "Calculated with" line, the page title and the Start page. Saved projects and exported files work the same for both brands. The SludgeHammer site is published from a second repository (Hydro-Action/sludgehammer-calculator) to https://calc.sludgehammer.net.
- Added the SludgeHammer Design Calculator to the SludgeHammer site (`design.html` and `js/design.js`). A shared header switches between Treatment Design and Pump TDH & Flow. Its calculations are the same as the earlier standalone version. It now has a light theme only and saves its PDF straight to the computer.
- With the SludgeHammer brand, the TDH & Flow Calculator now looks like the Design Calculator. It uses Fira Sans, orange #F7982A, a black tab bar and results panel, the sludgehammer.net logo, and black table headers in the report.
- Minus signs now print correctly in the Design Calculator PDF. They used to print as a quote mark with the letters spread apart. The predicted total nitrogen prints on its own line, and a blank project name prints as "Untitled project".
- In the Design Calculator, Total N shows "Over recirculation limit" when the target needs more recirculation than the 4× limit. It used to show "Met by denitrification".
- On phones, the calculator title and the buttons at the top fit the screen width.

## 2.0.0 (2026-11-20)
Major version: TDH results change for designs with a manifold or spray header (inlet tee added).

- **Changes results:** a tee at the manifold or spray header inlet (flow through branch, K = 1.8) is now included in the TDH wherever a manifold serves two or more laterals or lines. It is computed at the manifold inlet velocity (each half when center-fed) and shown as its own line in the TDH summary and report. Typical increase: about 1 ft for the default 4-lateral LPD (1-1/2" manifold, 5.9 ft/s); under 0.2 ft for drip; none for a single lateral or single spray line.
- Printed report layout: page 1 is the summary page (results, schematic, pump table) and Methods starts on page 2; tables, equation groups, the dosing table, and the notes with the signature block stay together on one page (tables over 24 rows split with the header row repeated); every page has a footer with the project name and "Page X of Y"; tighter row spacing on paper; system curve points print as a compact horizontal table under the chart.
- Report wording: removed the note about pipe inside diameters; the outlet-spacing note and the TDH equation's terms appear only where they apply; the pipe volume subtotals are labeled for designs without an indexing valve or distribution network.
- A link ending in `#params`, `#chart` or `#report` opens that tab.
- LPD minimum dose as a multiple of lateral volume now defaults to 0, which turns the minimum dose check off. Enter a value (for example 5) to check the net dose against it. Projects saved with a value keep it.
- The design settings card was removed. Hazen-Williams C = 150, the standard fitting K-values, and the 2–5 ft/s velocity guidelines are fixed. Projects saved with other values are recalculated with these when opened.
- The high manifold velocity caution is shortened to the velocity, the 5 ft/s guideline, and "increase the manifold size".
- Velocity cautions and the report say that velocity limits are for surge (maximum) and settling (minimum), and that friction at the actual velocity is already in the TDH.

## 1.0.0 (2026-11-12)
First numbered release.

- System types: low pressure distribution, drip (dosing and flushing), spray, non-pressurized (pump to gravity / distribution box), discharge to an outfall or pressurized sewer main, and other pressurized device.
- Friction by Hazen-Williams or Darcy-Weisbach; fittings by K-value; indexing valve and supplemental device losses scaled from a reference flow.
- Timed or demand dosing, pipe volumes, drainback, and pump run time.
- System curve, pump library (built-in pumps from the `Pumps` folder, plus user pumps), operating points, Find Pumps, and the drip/spray field-pressure check.
- Calculation report with schematic, equations, design checks, and notes.
- The report header and footer show the calculator version and release date. Exported project files record the version they were saved with; opening a file saved with a different version shows a message.
- Input plausibility cautions: values that are valid but outside the usual range (for example, emitter spacing entered in feet, emitter flow in gpm, a 500 ft static head) raise a "Check the input" caution. The ranges are in `PLAUSIBLE` in `js/calc.js`. Nothing is blocked.
- Reference-case tests (`tests/reference-cases.js`) for comparing results with outside answers. Three hand-calculation cases are active.
