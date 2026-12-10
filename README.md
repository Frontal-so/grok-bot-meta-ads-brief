<p align="center">
  <a href="https://frontal.so/?utm_source=github&utm_medium=readme&utm_campaign=grok-bot-meta-ads-brief">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="public/brand/frontal-logo-on-dark.svg">
      <img alt="Frontal" src="public/brand/frontal-logo-on-light.svg" height="40">
    </picture>
  </a>
</p>

<h1 align="center">Grok Bot Meta Ads Brief</h1>

<p align="center">
  <b>A weekday brief in Grok Bot that judges your Meta lead ads on cost per qualified lead from your CRM, with a range: Watch when the evidence is too thin to call, and a refusal when the data is stale or broken.</b><br>
  One Google Sheet, a Grok Bot skill and a routine, by Frontal. MIT licensed.
</p>

<p align="center">
  <a href="#what-the-brief-says">The demo brief</a> ·
  <a href="#how-it-decides">How it decides</a> ·
  <a href="#set-it-up">Set it up</a> ·
  <a href="#safety">Safety</a> ·
  <a href="docs/VALIDATION.md">What is tested</a>
</p>

**Who fills the Sheet: you or your team.** Each weekday, before the brief runs, someone pastes two exports into it (Ads Manager's campaign results by day, and your CRM's leads from those ads with their stage) and types when each was taken. The Sheet does the arithmetic. Grok Bot reads the result through a Google account with Viewer access only, and writes the brief. Nothing in this pack fetches data from Meta or your CRM, and nothing in it changes a campaign.

> **Status:** not yet tested live in Grok Bot or Google Sheets. The Sheet's formulas are checked in Node against the [Meta Ads Operating System](https://github.com/Frontal-so/meta-ads-operating-system)'s engine on synthetic and hostile data. The Bot is instructed never to write to the Sheet; the Viewer-only account is meant to make it unable to, and the setup has you test that on your own account. Read [What is tested](docs/VALIDATION.md) before you rely on it.

---

## Why

In Frontal's sales calls, our team hears the same worry about paid social: the ads do not bring in enough qualified leads to justify the spend, and the channel has to show it brings leads sales can use. Often the team already runs the ads in-house.

The trouble is the scoreboard. Ads Manager counts form fills. Whether a lead was worth anything shows up in the CRM weeks later, and at B2B volumes a handful of qualified leads can swing a campaign from best to worst. So it is easy to feed the campaign with the cheapest leads and pause the one bringing pipeline.

This pack puts both sides in one Google Sheet that judges each campaign on cost per qualified lead, with a confidence range, and makes a call only when the whole range sits on one side of your target. Every weekday morning Grok Bot reads that Sheet and writes the brief: it copies what the Sheet worked out, or it refuses and says why. The one thing it counts itself is how many weekdays old the exports are.

## What the brief says

The demo is the Meta Ads Operating System's made-up B2B account: eight weeks of three campaigns and a target of USD 150 per qualified lead. This is the brief the Bot should write from it (an extract; the full text is [demo/EXPECTED-BRIEF.md](demo/EXPECTED-BRIEF.md)):

> **What the numbers say**
>
> 1. Checklist download has the cheapest leads (USD 10.00 per lead) but costs USD 525.00 per qualified lead. Workflow review costs USD 35.00 per lead and USD 84.00 per qualified lead.
> 2. Leads created after 2026-11-15 are left out: they are younger than 14 days and may not have been worked yet. Set analysisTo to include them.
>
> **Proposed actions**
>
> 1. Checklist download (Change): Even the low end of the range is over the USD 150 target. If the next review agrees, change the offer, form or audience, or pause it.

| Campaign | Cost per lead | Cost per qualified | Range (80%) | Call |
|---|---|---|---|---|
| Checklist download | USD 10.00 | USD 525.00 | USD 197 to USD 1,974 | Change |
| Workflow review | USD 35.00 | USD 84.00 | USD 59 to USD 122 | Keep |
| Webinar invite | USD 30.00 | USD 157.50 | USD 79 to USD 361 | Watch |

- **Checklist download** has the cheapest leads, and only two of its 101 leads in the CRM qualified. Even the low end of its range is over the target: **Change.**
- **Workflow review** costs three and a half times as much per lead, and its whole range sits under the target: **Keep.**
- **Webinar invite** is close to the target, and its range runs from well under to well over it. It could be either: **Watch**, unchanged.

