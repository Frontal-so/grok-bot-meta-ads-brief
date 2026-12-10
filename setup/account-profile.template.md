# Account profile (private copy)

Copy this file, fill it, and keep the copy outside any public repository and outside the Sheet. It holds no credentials and no lead data: no names, email addresses or phone numbers.

The Bot reads this profile first on every run. The settings in the Sheet's `analysis` tab must equal the ones below, value for value; when they differ, the Bot refuses and says which one. `docs/SHEET-CONTRACT.md` explains each field.

## The Sheet

- sheetFileId: 
  (the part of the Sheet's address between `/d/` and the next `/`; the Bot opens this file and no other)

## The business

- company: 
  (the brief's heading, printed as written: plain text on one line, with no backslash, backtick, `*`, `_`, `[`, `]`, `<`, `>`, `#` or `|`)
- offer: 
- icp: 
  (who the offer is for. `offer` and `icp` are used only by the optional X skill, never by the brief)

## The ad account

- accountId: 
- currency: 
  (three capital letters, as in the Meta export)
- timezone: 
  (the ad account's IANA time zone, spelled exactly as in the Meta export, such as `Europe/Madrid`. Set the Bot's own time zone to the same place)

## The method's settings (`METHOD.md` section 9)

- rules.targetCostPerQualified: 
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

- metaMaxAgeWeekdays: 1
  (default 1: pack rule, ours, no source. Weekdays after the Meta export date, up to and including today)
- crmMaxAgeWeekdays: 1
  (default 1: pack rule, ours, no source. Weekdays after `crm_as_of`, up to and including today)

## The brief

- schedule: every weekday at 8:00 AM
- reviewer: 
  (the person who reads the brief and decides; the Bot proposes, a person acts)
