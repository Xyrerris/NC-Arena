# Checkpoint 9 — Tests and regression check

Opened 2026-12-15, after Checkpoint 8 was closed (`CHECKPOINT_8.md`, "Closing of Checkpoint 8"). Branch
`feature/application-design-restyle`. This is master prompt §13 ("Fase 8 — test e verifica finale"); Checkpoint 10 (the
final review by Fable) follows. The map is [HANDOFF.md](HANDOFF.md).

**The rule of this phase** (master prompt §13): run the checks the project has; if one cannot be run for lack of
environment or access, say so; **never write "passed" for something that was not run**. The owner approves the report
before Checkpoint 10.

## Starting state

- `npm run verify` green on the closing tree: **1619 tests in the app (101 suites), 1146 under coverage (76 suites),
  46 in the backend**; typecheck, lint, `check:boundaries`, `check:tokens` (23 probes), `check:projects`, Prettier.
- Light and dark both on. The OS decides the scheme; ADR-0051. Splash dark by choice.
- The emulator (`Galaxy_S22_Ultra`, API 36) has the dev client built from source for `x86_64`, paired to the live backend
  with the owner's real data. **The owner's phone (`R3CTA0BZTJT`) has never run the redesign.**
- Last code commit: `dc3ffbc` (the keyboard fix). Last log commit: `79a4d8c`.

## The checklist (master prompt §13), with what is known

| Check                 | State at the start                                                                                                   |
| --------------------- | -------------------------------------------------------------------------------------------------------------------- |
| TypeScript            | Green in `verify`. Re-run at the end.                                                                                |
| Lint                  | Green in `verify` (warnings count). Re-run.                                                                          |
| Existing tests        | Green (counts above). Re-run, and read what the redesign changed in them (see "Tests the redesign touched").         |
| Android compile       | A debug build was made locally for `x86_64` (step 19). **A release/EAS arm64 build was not made in this phase.**     |
| iOS compile           | **Cannot be run here** (Windows, no Mac, no EAS iOS build requested). Declare it as not run.                         |
| Navigation            | Every route opened by deep link on the emulator at some point; a full walk with the final tree is not done.          |
| Forms, input, buttons | Player form and avatar page seen with the keyboard (1×, 360 dp / 200 %). Nothing saved on the paired emulator.       |
| Modals / sheets       | Catalogue samples seen in light; **the real Market and planner sheets, and a sheet's passphrase field, were not.**   |
| Scroll                | Seen screen by screen while looking; no systematic pass.                                                             |
| Keyboard              | Docked: fixed and seen. **Floating: not checked.**                                                                   |
| Safe area             | Pinned bar keeps the navigation inset (seen). Cutout / landscape: not checked.                                       |
| Loading states        | Skeletons seen in the Catalogue (light and dark). Live loading on a slow network: not checked.                       |
| Error handling        | Catalogue error states seen. **Gate error/busy states and the boot failure were not** (need a state wipe).           |
| Accessibility         | AA contrast pinned by `themes.test.ts`. 2× font scale seen at 360 dp. **TalkBack: never run.**                       |
| Before / after        | Not done: the old screens are only in the audit (`CHECKPOINT_2_AUDIT.md`) and the git history. See "Before / after". |
| Regressions           | No known regression. The sweep below has not been run.                                                               |

## What to do, in an order that wastes nothing (ask the owner to confirm the order)

1. **Re-run the whole gate** on a clean tree and record the numbers here (`npm run verify`, as its own command).
2. **The tests the redesign touched.** Step by step the old component tests (`ArenaButton`, `FormField`, `SearchField`,
   `tokens.test.ts`, …) were deleted or folded into `redesignComponents.test.tsx`, `themes.test.ts` and the screen
   tests. List what each removed test used to guard and say where that guard lives now, or that it is gone. A deleted
   test with no successor is a regression risk even when everything is green.
3. **Behaviour that must not have moved** (the redesign promised no logic change): diff the non-UI code against `main`
   (`git diff main --stat -- src ':!src/core/design-system' ':!*.test.*'`), read what is not a screen, and confirm the
   hooks, the data layer, the network and `purchasePolicy.ts` are untouched or touched on purpose. `LIVE_SENDING_BUILT`
   stays as the owner left it.
