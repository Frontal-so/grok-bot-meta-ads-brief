# What the check proves, and what it does not

`npm run check` runs `scripts/check-pack.mjs` with Node 22 or later. There is nothing to install. GitHub Actions runs it on every push and pull request, on Ubuntu and Windows with Node 22 and 24, after checking that every script parses (`.github/workflows/ci.yml`).

**It does not test Grok Bot or Google Sheets.** Google computes the values the Bot reads, and the Bot writes the brief; neither runs in the check. The check makes sure the files you load are the ones these docs describe, and that the Sheet's formulas, computed in Node, give the same results as the engine they follow.

## What it checks

1. **The file list.** The repo holds exactly the files the check lists: no other file, no symbolic link, no backup or stray dotfile, and none of the files this pack replaced.
2. **The text.** No em or en dash in any file. No mention of a Meta connector or Meta's API: this pack reads a Sheet and nothing else. Every repo path a Markdown file names exists.
3. **`package.json`.** No dependencies, and `check` runs the check.
4. **The demo data against `docs/SHEET-CONTRACT.md`.** The header rows; one value row in `demo/snapshot.csv`, in the contract's formats; every date a real day, inside the snapshot window and not after its export; spend and counts as plain numbers; no second row for a campaign and day or for a lead; no `|` or odd spaces in a stage; the demo profile's account, currency and time zone in every row. The workbook's `meta`, `crm` and `snapshot` tabs hold these files cell for cell, as text, and its settings equal `demo/demo-profile.md`.
5. **The workbook's parts.** `demo/demo-sheet.xlsx` is opened as a ZIP with Node's own modules: only the parts a plain workbook needs (no macro, external link or embedded object), the five tabs in order and none hidden, no named ranges, no author, company or manager property, and no em or en dash in any cell or formula.
6. **The formulas.** Every formula in the workbook equals `docs/ANALYSIS-TAB.md`, character for character. Formulas sit on the `analysis` and `calc` tabs only, and the one array formula is where the spec marks it.
7. **The demo's numbers.** `scripts/sheet-math.mjs` computes the workbook's formulas in Node. Every figure and call the brief uses equals `demo/expected-analysis.json` within a relative 1e-9: the sister engine's analysis of the same files. The SHA-256 of each file that analysis was computed from is recomputed and must match.
8. **The expected brief.** The brief rendered from the demo's cells, by the template in `docs/METHOD-IN-GROK.md`, equals `demo/EXPECTED-BRIEF.md` exactly.
9. **The test cases.** For each folder in `tests/vectors`, the check puts that case's data and settings into the demo workbook, computes the formulas and compares the result with the case's `expected.json`. The sister engine wrote each `expected.json`: its figures, calls, findings and report lines, or its refusal. Where this pack is stricter than the engine, the file names the pack's check that must refuse.
10. **The skill's pin and the cell map.** `skills/META-ADS-BRIEF.md` pins the SHA-256 of `docs/METHOD-IN-GROK.md`, so the method cannot change without the skill. Each label in the method's cell map sits where the map says.

The test cases are these: no CRM export (`no-crm`); a CRM export with no lead in the window (`empty-crm-window`, `crm-header-only`); no campaign mapping (`no-mapping`); every lead too young (`all-young`); a low match rate (`low-match-rate`); a low CRM-to-Meta rate for one campaign (`low-crm-to-meta-one`); no target (`no-target`); zero qualified leads, called Watch and Change (`zero-qualified-watch`, `zero-qualified-change`); another account, currency or time zone in the rows (`account-mismatch`, `currency-mismatch`, `timezone-mismatch`); conflicting rows (`conflicting-rows`); a qualified date after the CRM export (`qualified-after-as-of`); a lead ID with `*`, which spreadsheet matching would read as a wildcard (`lead-id-wildcard`); a malformed or missing snapshot (`snapshot-malformed`, `snapshot-missing`); and instruction-like text in a campaign name and a CRM stage, with names built to break the Markdown (`hostile`, `hostile-md`). Each folder holds its `vector.json` (what changes from the demo, and why), its `expected.json`, and only the data files that differ from `demo/`. The pack was built against 70 such cases; the repo keeps these 20.

## What it does not prove

- **Google's values.** `scripts/sheet-math.mjs` is a preflight evaluator of the formula text, written for the functions the workbook uses. It is not Google Sheets, and where Google's behaviour is not documented it takes the cautious reading. Google's own values come only from the live test. `docs/METHOD-IN-GROK.md` ("How close the Sheet is to the engine") names the places where the two could still part.
- **The conversion.** Whether Google reads the workbook's formulas as written (`_xlfn.CHISQ.INV`, the array formula) when the `.xlsx` becomes a Google Sheet, in your Sheet's locale.
- **Grok Bot.** Whether the Bot opens the right Sheet, reads the cells the method names, runs the checks in order, copies the lines exactly, refuses when it should and never writes. Whether a scheduled routine can open the Sheet by itself: Grok's docs do not say (`routines/WEEKDAY-BRIEF.md`).
- **How old an export is.** That depends on the day the Bot runs, so no test case holds it: the Bot counts it (`docs/METHOD-IN-GROK.md`, check 6).
- **The engine itself.** The expected values come from the sister engine, the [Meta Ads Operating System](https://github.com/Frontal-so/meta-ads-operating-system), version 0.1.0; `demo/expected-analysis.json` records the SHA-256 of the engine files used. The check trusts those values and does not run the engine.
- **Your Sheet.** The check reads the demo and the test cases, never your data, and does not look for personal data (`docs/SHEET-CONTRACT.md` asks you to keep it out).
- **Access.** That the Bot's Google account can only view the Sheet. `setup/GROK-BOT-SETUP.md` has a write test and a Drive check you run on your own account.

## The live test

Not yet run. Until it passes, the README says the pack has not been tested live in Grok Bot, and that the Bot is instructed not to write rather than unable to. The live test runs the pack in Grok Bot on a Google Sheet made from `demo/demo-sheet.xlsx`: Google's values against the expected ones, the brief against `demo/EXPECTED-BRIEF.md`, the refusal cases, the instruction-like text, a row inserted in `meta` (the tab must refuse), the Viewer account's write test, a scheduled run and the Sheet's version history.

Before you use your own data, `setup/GROK-BOT-SETUP.md` walks you through the same demo, the write test and the Drive check on your own account.