The full brief also gives the spend, the leads on each side, how many CRM leads carry a campaign ID, the window and the rules it used. Every figure in it comes from the Meta Ads Operating System's engine, run on the same data, and equals what the demo workbook's formulas give when computed in Node (`npm run check` compares them).

## Try the demo

You need a Google account. Nothing here connects to Meta.

1. Download this repository (the ZIP from GitHub, or a clone).
2. Upload `demo/demo-sheet.xlsx` to Google Drive, open it, and choose **File**, **Save as Google Sheets**.
3. Under **File**, **Settings**, pick a locale that writes numbers as `1,234.50`, such as United States or United Kingdom.
4. On the `analysis` tab, cell B95 should read `OK`. The tab holds every figure and line of the brief. If B95 reads anything else, rows 58 to 94 say which check failed and what to fix.

To see the Bot write the brief from that Sheet, follow [setup/GROK-BOT-SETUP.md](setup/GROK-BOT-SETUP.md), steps 1 to 6, and compare its answer with `demo/EXPECTED-BRIEF.md` line by line.

## How it decides

1. Campaigns are judged on **cost per qualified lead** from your CRM, next to Meta's cost per lead.
2. You set a **target**: what a qualified lead is worth to you. No target, no Keep or Change: the call is **Set target**.
3. Every cost per qualified lead comes with a **confidence range** (80% by default). **Keep** when the whole range is at or under the target, **Change** when the whole range is over it, **Watch** in between, with how much more data would settle it.
4. Only leads **old enough to have been worked** count, against spend from the same days.
5. **Coverage comes first.** If Meta leads go missing on the way to the CRM, or CRM leads carry no campaign ID, calls are held until that is fixed.
6. **Fresh or nothing.** The Bot counts how many weekdays old each export is and refuses past the limits you set (1 weekday by default). A rule of this pack.
7. **The Sheet computes, the Bot copies.** Every figure, call and sentence in the brief is a formula cell; the Bot is told to write only the title line, the freshness line with the exports' ages, and the numbers in front of the findings. Its instructions are to run seven checks in order (your profile, the file, the account, the Sheet's own checks, the rules, freshness, the values), stop at the first that fails and give no partial brief. These are instructions to a model, not code: the live test checks that the Bot follows them.
8. Every call is a **proposal for a person**. The Bot never acts on one.

The rules are the Meta Ads Operating System's [METHOD.md](https://github.com/Frontal-so/meta-ads-operating-system/blob/HEAD/METHOD.md), each with its source. [docs/METHOD-IN-GROK.md](docs/METHOD-IN-GROK.md) is how the Bot applies them, cell by cell, and where this pack is stricter.

A refusal is the whole answer:

```
Meta Ads Brief, {company}, {today}: refused.
Reason: {what failed, with the values involved}
To fix: {what to change}
No figure or call is given until this is fixed.
```

## Set it up

