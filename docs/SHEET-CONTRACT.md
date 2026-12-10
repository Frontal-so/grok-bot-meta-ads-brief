# The Sheet contract

The Bot reads one private Google Sheet. You, or a tool you choose, fill it; this pack never does. This page says exactly what the Sheet must hold, and what makes the Bot refuse.

The columns are the [Meta Ads Operating System](https://github.com/Frontal-so/meta-ads-operating-system)'s, unchanged (its `docs/DATA.md`), so a file with these headers serves both. The sister can map other headers when it imports a file; this Sheet cannot, so row 1 of each tab must hold these headers exactly. The rules that judge the numbers are its `METHOD.md`. The freshness limits and the Sheet rules on this page are this pack's own rules, not `METHOD.md` rules: they are labelled so.

## The Sheet

- One Google Sheet per ad account, made from `demo/demo-sheet.xlsx` (see `setup/GROK-BOT-SETUP.md`).
- Five tabs, named exactly: `analysis`, `meta`, `crm`, `snapshot`, `calc`. No other tab and no hidden tab. You fill `meta`, `crm` and `snapshot`, and type the settings at the top of `analysis`; the rest of `analysis` and all of `calc` are formulas (`calc` holds one helper row per data row, so `analysis` stays short enough to read).
- The Bot opens it by its file ID from your private profile, never by its name. The file ID is the part of the Sheet's address between `/d/` and the next `/`.
- Capacity: up to 2,000 rows in `meta`, 4,000 rows in `crm` and 20 campaigns in the analysis window. Past that, the `analysis` tab refuses rather than leave rows out.
- Never insert, delete or move rows or columns in `meta`, `crm` or `snapshot`: clear the cells and paste instead. The `calc` tab reads each data row by its row number, so an inserted or deleted row would shift what it reads. The `analysis` tab refuses a row inserted or deleted below a header row (pack rule); to recover, make the Sheet again from `demo/demo-sheet.xlsx` and paste the data.
- Nothing outside the contract: no column after J in `meta`, after E in `crm` or after E in `snapshot`, and no `snapshot` row after row 2. The `analysis` tab refuses any it finds (pack rule). It looks up to column Z, and down to row 2,001 in `meta`, row 4,001 in `crm` and row 1,000 in `snapshot`; data further out is neither checked nor read by any formula.
- The Sheet's locale must write numbers as `1,234.50`: a point before the decimals and a comma between thousands (File, Settings, Locale), such as United States or United Kingdom. The `analysis` tab checks both, because the brief writes money in that format.

## Who decides the brief

Whoever can edit the Sheet decides what the brief says: the data, the settings and the formulas alike. The Bot reads the values the cells show; it cannot tell a value a formula computed from one someone typed over it. So:

- Only the people who fill the data should have edit access, and they edit `meta`, `crm` and `snapshot` only.
- Protect the `analysis` and `calc` tabs so that only you, the owner, can edit them (Data, Protect sheets and ranges, "Only you"). Google's own words: protection "shouldn't be used as a security measure"; it stops slips, not an editor who means it, and never the owner.
- The Bot's own account has Viewer access only (`setup/GROK-BOT-SETUP.md`).
- Look at the Sheet's version history (File, Version history) when a brief surprises you: it shows who changed which cells, and when. It needs edit access, so the owner checks it, not the Bot.

## How values are written

- **IDs stay text**, exactly as exported: `account_id`, `campaign_id`, `lead_id`. Meta's campaign IDs run to 18 digits, and a spreadsheet that stores them as numbers loses the last digits, so two campaigns can merge. The `analysis` tab refuses an ID stored as a number. The demo workbook stores every data cell as text; keep yours that way.
- **Dates** are `YYYY-MM-DD` and a real calendar day (`2026-02-30` is refused). Text or a Sheets date both work.
- **Numbers.** Spend is 0 or more with at most one decimal point; leads, impressions and clicks are whole numbers, 0 or more. A number typed as text must be a plain decimal such as `1234.50`: a thousands separator, currency sign, percent sign, exponent or minus sign is refused. A cell Google stores as a number is read by its value, whatever its display format, so `1234.5` shown as `$1,234.50` reads as `1234.5`. A number with more than 15 digits is refused, every digit counted, leading and trailing zeros too (pack rule: a spreadsheet keeps 15 significant digits).
- **Paste values, not formulas, into `meta` and `crm`.** A formula's value there is read like a typed value; the tab does not check those cells for formulas.
- **Type the settings and the `snapshot` values; never use a formula there.** The `analysis` tab refuses a formula in any setting or `snapshot` value (pack rule): a formula such as `NOW()` in `meta_exported_at` would make every export look fresh.
- **Keep personal data out.** No names, email addresses or phone numbers: the analysis needs none of them. The tab does not look for them, so this one is yours to keep.

## The `meta` tab

Row 1 holds these ten headers, in this order, and nothing else above the data. Then one row per campaign per day: export at campaign level with a breakdown by day and no other breakdown.

| Column | Header | What it holds |
|---|---|---|
| A | `account_id` | The ad account ID, with or without `act_` |
| B | `campaign_id` | The campaign ID, as text |
| C | `campaign_name` | The campaign name (shown in the brief, never used to join) |
| D | `date` | The day |
| E | `currency` | Three capital letters, such as `USD` |
| F | `timezone` | The ad account's time zone, its IANA name spelled exactly, such as `Europe/Madrid` |
| G | `spend` | Amount spent |
| H | `leads` | Leads Meta reports |
| I | `impressions` | Impressions |
| J | `clicks` | Link clicks |

Refused (the whole brief, with the reason):
- a row whose account, currency or time zone differs from the `analysis` tab's settings. Accounts compare as the sister engine compares them: the ends trimmed and a leading `act_` (any case) removed, so `act_123` and `123` are the same account;
- a row with no account or campaign ID, a malformed date or a malformed number;
- a campaign ID containing `*`, `?` or `~`, or two campaign IDs in the window that differ only by letter case (pack rule: spreadsheet matching reads those as wildcards and ignores case);
- a campaign name containing a tab or a line break (pack rule: it would break the brief's lines);
- two rows for the same campaign and day. The sister repo merges two identical rows; this pack refuses them too, so remove the duplicate (pack rule);
- a date outside the snapshot window, or after the Meta export date.

## The `crm` tab

Row 1 holds these five headers, `qualified_date` included even when its column is empty. Then one row per lead.

| Column | Header | What it holds |
|---|---|---|
| A | `lead_id` | The lead's ID (Meta's lead ID if you store it), as text |
| B | `campaign_id` | The Meta campaign that brought the lead in; empty if unknown |
| C | `stage` | The lead's current stage |
| D | `created_date` | The day the lead was created |
| E | `qualified_date` | Optional: the day the lead first reached a qualified stage. Leave the cells empty if your CRM cannot export it |

- Campaigns and leads are joined on the campaign ID only, never on names. A lead with no campaign ID stays unmatched; it is never guessed.
- A lead counts as qualified if it has a `qualified_date` or sits in a qualified stage now (any case).
- Export only this ad account's Meta leads, every campaign, for the same dates as the `meta` tab (the sister's `docs/DATA.md` has a worked example). A lead from another source counts as unmatched and lowers the match rate.
- **No CRM export:** leave the `crm` tab with its header row only and `crm_as_of` empty. Every campaign gets **Connect CRM** and the brief shows Meta's figures only.
- **A CRM export with no leads in it:** the header row only, with `crm_as_of` filled. The brief says the export has no leads created in the window and every campaign gets **Check mapping**, as the sister engine does.