4. **A walk of every route on the emulator, in dark and in light, at 1× and at 360 dp / 200 %**, by deep link
   (`arenascout:////me`, `/you`, `/you/avatar`, `/you/wallet`, `/you/backup`, `/player/new`, `/catalogue`, a player,
   Market, Upgrade, Not found). Look, scroll, go back. **Never press buy, save, remove, confirm, record, scan; never
   create an account, clear state or use "Fill from screenshot"** (HANDOFF, "Working on the emulator").
5. **The declared gaps.** Each needs a decision from the owner on how to see it without breaking the rules:
   - a floating keyboard (a second emulator image with a floating keyboard, or the owner's phone);
   - the owner's phone: ask first, then read-only;
   - the gate's secrets face, error/busy states and the boot failure (a **second, throwaway emulator image** or an
     emulator the owner agrees to wipe is the only way; the paired one is off limits);
   - a sheet's passphrase field (if it is hidden by the keyboard: a fix like `KeyboardInset`, a question first);
   - TalkBack (the emulator has it; a pass over the hub, the roster, the detail, a sheet and the dialog);
   - the real Market and planner sheets: only with a piece that has offers, read only.
6. **Maestro.** `.maestro/player-detail.yaml` and `catalogue.yaml` never ran (`clearState`: not on the paired emulator).
   Decide: run them on a throwaway emulator, fix their selectors for the new testIDs, or retire them.
