# Checkpoint 5–6: the decisions, in one place

**2026-11-20.** Built from `CHECKPOINT_5.md` §7, `CHECKPOINT_6.md` and `HANDOFF.md`. Section A is answered; the redesign now waits only on
Checkpoint 7 (advisor review of every mockup, then your approval to implement). B is what you have already decided, kept
so it is not reopened. C is work and wording that follow from the decisions and need no answer now.

## A. Decided: every recommendation confirmed (owner, 2026-11-20)

The right-hand recommendation is now the decision, unchanged. "Where" is the figure or section in `mockups/screens.html` / `CHECKPOINT_6.md`.

| #   | Decision                                                                                                                                                                                                                                                                                                                             | Recommendation                                                                                  | Where                           |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- | ------------------------------- |
| 1   | **Upgrade, three-level alternate.** Grade 7 beside Find (with "Changing grade 7 clears what has been read."), "Ceilings and bargains · default" as one collapsed line with Edit, grade / slot / Only raised chips and "Plan an upgrade" only after a read; per-grade fields when expanded; "Find" turns secondary once results exist | Approve. You already shaped it ("before reading" minimal)                                       | §7, Upgrade figures             |
| 2   | **Test impact of 1:** the toggles' labels and testIDs (`upgrade-ceilings-toggle`, `upgrade-bargains-toggle`) move                                                                                                                                                                                                                    | Accept with 1                                                                                   | `CHECKPOINT_6.md`, Stage 3      |
| 3   | **Sheets at 1.5× and above:** pin the sheet's one filled action at the bottom (the paying button otherwise falls below the fold: 935 dp of content in a 507 dp body)                                                                                                                                                                 | Approve                                                                                         | §8, "Purchase card — confirm"   |
| 4   | **Form: sticky Save** (the alternate in the player form)                                                                                                                                                                                                                                                                             | Approve only together with 3, for one rule across the app; otherwise keep Save at the end       | §4, "Form — sticky Save"        |
| 5   | **Roster at 2×:** the header (title, count, viewer, search) is the whole first screen. Keep, or collapse the viewer block to one line above 1.5×                                                                                                                                                                                     | Keep: the exact and rounded CP must stay visible                                                | §1, roster at 2×                |
| 6   | **Filters, intro prose, "Read again":** CP5 left "filters in a sheet", "prose into info sheets" and "Read again in a toolbar" undecided. The mockups draw the visual-only layout (inline filter panel, prose intro, "Read again" in place)                                                                                           | Confirm the visual-only layout; none of the three flow changes                                  | §6, §7                          |
| 7   | **Boot failure** has no action (only restarting the app). Add "Try again"?                                                                                                                                                                                                                                                           | No: a flow change for a rare state                                                              | §9, "Boot failure"              |
| 8   | **Copy:** the Items "other" family heading reads `Items Costume…` and looks truncated                                                                                                                                                                                                                                                | **Decided: "Costumes"** (mockup updated)                                                        | §6, "Items view"                |
| 9   | **New copy**, listed in `CHECKPOINT_6.md` ("New copy, in one list"): the You rows and summaries, page titles, "Choose who you are", "Could not check the address", "Turn on real purchases?", "No avatar was found at that address.", "Purchases", the two Upgrade lines, "You screen" replacing "You tab"                           | Approve the list; I will not add strings outside it                                             | `CHECKPOINT_6.md`, Copy section |
| 10  | **Sentence case:** strings stored in uppercase (`RETRY`, the season label, sort chips, `TRY AGAIN`, button labels) become sentence case, with their tests                                                                                                                                                                            | Approve (it is the CP5 type direction applied)                                                  | `CHECKPOINT_6.md`, Copy section |
| 11  | **Avatar address hint** ("0x followed by 40 characters…") is a format aid: always visible, or on focus only                                                                                                                                                                                                                          | Always visible (the field starts empty and the format is the task); the census otherwise closed | §9, avatar page                 |
| 12  | **ADR amendments:** ADR-0033 Decision 9 ("the controls live on `/me`. No new screen.") is superseded by the You hub; ADR-0038 moves "Connect to server" with the Account row                                                                                                                                                         | Write both amendments with the implementation                                                   | `CHECKPOINT_6.md`, You hub      |
| 13  | **PR #7** (`fix/roster-flashlist-2.3.2` → `main`)                                                                                                                                                                                                                                                                                    | **Closed: merged** (`06b52aa`, 2026-11-20), checked with `gh`                                   | `HANDOFF.md`                    |

## B. Already decided (do not reopen)

- **Checkpoint 5:** 1 light/dark follow the OS; 2 four light text tiers; 3 the four sub-11 px roles retired; 4 body 14;
  5 success/warning/info tokens; 6 N\* components only when a mockup needs them; 7 3:1 outlines. Flow changes 8 helper text
  on focus **after a census** (done: form, Collection, Upgrade, You, account; everything stays visible except the optional
  item 11 above), 9 tappable viewer card, 10 toasts, 11 a reason for disabled actions.
- **Roster:** fixed app bar (56 dp), season inline below 1.5×; the sync strip only while syncing.
- **Purchase bars:** option B (from 1.5× only title, Buy and Clear; balance and note in the review sheet).
- **Upgrade, "before reading":** minimal (Grade 7, collapsed ceilings and bargains with Edit).
- **You:** avatar confirmation and real-purchase warning in sheets; real-purchase switch at the top of Purchases; "Yes, turn
  them on" as negative text; paired actions centred on one row.
- **You as a settings hub:** `/me` is the form without the footer; a pushed `/you` list with one page per row; entry by a
  person icon in the app bar of Arena, Collection and Upgrade (the fourth bottom-bar item was not chosen: its "Collection"
  label clips at 2×).

## C. Follow-through, no answer needed now

- **At implementation:** match the wording composed in the mockups against the code (listing detail line, `describeStep`
  rows, the stored-keystore and "opened" lines, the unsettled entry line, the backup stakes sentence, the boot-failure
  message); place "↑ Top" with a bottom inset; **buttons wrap, never clip**; the CP exact value wraps after "CP" at 2×.
- **Tests and baselines:** `SectionTabs`, `ViewerScreen`, the section screens, the strings tests (sentence case), the
  Catalogue's Maestro baselines. The Catalogue itself is a debug screen and is not redrawn.
- **Architecture:** each You-section feature exports its own row component and the route stacks them (the boundaries rule);
  new routes `/you`, `/you/avatar`, `/you/wallet`, `/you/backup`.
- **Process:** Checkpoint 7 (advisor review of all mockups, then your approval) comes before any implementation.
