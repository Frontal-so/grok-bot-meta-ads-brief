# The weekday brief routine

This routine runs the `Meta Ads Brief` skill every weekday morning, and nothing else. It reads one Sheet and writes the brief, or refuses; it never acts. The brief proposes, and a person decides.

## Before you create it

1. **The skill and its files are in place.** The `Meta Ads Brief` skill is saved, and `/workspace/meta-ads-brief/` on the Bot's computer holds `METHOD-IN-GROK.md` and your filled `profile.md` (`setup/GROK-BOT-SETUP.md`).
2. **The skill has worked when you asked for it in chat.** It gave the demo brief, equal line for line to `demo/EXPECTED-BRIEF.md`, and then a brief or a clear refusal on your own Sheet. A routine repeats what the skill does; it does not fix it.
3. **The Bot's time zone is your profile's `timezone`.** "Schedules use the time zone in **Settings**, under **Bot**, labeled **Timezone**" ([xAI: Grok Bot, skills, routines and automations](https://docs.grok.com/grok-bot/skills-routines-and-automations), read 2026-12-10). The skill counts export ages in the profile's time zone, so set both to the same place.
4. **The Sheet is filled before the run.** Whoever fills it pastes the exports and updates the `snapshot` tab before 8:00 AM, or the run reads yesterday's. With the template's limits (1 weekday each), a run passes on exports dated today or the weekday before (a Friday export passes on Monday); a missed weekday of exports gives a refusal, not an old brief.

## Create it

Routines are created in chat ("Create and change routines by asking the Bot in chat.", same page). In the Bot's chat, send:

> Create a routine that runs every weekday at 8:00 AM. Each run: run the Meta Ads Brief skill exactly as it is saved, and reply with what it produces and nothing else: the brief, or its refusal. Use no skill, file or app other than the ones that skill names. Do not edit, send, post, share or approve anything. If the skill refuses or cannot open the Sheet, that refusal is the whole reply: do not retry in the same run and do not look for the data anywhere else.

"Every weekday at 8:00 AM" is the plain-words schedule xAI's page gives as its own example. Then ask the Bot to show the routine as it saved it, and check three things: the schedule is every weekday at 8:00 AM, the time zone is your profile's, and the instruction still says the brief only and nothing else. If you choose another time, change `schedule` in your profile to match.

## What to expect

- **It runs without you.** "Routines run in the cloud while your laptop is closed." (same page)
- **It can start a little late.** "When Grok Bot as a whole is busy, a scheduled run waits and tries again, so it can start a little late." ([xAI: Grok Bot, routine triggers](https://docs.grok.com/grok-bot/routine-triggers), read 2026-12-10). The skill takes "now" from the start of the run, so a late start counts against the exports' age as it should.
- **It needs no approval.** The brief only reads, so a run should never ask you to approve anything. If one does, do not approve it: read what it asks for, because anything beyond reading the Sheet and the two files is outside this pack. Approvals "from work that started without you, like a routine" "expire after about 30 minutes" ([xAI: Grok Bot, FAQ](https://docs.grok.com/grok-bot/faq), read 2026-12-10), so one you leave alone lapses.
- **It can be paused if you are away.** "Grok Bot may ask whether to keep routines running after a long period away and pause them if there is no response." ([xAI: Grok Bot, skills, routines and automations](https://docs.grok.com/grok-bot/skills-routines-and-automations), read 2026-12-10). If the briefs stop, check whether the routine was paused.
- **The Google app must stay signed in.** xAI lists "Required plugins remain authenticated" among the checks for a routine ([xAI: Grok Bot, troubleshooting](https://docs.grok.com/grok-bot/troubleshooting), read 2026-12-10). If the separate Viewer account's connection lapses, the skill cannot open the Sheet and refuses.

## Not yet tested

No xAI page read on 2026-12-10 says that a scheduled routine can open a Google Sheet nobody attached to the run, through the connected Google Sheets or Drive app. This pack has not yet run the routine live in Grok Bot, and the live test checks exactly this. Until it passes, read the first few runs yourself. If a run cannot open the Sheet by its file ID, the skill refuses (its check 2) and says so: it never searches Drive by name, never opens another file and never guesses.

## What this routine is not

- **Not a way to act.** It never creates, pauses or edits campaigns, budgets, audiences or tracking, never edits the Sheet and never sends anything. If a run ever proposes doing so, edits anything, or gives a figure or a call after a refusal, ask the Bot in chat to remove the routine, then check the skill and the files in `/workspace/meta-ads-brief/`.
- **Not buyer research.** The optional `X Buyer Language` skill is not part of this routine: a refusal must be the whole output of a brief run, and public posts stay apart from the brief's numbers. To have it on a schedule, ask for a separate routine, for example "every Monday at 9:00 AM, run the X Buyer Language skill".
- **Not one per Bot.** Create it once for the account. Every Bot on the account shares `/workspace/meta-ads-brief/` and its one profile, so a second copy only writes the same brief twice.
