# Account profile: the demo

The profile for the demo Sheet made from `demo/demo-sheet.xlsx`: the repo's profile template (`setup/account-profile.template.md`) filled with the demo settings, which equal the settings in the demo workbook's `analysis` tab. Fill in `sheetFileId` and give the Bot this profile to try the brief on the demo. Never use it for a real account: its freshness limits let the old demo exports through.

The Bot reads this profile first on every run. The settings in the Sheet's `analysis` tab must equal the ones below, value for value; when they differ, the Bot refuses and says which one. `docs/SHEET-CONTRACT.md` explains each field.

## The Sheet

- sheetFileId: 
  (the ID of your own copy of the demo Sheet: upload `demo/demo-sheet.xlsx` to Google Drive, open it as a Google Sheet and copy the part of its address between `/d/` and the next `/`)

## The business

- company: Example Ops (demo)
  (the brief's heading)
- offer: Workflow review
- icp: Operations leaders at B2B companies with 50 to 500 employees
  (who the offer is for. `offer` and `icp` are used only by the optional X skill, never by the brief)

## The ad account

- accountId: act_000000000
- currency: USD
  (three capital letters, as in the Meta export)
- timezone: UTC
  (the ad account's IANA time zone, spelled exactly as in the Meta export, such as `Europe/Madrid`. Set the Bot's own time zone to the same place)

## The method's settings (`METHOD.md` section 9)

- rules.targetCostPerQualified: 150
  (no default. Work it out as `METHOD.md` section 2.2 shows. Left empty, every campaign gets **Set target** instead of Keep or Change)
- rules.confidence: 0.8
  (default 0.8: ours; the interval is Garwood's)
- rules.conversionLagDays: 14
  (default 14: ours, no source. Set it to your usual days from lead created to qualified stage)
- rules.minCrmMatchRate: 0.8
  (default 0.8: ours, no source)
- rules.minCrmToMetaRate: 0.8
  (default 0.8: ours, no source; not Meta's 60% Lead Coverage)
- qualifiedStages: qualified, meeting, opportunity, won
  (default: ours. Your CRM's stage names, any case, one to eight; none with `|`, two spaces in a row, a tab or a no-break space)
- analysisFrom: 
  (optional, `YYYY-MM-DD`: set it after a significant edit, `METHOD.md` section 2.5. Inside the snapshot window)
- analysisTo: 
  (optional, `YYYY-MM-DD`: leave empty so leads too young to judge are left out. Inside the snapshot window)

## Freshness (pack rules, not `METHOD.md` rules)

- metaMaxAgeWeekdays: 9999
  (demo only, so that the demo's Meta export, dated 2026-11-30, still passes. A real profile keeps the default 1, a pack rule; the brief still prints both ages)
- crmMaxAgeWeekdays: 9999
  (demo only, so that the demo's CRM export, dated 2026-11-29, still passes. A real profile keeps the default 1, a pack rule; the brief still prints both ages)

## The brief

- schedule: every weekday at 8:00 AM
- reviewer: 
  (the person who reads the brief and decides; the Bot proposes, a person acts)