Refused: a lead with no ID or no stage; a lead ID or campaign ID containing `*`, `?` or `~` (pack rule: spreadsheet matching reads those as wildcards); a stage that contains `|` (pack rule: the analysis tab uses it as a separator), two spaces in a row, a tab, a line break or a no-break space (pack rule: Sheets and the sister engine trim those differently); a malformed date; a `qualified_date` before its `created_date`; a `created_date` or `qualified_date` after `crm_as_of`; two rows for the same lead, or two lead IDs that differ only by letter case (the sister merges identical rows; this pack refuses them, pack rule); `crm` rows with `crm_as_of` empty.

## The `snapshot` tab

Row 1 holds five headers; row 2 holds their values. Nothing else.

| Header | Format | What it holds |
|---|---|---|
| `meta_exported_at` | `YYYY-MM-DDTHH:MM:SS`, as text | When the Meta rows were exported, in local time in the reporting time zone, with no offset and no `Z` (an offset is refused, pack rule) |
| `crm_as_of` | `YYYY-MM-DD` | The day the CRM rows were exported; empty only when there is no CRM export |
| `timezone` | IANA name | The reporting time zone; must equal the `analysis` tab's setting |
| `window_start` | `YYYY-MM-DD` | The first day both exports cover |
| `window_end` | `YYYY-MM-DD` | The last day both exports cover |

If you keep your data as CSV files, keep the same five fields in a sidecar file with the same header row and one value row, like `demo/snapshot.csv`, and paste it into the tab. Never add a header row to the `meta` or `crm` data.

