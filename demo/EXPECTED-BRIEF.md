# The expected brief for the demo

The brief the Bot should write from the demo Sheet (made from `demo/demo-sheet.xlsx`) with the demo profile (`demo/demo-profile.md`), by the rules in `docs/METHOD-IN-GROK.md`. Every figure, call and sentence in it comes from `demo/expected-analysis.json`, the sister engine's analysis of the demo files, and equals the demo workbook's own cells; `npm run check` compares the three.

Three values depend on the day the Bot runs, so they stay in braces here: `{today}`, `{Meta age}` and `{CRM age}` (the two ages in weekdays, which the Bot counts). Everything else should match the Bot's brief exactly. The block shows the text itself, backslashes included; the Bot's reply shows the same text as formatted Markdown.

What to check first: the findings open with the flip (the campaign with the cheapest leads is not the one with the cheapest qualified leads), the proposed actions are at most three and name no budget amount, and the calls in the table are the tab's words.

```markdown
# Meta Ads Brief: Example Ops (demo), {today}

Account act_000000000 | 2026-10-05 to 2026-11-15 | UTC | USD

Meta export 2026-11-30T06:00:00 ({Meta age} weekdays old; limit 9999). CRM export as of 2026-11-29 ({CRM age} weekdays old; limit 9999).

## What the numbers say

1. Checklist download has the cheapest leads (USD 10.00 per lead) but costs USD 525.00 per qualified lead. Workflow review costs USD 35.00 per lead and USD 84.00 per qualified lead.
2. Leads created after 2026-11-15 are left out: they are younger than 14 days and may not have been worked yet. Set analysisTo to include them.

## Proposed actions

1. Checklist download (Change): Even the low end of the range is over the USD 150 target. If the next review agrees, change the offer, form or audience, or pause it.

## Campaigns

| Campaign | Spend | Meta leads | Cost per lead | In CRM | Qualified | Cost per qualified | Range (80%) | Call | Next step |
|---|---|---|---|---|---|---|---|---|---|
| Checklist download | USD 1,050.00 | 105 | USD 10.00 | 101 | 2 | USD 525.00 | USD 197 to USD 1,974 | Change | Even the low end of the range is over the USD 150 target. If the next review agrees, change the offer, form or audience, or pause it. |
| Workflow review | USD 1,260.00 | 36 | USD 35.00 | 36 | 15 | USD 84.00 | USD 59 to USD 122 | Keep | The whole range is at or under the USD 150 target. Keep it; change one thing at a time. |
| Webinar invite | USD 630.00 | 21 | USD 30.00 | 21 | 4 | USD 157.50 | USD 79 to USD 361 | Watch | The range spans the USD 150 target (over target so far). It sits close to the target: at this rate it would take more than 20 times the current volume to tell. Keep it running unchanged. |

## Data behind it

Meta leads: 162. CRM leads created in the window: 161, of which 158 carry the ID of a campaign in the ads export (98%) and 3 do not. Matched CRM leads equal 98% of the leads Meta reports.

Window: 2026-10-05 to 2026-11-15, 42 days; it ends 14 days before the as-of date, so every lead in it has had time to be worked. As of 2026-11-29 (the CRM export date). Latest ad data: 2026-11-29. Latest CRM lead: 2026-11-29.

Target cost per qualified lead: USD 150.00. Each range is the 80% confidence interval for cost per qualified lead, treating the count of qualified leads as a Poisson count (Garwood's exact interval). Keep needs the whole range at or under the target and Change the whole range over it; anything else is Watch. METHOD.md explains each rule.

Campaign joins use explicit campaign IDs. CRM leads are those created in the window; a lead counts as qualified if it carries a qualified_date or sits in a qualified stage now. This is a cohort comparison: it is not causal attribution and it does not reproduce Meta attribution windows.

Every call above is a proposal for a person to review. No campaign or budget was changed.
```