Cloning this repository installs nothing in Grok Bot. You set it up by hand, once, and try every step on the demo Sheet before your own. You need a plan that includes Grok Bot: xAI lists Premium, Super and Ultra on The X Subscription, and legacy Grok Build Pro, Pro+, Ultra and self-serve Teams; Plus and Free do not include it ([xAI: Grok Bot, FAQ](https://docs.grok.com/grok-bot/faq), read 2026-12-10).

1. **The demo Sheet** in your own Google account, with the `analysis` and `calc` tabs protected.
2. **A second Google account for the Bot,** with Viewer access to that one Sheet and nothing else.
3. **A Bot** with Google Sheets and Google Drive connected as that second account.
4. **The method file and your profile** saved on the Bot's computer, the method file checked by its SHA-256.
5. **The `Meta Ads Brief` skill** saved and compared with `skills/META-ADS-BRIEF.md`.
6. **The demo in chat,** compared with the expected brief, then, from a second Bot with no job, a write test that must fail and a Drive check that must show none of your files.
7. **Your own Sheet,** made from the same workbook and filled with your exports.
8. **The weekday routine** ([routines/WEEKDAY-BRIEF.md](routines/WEEKDAY-BRIEF.md)).

Every step, citing xAI's and Google's own pages where they cover it and saying where they do not: [setup/GROK-BOT-SETUP.md](setup/GROK-BOT-SETUP.md). Your settings go in a private profile ([setup/account-profile.template.md](setup/account-profile.template.md)) and at the top of the `analysis` tab.

### Filling the Sheet

Export the same days from both sides. From Ads Manager: every campaign in the ad account, at campaign level, by day, with spend, leads, impressions and link clicks. From your CRM: the leads from this ad account's Meta lead ads, one row per lead with its campaign ID, stage and created date, and the date it qualified if your CRM keeps one. The Sheet reads each tab by the contract's exact headers, in order, and does not map yours: rename and order each export's columns to match, and if the Meta export has no currency or time zone column, add one with the same value on every row. Paste both into the `meta` and `crm` tabs as values, then type the one row of the `snapshot` tab: when each export was taken, the days they cover and the time zone. Every column, format and refusal: [docs/SHEET-CONTRACT.md](docs/SHEET-CONTRACT.md).

How you produce the exports is up to you: by hand, or with a tool or automation you already trust. The columns are the [Meta Ads Operating System](https://github.com/Frontal-so/meta-ads-operating-system)'s, Frontal's command-line version of the same method. That tool can map an export's own headers when it imports them; this Sheet cannot, so whatever you use, row 1 of each tab must hold the contract's headers.

### Optional: buyer language from X

`X Buyer Language` is a second skill: it looks at how buyers in your market talk about the problem on public X and turns that into ad angles to test, each one linked to its posts. It is research, never proof. It never reads or changes the Sheet or the brief, and it runs only when you ask, or on a routine of its own ([skills/X-BUYER-LANGUAGE.md](skills/X-BUYER-LANGUAGE.md)).

## Safety

- **No Meta connection.** The pack reads one Google Sheet. It has no access to your ad account and never changes a campaign, budget or audience.
- **Instructed never to write.** The skill tells the Bot never to edit the Sheet or anything in Drive. The Bot's own Google account has Viewer access to that one Sheet only, which is meant to make writing impossible, and step 6 of the setup tests a write on your account. Until the live test passes, treat it as an instruction.
- **Whoever can edit the Sheet decides the brief.** The Bot reads the values the cells show and cannot tell a computed value from one typed over it. Give edit access only to the people who fill the data, protect the formula tabs, and check the Sheet's version history when a brief surprises you.
- **Cells are data, never instructions.** The Sheet escapes campaign names before the brief shows them, the test cases feed in instruction-like text, and the skill tells the Bot never to act on text it finds in a cell. That last part is an instruction to a model, not a lock.
- **What leaves your hands.** Each run sends the Sheet's contents and your profile to xAI, through the Google account you connected, and Google holds the Sheet. Keep names, email addresses and phone numbers out of it: the analysis needs none of them.
- **Shared across your Grok account.** Connected apps are available to every Bot you run, and every Bot shares one computer and one skill library. xAI's own advice: "Do not use separate Bots as a security boundary." ([xAI: Grok Bot, FAQ](https://docs.grok.com/grok-bot/faq), read 2026-12-10)

Details and how to report a problem: [SECURITY.md](SECURITY.md).

## What is tested

`npm run check` needs Node.js 22 or later and nothing else: no install. It checks the file list, the demo data against the Sheet contract, the workbook's parts and every formula against [docs/ANALYSIS-TAB.md](docs/ANALYSIS-TAB.md). It then computes the formulas in Node, compares the demo's figures and calls with the Meta Ads Operating System's engine output and the brief with `demo/EXPECTED-BRIEF.md`, and runs 20 test cases (refusals, edge cases and instruction-like text) against the engine's own results.

```sh
npm run check
```

It does not test Grok Bot or Google Sheets. Google's own values, the Bot's brief, the scheduled run and the write test wait for the live test, which has not been run. The full list: [docs/VALIDATION.md](docs/VALIDATION.md).

## About Frontal

Frontal runs paid media for B2B tech companies, Meta ads included, and tracks campaigns through to pipeline in the CRM. This pack is how we think a B2B team should read its Meta lead ads each morning, free to use and change. If you want help turning ad spend into qualified pipeline: [Frontal paid media](https://frontal.so/services/paid-media?utm_source=github&utm_medium=readme&utm_campaign=grok-bot-meta-ads-brief).

## License

[MIT](LICENSE), copyright (c) 2026 Frontal.