## Freshness: what makes the Bot refuse

These are pack rules, not `METHOD.md` rules. The sister repo has no rule for how old an export may be; it takes the CRM export date at import.

**Checked by the `analysis` tab** (formulas, so the Bot only reads the verdict):
- a snapshot value is missing, malformed or a formula (`crm_as_of` may be empty only with no `crm` rows);
- `window_start` is after `window_end`;
- `window_end` is after the Meta export date (the date part of `meta_exported_at`) or after `crm_as_of`;
- `analysisFrom` or `analysisTo` falls outside `window_start` to `window_end`;
- a `meta` date is outside the window or after the Meta export date;
- a `crm` date is after `crm_as_of`;
- the snapshot time zone differs from the settings.

**Checked by the Bot against the current date and time** (a formula cannot be trusted to know when the Sheet last recalculated, so this step is the Bot's, done the same way every time):
- `meta_exported_at` is later than now, or `crm_as_of` is after today, in the reporting time zone: refuse;
- the age of each export date, counted in weekdays: the number of Monday-to-Friday dates after it, up to and including today. Saturdays and Sundays never count; public holidays do count, as any other weekday. A Friday export read on Monday is 1 weekday old, and an export made today is 0. Over the limit in your profile (`metaMaxAgeWeekdays`, `crmMaxAgeWeekdays`; the template sets 1 for both, ours, no source) refuses. With no CRM export, only the Meta age is checked.

The brief prints both dates, today's date and both ages, so you can check the Bot's count.

## The analysis window

The same rule as `METHOD.md` section 1.8: the window runs from the earliest `meta` date (or `analysisFrom`, if you set it) to `crm_as_of` minus `rules.conversionLagDays`, so leads too young to have been worked are left out, spend and leads alike. Set `analysisFrom` after a significant edit (`METHOD.md` section 2.5). Set `analysisTo` only to include younger leads on purpose; the brief then says how many are younger than the lag. Both must fall inside the snapshot window (pack rule).

## The `analysis` tab

The top block holds your settings: type them once, equal to your private profile. Everything below them is formulas: the checks, the window, coverage, each campaign's figures, its range and its call, and the brief's own lines. The Bot reads these cells and never recomputes them. `docs/ANALYSIS-TAB.md` lists every formula, and `docs/METHOD-IN-GROK.md` says which cell the Bot reads for what.

Two refusals guard the places where Google and the sister engine could part: a number with more than 15 digits, and a campaign whose range ends within one part in a billion of the target, where rounding could flip its call (both pack rules).

## The private profile

Keep it outside the repo and outside the Sheet: `setup/account-profile.template.md` is the form. The `analysis` tab's settings must equal it; the Bot refuses when they differ.

| Field | Default | Where the default comes from |
|---|---|---|
| `sheetFileId` | none | Your Sheet |
| `company` | none | You (the brief's heading, plain text on one line: `docs/METHOD-IN-GROK.md`, check 1) |
| `offer`, `icp` | none | You (used only by the optional X skill's search) |
| `accountId`, `currency`, `timezone` | none | Your ad account |
| `rules.targetCostPerQualified` | none | `METHOD.md` section 2.2; without it no Keep or Change, only **Set target** |
| `rules.confidence` | 0.8 | Ours; the interval is Garwood's (`METHOD.md` section 2.3) |
| `rules.conversionLagDays` | 14 | Ours, no source (`METHOD.md` section 1.8) |
| `rules.minCrmMatchRate` | 0.8 | Ours, no source (`METHOD.md` section 1.7) |
| `rules.minCrmToMetaRate` | 0.8 | Ours, no source; not Meta's 60% Lead Coverage (`METHOD.md` section 1.7) |
| `qualifiedStages` | qualified, meeting, opportunity, won | Ours (`METHOD.md` section 9); one to eight stage names (an empty list refuses, pack rule), none with `\|`, two spaces in a row, a tab or a no-break space |
| `analysisFrom`, `analysisTo` | none | `METHOD.md` sections 1.8 and 2.5; inside the snapshot window (pack rule) |
| `metaMaxAgeWeekdays` | 1 | Pack rule, ours, no source |
| `crmMaxAgeWeekdays` | 1 | Pack rule, ours, no source |

The settings are the sister's `config.json` fields this brief uses, with its defaults and labels (`METHOD.md` section 9). Its `dailyBudgetLimit`, meeting and opportunity stages, approved claims, privacy URL and brand serve its plans and ads, which this pack does not make.
