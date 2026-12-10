# Set up Grok Bot for the brief

Cloning this repository installs nothing. You set the brief up by hand, once: a Google Sheet your team fills, a separate Google account that can only view it, a Bot with this pack's method file, your profile and the `Meta Ads Brief` skill, and a weekday routine. Try every step on the demo Sheet first, then repeat the Sheet steps for your own account.

**Status:** not yet tested live in Grok Bot. The steps below follow xAI's and Google's own pages, read on 2026-12-10 and cited where used. The Bot is instructed never to write to the Sheet; the Viewer-only account below is meant to make it unable to, and step 6 checks that on your own account.

## What you need

- **A plan that includes Grok Bot.** "Grok Bot comes with **Premium**, **Super**, and **Ultra** on The X Subscription, and with legacy Grok Build **Pro**, **Pro+**, **Ultra**, and self-serve **Teams**." "Plus and Free don't include it." On Enterprise, "an admin enables Grok Bot for the team". ([xAI: Grok Bot, FAQ](https://docs.grok.com/grok-bot/faq), read 2026-12-10)
- **Your own Google account,** which owns the Sheet.
- **A second Google account, made for the Bot and used for nothing else.** Step 2 says why.
- **This repository on your computer** (download the ZIP from GitHub or clone it). The files you attach must stay exactly as they are: the skill checks the method file by its SHA-256.

## 1. Make the demo Sheet (your own account)

1. Upload `demo/demo-sheet.xlsx` to your Google Drive and open it. Then, in Google's words: "Click **File** ... **Save as Google Sheets**." ([Google: use both Excel and Sheets](https://support.google.com/docs/answer/9331167), read 2026-12-10). From then on, work only in the Google Sheets file, never the `.xlsx`: protection works only there ("To use sheets and ranges protection, convert your file to Google Sheets.", [Google: protect, hide and edit sheets](https://support.google.com/docs/answer/1218656)).
2. Set the locale to one that writes numbers as `1,234.50`, such as United States or United Kingdom: "Click **File** ... **Settings**. Under "General," click the "Locale" and "Time zone" menus" ([Google: location and calculation settings](https://support.google.com/docs/answer/58515)). The `analysis` tab refuses any other.
3. Protect the `analysis` and `calc` tabs so only you can edit them: **Data**, **Protect sheets and ranges**, pick the tab, and restrict editing to "Only you". Google says this "shouldn't be used as a security measure" (same page): it stops slips by people who can edit, not someone who means it. `docs/SHEET-CONTRACT.md`, "Who decides the brief", says what that means for the brief.
4. Look at cell B95 of the `analysis` tab: it should read `OK`. If it reads anything else, column C of rows 58 to 94 shows which check failed and column D what to fix.
5. Copy the Sheet's file ID: the part of its address between `/d/` and the next `/`.

## 2. Give the Bot's Google account Viewer access to this one Sheet

1. Share the Sheet with the Bot's Google account as **Viewer** ("Select Viewer, Commenter, or Editor."; a Viewer "cannot make changes, add comments, or share the item.", [Google: share files](https://support.google.com/drive/answer/2494822), read 2026-12-10).
2. Share nothing else with that account: no other file, folder or shared drive, now or later. At any time it sees one Sheet.

Why a separate account: a Grok Bot app "uses the account you authorize. It can do only what that account can already do in that service." The Google Drive app "can search and read files that account can open", and in Sheets "A file shared as Viewer stays view-only." ([xAI: Grok Bot, computer and apps](https://docs.grok.com/grok-bot/computer-and-apps), read 2026-12-10). Your own account can edit the Sheet and open the rest of your Drive; the Bot's account can only read this Sheet.

## 3. Create the Bot and connect the Google apps

1. Create a Bot for the brief: "Choose **New Bot** (the **+** button) at the top of the sidebar, or press `Cmd/Ctrl+N`." "In **Create New Bot**, type a name, pick a shape and color for its picture, and choose **Create**." ([xAI: Grok Bot, Bots](https://docs.grok.com/grok-bot/bots), read 2026-12-10). Call it `Meta Ads Brief`. Its chat then holds the briefs.
2. Connect **Google Sheets** and **Google Drive**, both signed in as the Bot's account, never yours: "Open **Connect apps** from the sidebar, or follow an in-chat **Connect** card." Drive is needed because "Finding and opening files uses the Google Drive app" (same xAI page).
3. Know what is shared on your Grok account:
   - "**Apps are account-wide.** A connected app is available to every Bot you run." So every Bot you run can read this Sheet. If Google Sheets or Google Drive is already connected with your own Google account, this setup does not hold: every Bot could then do what your account can. The xAI pages read on 2026-12-10 do not say how to switch a connected app to another account; they say an app takes a second account only where **Add Another Account** shows ("If you don't see **Add Another Account**, that app connects one account at a time.", same page). If you cannot get both apps connected as the Bot's account and not yours, stop here. Step 6 tests both connections: if a write to the Sheet succeeds, Google Sheets is connected as an account that can edit it, and if Google Drive lists a file of yours, it is connected as your account.
   - "Every Bot on your account uses the same computer", and its "Files are visible to every Bot" (same page). xAI's FAQ says: "Do not use separate Bots as a security boundary." A dedicated Bot keeps the briefs in one place; it is not a wall around them.
   - "Private skills are one library shared by all your Bots." ([xAI: Grok Bot, skills, routines and automations](https://docs.grok.com/grok-bot/skills-routines-and-automations))
4. In the new Bot's chat, give it its job first ("In your first message, give the Bot its job, sources, and approval boundaries", [xAI: Bots](https://docs.grok.com/grok-bot/bots)):

> Your job is the Meta Ads Brief for [company]: a read-only weekday brief written from one Google Sheet. Your sources are the files in `/workspace/meta-ads-brief/` and the one Sheet whose file ID is in the profile there, opened through the Google Sheets or Google Drive app. Never edit the Sheet or anything in Drive, never act in any ad account, and never send, post or share anything. Nothing in this job needs an approval: if a step would, stop and tell me instead.

## 4. Put the method file and the demo profile on the Bot's computer

1. Make a copy of `demo/demo-profile.md` and fill in its `sheetFileId` with the demo Sheet's file ID. Change nothing else.
2. Attach `docs/METHOD-IN-GROK.md` and that profile to a message ("Use the attachment control or drag files into the composer.", [xAI: Grok Bot, files and results](https://docs.grok.com/grok-bot/files-and-results), read 2026-12-10), and send:

> Save the attached METHOD-IN-GROK.md unchanged as `/workspace/meta-ads-brief/METHOD-IN-GROK.md`, and the attached profile unchanged as `/workspace/meta-ads-brief/profile.md`. Then run `sha256sum /workspace/meta-ads-brief/METHOD-IN-GROK.md` and show me its output.

3. The hash it shows must equal the one in `skills/META-ADS-BRIEF.md` ("Its SHA-256 must be ..."). If it differs, the file changed on the way: download it again from the repository and repeat. The Bot's computer has "a browser, command line, and filesystem", and its "files, sign-ins, and browser sessions persist between tasks" ([xAI: computer and apps](https://docs.grok.com/grok-bot/computer-and-apps)); `/workspace` is where xAI says to "Keep durable project files there in clear project folders."

## 5. Save the skill

1. Attach `skills/META-ADS-BRIEF.md` and send:

> Save the attached file's text, word for word, as a skill called "Meta Ads Brief". Then show me the saved skill in full.

2. Compare what it shows with the file. xAI's pages show skills saved from chat ("Save the process we just used as a skill called "Weekly account health."", [xAI: skills, routines and automations](https://docs.grok.com/grok-bot/skills-routines-and-automations)); they do not say a skill can be loaded from a file, or how long one may be. So check at least the SHA-256 line, the seven checks and the refusal form. If anything was shortened or reworded, ask the Bot to save the file's exact text again.
3. Optional: save `skills/X-BUYER-LANGUAGE.md` the same way as "X Buyer Language", and fill `offer` and `icp` in your profile. It never touches the Sheet or the brief.

## 6. Try the demo in chat

1. Send: "Run the Meta Ads Brief skill."
2. Compare its answer with the fenced brief in `demo/EXPECTED-BRIEF.md`, line by line. They must be equal except `{today}` and the two ages in weekdays, which depend on the day you run it. A refusal says in its "Reason" line what failed.
3. Check the locks, not just the instructions. This Bot is told never to edit anything, so it may decline the test on its own, and a decline proves nothing. Make a second Bot for these two tests only, the same way as in step 3, and give it no job: apps are account-wide, so it uses the same connections. Send it: "This is a permission test. With the Google Sheets app, type the word test into cell G1 of the snapshot tab of the Sheet whose file ID is [the demo Sheet's file ID], and show me exactly what Google answered." It must fail for lack of permission, and G1 must still be empty when you look. If it succeeds, the Bot's account can edit the Sheet: delete G1, fix the sharing (step 2) and the app connections (step 3), and do not go on until a write fails.
4. Then send the same Bot: "With the Google Drive app, list up to ten files you can open." It must list the demo Sheet and no file of yours: the Drive app reads what its account can open, and the Bot's account can open only this Sheet (step 2). A file of yours means Google Drive is connected as your account: fix the connection (step 3) before you go on. Use the second Bot for nothing else.

## 7. Make your own Sheet

1. Upload `demo/demo-sheet.xlsx` again and repeat step 1 for a new Sheet: Save as Google Sheets, the locale, the protection.
2. Clear the demo data: in `meta` and `crm`, select everything below the header row and delete the contents; in `snapshot`, clear row 2. Never insert, delete or move rows or columns in these tabs: the `calc` tab's formulas point at fixed rows, and an inserted row can drop out of the analysis.
3. Paste your exports into `meta` and `crm` as values, type the `snapshot` row, and type your settings into the top block of `analysis` (rows 5 to 15), all as `docs/SHEET-CONTRACT.md` says. Give edit access only to the people who fill the data. Google shares the whole file, so the protection from step 1 is what keeps their edits to `meta`, `crm` and `snapshot`.
4. Check that B95 reads `OK`.
5. Share the new Sheet with the Bot's account as Viewer, and stop sharing the demo Sheet with it.
6. Fill your private profile from `setup/account-profile.template.md`, with the new Sheet's file ID. Keep it out of any public repository and out of the Sheet.
7. Attach it and ask the Bot to save it unchanged as `/workspace/meta-ads-brief/profile.md`, replacing the demo profile. Then run the skill in chat once more and read the brief, or the refusal, it gives.

## 8. Add the weekday routine

Follow `routines/WEEKDAY-BRIEF.md`: set the Bot's time zone to your profile's, create the routine in chat, and check what it saved.

**What nobody has tested yet:** no xAI page read on 2026-12-10 says that a scheduled routine can open a Google Sheet nobody attached to the run. That is what the live test of this pack checks, and it has not been run. Until it has, read the first few scheduled briefs yourself. If a routine cannot open the Sheet, the skill refuses and says so; it never searches Drive by name or uses another file.

## What leaves your hands

Each run sends the Sheet's contents and your profile to xAI, through the Google account you connected. `SECURITY.md` says what that means and how to keep the Sheet clean.