7. **Before / after.** Master prompt deliverable 10. The "before" is in git (`main`, or the commit before `1382ae4`); the
   "after" is the emulator. Pick the screens (roster, detail, form, hub, a sheet, the gate), dark and light, and put the
   pairs in a folder under `docs/redesign/` (not the user's photos; screenshots of the emulator only). Ask the owner
   whether he wants images committed or a written table.
8. **The regression report** (deliverable 15) and **the test report** (deliverable 14): one section each at the end of
   this file, with only what was run.
9. **The advisor** is asked before the checkpoint is closed (the master prompt asks for it at Checkpoint 10 and before
   a group is declared done). Report it as "Parere di Fable (advisor) — Checkpoint 9", only if it really answered.

## Known open items to carry (from the handoff; none is decided)

- Picker failure has no "Try again" (mockup draws it; it would be new behaviour): ask.
- "Record vs you" heading of the detail's record error: not in the approved copy.
- Roster at about 360 dp and 1.45×: the viewer card breaks "Xyrer ris" inside the word; a change of text size while the
  app is open left text clipped until the next launch (not investigated).
- At 360 dp and 200 %: the rounded combat power breaks before its "M" (fixed, W1); Cinzel's accented capitals clipped; light
  skeletons faint.
- `useUpgradeMarket.ts`: the same fresh fallback object that crashed Offers; no loop, but a read interrupted by toggling
  Grade 7 and back may stay "running" until Stop. Not reproduced.
- The ADR notes the redesign owes: `CHECKPOINT_6_DECISIONS.md` decision 12 (ADR-0033 and ADR-0038 amended; check the
  rest, including the ADR-0018 note in the log).
- `expo-sqlite` in `expo.autolinking.android.buildFromSource` (`package.json`, committed in `acd0668`): kept for
  `x86_64` builds; EAS arm64 builds do not need it. Ask the owner whether it stays.

## Rules of this phase

- Same as the handoff: no behaviour change without the owner; a defect found is **logged first, then fixed only if the
  owner says so**, with its own test and its own commit. A fix that changes a flow is a question.
- Every defect or doubt goes in "Findings" below with where it was seen, how to reproduce it, and its state.
- Do not touch the Nine Chronicles client folder; do not push to `claude/backend-data-management-w98hph`.
- `npm run verify` before every push. Commit pattern: code commit, then a log commit with the hash in the heading,
  then push, each only when the owner says to commit.

## Findings

Gaps in the tests, not defects in the app (the sources still set `minHeight`, colours and roles). Found in step 2.
**Closed (2026-12-16, asked by the owner, `dc72d3b`):** tests added in `redesignComponents.test.tsx` (F1, F2, F3, and
`ThemedButton`'s explicit name) and `RosterScreen.test.tsx` (F4). With the guarded line removed from each source, the 13
new tests failed; the sources were then restored. The step 2 table below is as found, before these tests.

- **F1** — no test pins the 48 dp minimum of `ThemedButton`, `FilterChip`, `SelectToggle`, `SearchInput` (only
  `IconButton` does).
- **F2** — `RecordText`: the accent of the wins and the visible "0W · 0L" are not asserted.
- **F3** — `UnderlineTabs`: the `tablist` role is not asserted.
- **F4** — `ViewerRow`: the padded rank, the score and the spoken label were not found in the roster tests.

From the walk (step 4), seen on the emulator. **Logged, none fixed.**

- **W1** (closed 2026-12-17, see "W1, W2, W4 and W10" below): 360 dp / 200 %, both schemes, roster: your row breaks the rounded combat power
  before its "M". Reproduce: open the roster.
- **W2** (closed 2026-12-17, Catalogue only): 360 dp / 200 %, both schemes, `/catalogue`: the `ListRow` sample breaks a long number
  inside its digits ("2.418.904.11 / 3"). Probably the same mechanism as W1 (`ListRow` at 2×), not verified.
- **W3** (observation, not judged a defect): 360 dp / 200 %, a player's Stats scrolled to the end: the tabs scroll
  away with the header and only their underline shows at the app bar's edge; "Vs you" needs a scroll back. No decision
  read asks for fixed tabs on this screen.

- **W4** (closed 2026-12-17): boot failure prints the raw error, here the SQL of the migration table, to the user. Seen with
  the database file of the throwaway emulator overwritten on purpose.

- **W5** (closed, not a defect): in the 2× detail shots the caption under the stats is cut at the screen edge. It is
  below the fold: `scrollUntilVisible` stops at its first line. Scrolled to the end by hand, it shows in full
  (2026-12-17). The flow's three detail shots are therefore identical at 2×; left as it is.

From the pass with an avatar (step 6).

- **W6** (known carried item, seen again): text size changed while the app is open (density 640 and font scale 2.0 set
  together) leaves the Collection title, chips and selection bar cut in half; a relaunch clears it.
- **W7** (closed 2026-12-17, see "W7 and W9" below): purchase bar option B was approved and not implemented. Offers and
  Upgrade bars showed every line at 2×; in Offers the bar took about half the screen.
- **W8** (known, accepted as built in `CHECKPOINT_6.md`): at 2× the "↑ Top" pill covers "Add all bargains" in Upgrade
  and row text in Offers.
- **W9** (closed 2026-12-17): the Offers bar said "Nothing is bought from here: each offer is bought on its own card"
  above a "Buy the selection" button. The sentence dated from `5e57898`, before the redesign.
- **W10** (closed 2026-12-17): on a device never paired, saving the avatar says "It reaches your account on the next
  refresh".
- **W11** (observation): one offer is listed under a Korean name ("얼음 잎사귀 샐러드").

### W7 and W9 (owner, 2026-12-17, closed in db0d041)

- **The bar:** `SelectionBar` takes the title as a prop and drops its other lines from 1.5× (`STACK_FONT_SCALE`), so
  Offers, Upgrade and the Catalogue sample follow one rule.
- **The sheet:** `BatchSheet` shows the lines the bar dropped, under the total, from 1.5× only. Below that nothing
  moved, in the bar or in the sheet.
- **No new read** (the reason `CHECKPOINT_8.md` gave for not doing it): Offers reuses the balance it already reads. The
  offers in the batch are captured when "Buy the selection" is pressed, without those the batch leaves out, so the
  account lines stay about the total on the sheet.
- **W9, the owner's text:** "Asking prices, read a little while ago. Each offer is checked again before it is bought."
- **Tests:** the bar at 1× and 2×, both screens at 1× and 2×. Turning the rule off in the bar, or the sheet's lines
  always on or always off, fails 4 or 5 of them. `npm run verify` exit 0: 1636 app tests (101 suites), 1146 under
  coverage, backend 46.
- **Seen** (throwaway, debug build on Metro, avatar of step 6): at 360 dp / 200 % both bars are 169 dp (22 % of the
  screen; the decision measured about 28 %) and both sheets carry the lines; at 1× in light both bars keep every line
  and the Upgrade sheet repeats nothing. The Offers sheet at 1× was opened on an offer the batch cannot take, so only
  its "nothing can be bought" face was seen. Nothing was bought. `npm run e2e` was not run again; the only changed Catalogue text a flow reads is the bar title, unchanged.

### W1, W2, W4 and W10 (owner, 2026-12-17), closed in 326853d

- **W1, W2:** the two figures of your row, and the Catalogue's long number, stay on one line and shrink if they must
  (`numberOfLines={1}`, `adjustsFontSizeToFit`). W1 was reproduced only with an 11-digit combat power typed by hand
  ("12.345,68 / M"); up to 10 digits fit on the throwaway.
- **W4:** `BootFailure` moved to the design system. It says what to do and draws only the first line of the error, cut at
  120 characters (the owner's text and choice). Seen: for a broken database that line is "Failed to run the query '",
  which hides the SQL and also says little about the cause.
- **W10:** only a paired device keeps the old sentence; unpaired, or with no backend, the note is "Saved on this device."
  `core/data` gained a read-only selector, `useIsPaired`.
- **New component:** `BootFailure` (design system).
- **Tests:** new ones for the boot failure's line and for the note without an account and the roster row's assertions.
  `npm run verify` exit 0: 1640 app tests (101 suites), 1146 under coverage, backend 46.
- **Seen** (throwaway, debug build on Metro, 360 dp / 200 %, dark): all four. The boot failure was forced by overwriting
  the database, restored afterwards. Not seen in light; `npm run e2e` not run again.

## Before and after

A table, no images (owner, 2026-12-16). "Before" is `CHECKPOINT_2_AUDIT.md` (2026-11-19; "seen" there from the
emulator, the 2026-10-01 device screenshots, or the code); it was not re-run today. "After" is the walk and the passes
above (app code unchanged since `dc72d3b`).

| Screen           | Before (audit)                                                             | After                                                                                     |
| ---------------- | -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Sections         | Three outlined pills above every section                                   | Bottom bar: Arena, Collection, Upgrade; hidden on pushed screens                          |
| Roster           | Fixed header about 65 % of the screen, five control groups                 | App bar with person and add; count, search and sort chips scroll with a much shorter head |
| Roster row       | Rank, name, CP, points and record as text in one row                       | Rank numeral, name over CP, points trailing                                               |
| Player detail    | Six bordered cards, text "back"                                            | Icon back and Edit, CP as hero, underlined tabs, hairline rows                            |
| Player form      | 11 stacked fields, Cancel pill floating, save at the end of a long scroll  | Sections (Identity, Power, Stats), pinned Add / Save                                      |
| `/me` and footer | Avatar, keystore, account and backup stacked under the form, several pills | A "You" hub of rows, one page each for avatar, wallet and backup                          |
| Upgrade          | Paragraph, two buttons, three wrapping chip groups before the empty state  | Same controls, ceilings folded to one line; result rows and a docked selection bar        |
| Collection       | Title, progress, status lines, tab pill, prose, chip rows                  | Underlined tabs, progress meter, filters on one line, hairline rows                       |
| Sheets           | Four `Modal`s with no shared chrome (code only)                            | One `Sheet` (title, Close) for Market, review, batch and planner                          |
| Gate             | Two full-width pills, prose                                                | One filled action, one outlined, error as an inline line                                  |
| Boot failure     | Plain text                                                                 | Title and the error line (W4)                                                             |
| Theme            | Dark only                                                                  | Dark and light, following the system                                                      |

## Test report

**Summary (2026-12-17).** Each check of master prompt §13. The table under "The checklist" is the state at the start.

| Check                   | Result                                                                                                                                                                   |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| TypeScript, lint, gates | **Passed**: `npm run verify` exit 0 on `8bc1f96` (lint, `check:boundaries`, `check:tokens`, `check:projects`, Prettier)                                                  |
| Existing tests          | **Passed**: 1632 app (101 suites), 1146 under coverage (76 suites), backend 46. Four gaps found and closed (F1–F4)                                                       |
| Android compile         | **Partly**: x86_64 debug and release built. An all-ABI release failed at `buildCMakeRelWithDebInfo[x86]` with `D:` nearly full (cause not read); arm64 and EAS not built |
| iOS compile             | **Not run** (Windows, no Mac, no EAS iOS build)                                                                                                                          |
| Maestro (`npm run e2e`) | **Passed** 6 of 6 on the throwaway emulator, 1× and 2×                                                                                                                   |
| Navigation              | Routes opened by deep link, not a walk by taps; "back" not checked screen by screen                                                                                      |
| Forms, input, buttons   | Seen on the throwaway: player add and save, avatar save, gate, picker. Edit and delete not saved                                                                         |
| Modals / sheets         | Delete dialog, Market, review, batch, planner seen; passphrase field **not seen**                                                                                        |
| Scroll                  | Screen by screen while looking; no systematic pass                                                                                                                       |
| Keyboard                | Docked: seen. Floating: **not checked**                                                                                                                                  |
| Safe area               | Navigation inset seen. Cutout and landscape: **not checked**                                                                                                             |
| Loading states          | Catalogue skeletons. Slow network: **not checked**                                                                                                                       |
| Error handling          | Gate "could not reach the server" and boot failure seen                                                                                                                  |
| Accessibility           | AA pinned by tests; 2× seen; TalkBack pass on six surfaces (last part of each announcement only)                                                                         |
| Physical phone          | **Not run** (postponed by the owner)                                                                                                                                     |

Notes on the runs:

- `verify` prints `console.error` "not configured to support act(...)" traces (seen in `AccountSetupScreen.test.tsx`,
  among others); the tests pass. Whether step 1 printed them was not checked.
- `npm run e2e` names no device and two flows start with `clearState`: attach **only** a throwaway emulator.
- In `.maestro/screenshots/scale-*/`, `catalogue-01-viewer` to `04-numerics` are leftovers of 2026-09-01, not of this
  run.

The steps, in order:

**Step 1 — the whole gate (2026-12-16, tree `a72dce9`, clean).** `npm run verify` exited 0: typecheck; lint with no
warning printed; `check:boundaries` 20 probes ok; `check:tokens` 23 probes ok; `check:projects` 5 probes ok; Prettier;
app tests **1619 (101 suites)**; under coverage **1146 (76 suites)**; backend **46 (3 files)**, with its typecheck and
build. The counts match the starting state.

**Step 2 — the tests the redesign touched (2026-12-16, read, not run).** `git diff origin/main...HEAD`. Two files were
deleted (base: merge-base `cdebe44` with `origin/main`; local `main` is stale). Where their guards live now:

| Removed guard                                        | Successor                                                                                        |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `tokens.test.ts`: AA on every surface, decorative    | `themes.test.ts`, both schemes (decorative now means `divider` and `fill`)                       |
| SortChip: selected state, press                      | `FilterChip` in `redesignComponents.test.tsx`. **48 dp: none (F1)**                              |
| StatRow: both values, one accessibility stop         | `StatLine` (values, label)                                                                       |
| RecordBadge: record in words, "never fought", colour | `RecordText` (words, losing, not winning). **Winning accent and "0W · 0L": none (F2)**           |
| SegmentedTabs: tablist, states, value                | `UnderlineTabs` (selected, value). **`tablist` role: none (F3)**; unselected in the detail tests |
| SearchField: placeholder, typing                     | `SearchInput`; typing through `RosterScreen.test.tsx`                                            |
| CompareBar: both sides, who leads in words           | `CompareLine`                                                                                    |
| ViewerCard: CP twice, padded rank, score             | `RosterScreen.test.tsx` (CP twice). **Padded rank, score, spoken label: not found (F4)**         |
| ArenaButton: disabled, busy, explicit name, 48 dp    | `ThemedButton` (disabled, busy). **48 dp: none (F1)**; explicit name has no direct test          |
| FormField: label, error in words, hint, validity     | `ThemedField`                                                                                    |

In the screen tests, the removed assertions were read as a list. Besides copy in the new casing, the `Alert` replaced by
the dialog (confirm and keep both tested), the footer slot and the "not available yet" note (Checkpoint 8 log):

- Account row hidden once paired: still tested (`YouAccountRow.test.tsx`).
- "Plan an upgrade" disabled, now absent before a read: approved (`CHECKPOINT_6.md`, decision 1), tested.
- Avatar section empty with nobody chosen, now says why and offers the choice: approved (decision 9), tested.
- "Back to the roster" at 48 dp: still tested (`PlayerDetailScreen.test.tsx`).

The screen tests run with the OS scheme pinned to dark (`jest.setup.native.js`, new).

**The gate after the F1–F4 tests (2026-12-16).** `npm run verify` exited 0: app tests **1632 (101 suites)**; under
coverage **1146 (76 suites)**, unchanged because `test:coverage` runs only the `node` project and the new tests are
`.test.tsx`; backend **46**.

**Step 3 — behaviour that must not have moved (2026-12-16, read, not run).**

- **No change** in `core/common` (so `purchasePolicy.ts`, `LIVE_SENDING_BUILT = false`), `core/data`, `core/db`,
  `core/network`, `core/collection`, `core/model`, `core/ocr`, `backend/`.
- Purchase flow (`PurchaseTry`, `PurchaseCard`, `BatchSheet`): the conditions for dry run, buy, confirm and cancel
  are equivalent to the old ones. Layout and copy changed, and so did the ways out (Checkpoint 8, step 14): in live mode
  the action is pinned with Back, Close or Cancel beside it; the scrim and the system back still close the sheet.
- Other logic files: casing and "You tab" to "You screen" copy, `ThemeTone` types, `planSentences` (same order as the
  old lines), new summary strings for the hub.
- **Changed on purpose:** `useBestOffers.ts` (`48df1b9`: the crash fix; a read interrupted by leaving or by a change
  of pieces now ends as STOP does); the collection's "no avatar" action goes to `/you/avatar`, not `/me`; the OS
  picks the scheme (`app.config.ts`).
- **Dependencies:** `react-native-svg`; `expo-sqlite` built from source (already an open item).
- **Routes (`src/app`):** composition only. `_layout.tsx` keeps the same gate and boot logic; it follows the scheme and
  turns the transition off between the three sections. Not found goes to `/` with a button instead of a link.
- **Lint gates:** `eslint.config.js` adds the ban on the static `color` export (`no-restricted-imports`), with four new
  probes in `check-design-tokens.mjs`; `check-boundaries.mjs` only renames `ArenaText` to `ThemedText`.
- **Not covered:** the features' `.tsx` files were not read line by line, except the purchase ones; only their hook and
  handler lines were skimmed.

**Step 4 — the walk on the emulator (2026-12-16, run; app at `9d17e22`).** `Galaxy_S22_Ultra`, dev client, Metro.
Dark and light, each at 1× (density 560) and at 360 dp / 200 % (density 640). Opened by deep link: roster, Collection,
Upgrade, `/you` and its avatar, wallet and backup pages, `/me`, `/player/new`, `/catalogue`, Not found; a player's Stats
by tapping a row. One vertical scroll on each. No crash; the pinned bar stayed above the docked keyboard in all four. What was noted is
W1 to W3 in Findings.

- **An accident of the walk:** in the first dark pass a scroll over the keyboard was read as glide typing and put "Ty"
  in the Name field of "New player". Nothing was saved (the Name field was empty in every later pass); the app was closed. Later scrolls stayed above the keyboard.
- **Not seen** (in step 4; see step 5): Collection with an avatar, and so its Market sheets (no avatar is saved on this device, and saving one
  is off limits); Upgrade results ("Find material" not pressed); "Vs you"; the picker ("Not you?" not pressed);
  `/account` and the gate. Going back from each screen was not checked one by one.

**Step 5 — what step 4 had not seen (2026-12-16, run; app at `5698a80`).** Owner's choices: a throwaway emulator for
anything destructive, run and fix the Maestro flows, TalkBack, Upgrade results; the phone is postponed (owner away).

- **Upgrade** (paired emulator, read only): "Find material" read 78 of 78 items and listed nothing ("over the ceiling"),
  so no result rows were seen; the planner sheet with no avatar, light and dark.
- **Throwaway emulator** (`nc_throwaway`, fresh AVD, never paired): the gate and its "could not reach the server" error
  (light, dark, 200 %); boot failure (light, dark, 200 %); the unpaired and empty states of roster, Collection, `/you`
  and its pages, `/me`, `/account`.
- **TalkBack** (16.0, speech read from its on-screen output, one utterance per step): roster, `/you`, the new player
  form, player detail, the delete dialog (focus stays inside), the planner sheet. Order and names were sensible on
  what was read; only the last part of each announcement is captured, so roles and states were not checked one by one.
- **Maestro** (2.10.0): the three flows stopped at the setup gate, which they predate; each now takes "Continue offline".
  `catalogue.yaml` also looked for sections removed in step 17 and was re-anchored. First run on 2026-12-16 on the dev
  build with a temporary launch, because the release build ran out of space on `D:`. **2026-12-17, space freed:**
  release build (`EXPO_PUBLIC_CATALOGUE=1`, x86_64) and `npm run e2e` with the committed flows, 6 of 6 passed (three
  flows at 1× and 2×, 341.9 s); the screenshots were looked at, nothing new. On a fresh AVD, Gboard's stylus tutorial
  covers the form: `adb shell settings put secure stylus_handwriting_enabled 0` first.

**Step 6 — with an avatar (2026-12-17, run).** The release APK built for step 5 (x86_64, catalogue on; app code
unchanged since `dc72d3b`) on the throwaway emulator. The owner gave the avatar address; it was saved there only
(Heimdall, "Xyrerris · level 509"), on a player typed in by hand and chosen as "you".

- **Seen at 1×, dark:** Collection (504 of 942), Items, Offers before and after "Find offers" (130 offers), the Market
  sheet with and without listings, the review card, the batch review, Upgrade result rows and selection bar, the planner
  with its piece list and a target, "Vs you" against a hand-entered player. The Offers and Upgrade bars also in light.
- **Seen at 360 dp / 200 %, dark:** Collections list, Offers and its bar, the review card, Upgrade rows and bar, "Vs
  you"; the batch review only before a relaunch (W6).
- **Pressed:** Find offers, two "Select", the review card, the batch review, a piece in the planner. "Select these
  pieces", "I have this" and any confirmation inside a purchase sheet were not pressed. Nothing could be bought: no
  keystore, no batch limit, live sending not built.
- **Not seen:** at 2× the Market sheet and the planner; most of it in light; a sheet's passphrase field (needs a
  keystore); TalkBack on these screens.

**Still not seen:** what step 6 lists, the gate's secrets screen (needs a real account), the floating keyboard, a
cutout or landscape, live loading on a slow network, the physical phone.

## Regression report

_Test and regression reports approved by the owner (2026-12-17)._

**Result (2026-12-17): no defect that stops a flow was found, and no behaviour changed that was not meant to.** This
covers what was run; the old screens were not run again, so "origin" below is from code and logs.

| Item   | Origin                          | Basis                                                     |
| ------ | ------------------------------- | --------------------------------------------------------- |
| W1, W2 | Redesign                        | The rows are new components                               |
| W3     | Redesign                        | The underlined tabs are new                               |
| W4     | Before the redesign             | `cdebe44` printed the same `message` under the same title |
| W5     | Not a defect                    | Below the fold                                            |
| W6     | Unknown                         | Carried from the handoff; not tried on the old app        |
| W7     | Redesign, approved part missing | Closed after the report                                   |
| W8     | Accepted as built               | `CHECKPOINT_6.md`                                         |
| W9     | Before the redesign             | String from `5e57898`                                     |
| W10    | Unknown                         |                                                           |
| W11    | Unknown                         | Item data; not traced                                     |

- "You lead" on a tied stat (seen in "Vs you") is intended since `f801c8c` (`playerDetailUiState.ts`): not a
  regression.
- **Changed on purpose** (step 3): the Offers crash fix `48df1b9`, "no avatar" goes to `/you/avatar`, the OS picks the
  scheme. Not regressions.
- **Test guards** lost with the old components (F1–F4) are restored (`dc72d3b`).

**Open for the owner before Checkpoint 10:** the "Known open items" above (W1, W2, W4, W7, W9 and W10 were done after
this report).

## Parere di Fable (advisor) — Checkpoint 9

_Fable not asked. This session's advisor is Opus 5.5: consulted on steps 1 to 4, on the F1–F4 tests and on the plan and the log of step 5; it had the log of steps 2 to 5 corrected, and set the content of step 6 and of the two reports._
