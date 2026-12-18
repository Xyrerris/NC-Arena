# Handoff — UI/UX redesign, tests and regressions (Checkpoint 9)

**As of 2026-12-17.** Checkpoint 9 is closed; the Checkpoint 10 report is written
([CHECKPOINT_10.md](CHECKPOINT_10.md)) and **waits for the owner**. Its ledger of open items replaces the list further
down where they differ. The paragraph below is the state at the close of Checkpoint 8.

**As of 2026-12-15.** Branch `feature/application-design-restyle`, pushed. **Checkpoint 8, the implementation, is closed**
(steps 1–19, with the gaps declared in the "Closing" section of `CHECKPOINT_8.md`). This file is the map for a new
session; the reasoning is in the documents next to it. Read `MASTER_PROMPT.md` first (the process and the rules; §13 is
the test phase and §15 the checkpoints), then this, then `CHECKPOINT_9.md` (the plan and the log of this checkpoint),
then the closing and the last steps of `CHECKPOINT_8.md` (the implementation log, one section per step, each with what
changed, what differs from the mockup, what was seen on the emulator and what was **not** checked).

## Where we are

Checkpoints 1–7 are done and approved (the mockups: `mockups/screens.html`, ten sections; the decisions:
`CHECKPOINT_6_DECISIONS.md`; the owner's answers to the review: `CHECKPOINT_7.md` §9). **Checkpoint 8 is closed on
2026-12-15.** `npm run verify` is green: **1619 tests in the app, 1146 under coverage, 46 in the backend.** The light
theme is on (`LIGHT_SCHEME_ENABLED = true`, `userInterfaceStyle: 'automatic'`, ADR-0051) and was seen on the emulator
for most screens. **Next is Checkpoint 9: tests and the check for regressions** (master prompt §13), and then
Checkpoint 10, the final review by Fable.

| Step | What                                                           | Commit (code)                   |
| ---- | -------------------------------------------------------------- | ------------------------------- |
| 1–2  | Colour schemes, typography                                     | `1382ae4`, `37242ad`            |
| 3    | The new components (icons, app bar, sheet, rows, states, …)    | `a2ab64d`                       |
| 4    | Section bar, bottom bar                                        | `7239382`                       |
| 5–7  | Roster, Collection, Upgrade                                    | `7aa132b`, `aeed103`, `f4f671e` |
| 8    | Catalogue and tests of the shared components                   | `f1397a4`                       |
| 9    | Player detail                                                  | `c38cc59`                       |
| —    | Fix: a change of filter crashed Offers                         | `48df1b9`                       |
| 10   | Player form (pinned Save, `PinnedBar`)                         | `c363a7b`                       |
| 11   | "Who are you?" picker                                          | `85557ef`                       |
| 12   | "You" hub: `/you`, `/you/avatar`, `/you/wallet`, `/you/backup` | `9cfb173`                       |
| 13   | The contents of those three pages                              | `8e450b2`                       |
| 14.1 | Sheets: footer slot, Market, Offer, the purchase card          | `23e22cf`                       |
| 14.2 | Sheets: the batch sheet                                        | `ecd2f07`                       |
| 14.3 | Sheets: the planner                                            | `812802b`                       |
| 14.4 | Sheets: avatar lookup, "Turn on real purchases?"               | `befe347`                       |
| 15   | Account gate, boot failure, Not found                          | `0362dfe`                       |
| 16   | Last group 1: sections leave the old scaffold                  | `473cc1c`                       |
| 17   | Last group 2: old components go, ArenaText into ThemedText     | `ca84326`                       |
| 18   | Last group 3: static `color` removed, lint rule against it     | `12165b1`                       |
| 19   | Last group 4: light theme on (seen on the emulator, see log)   | `0092447`                       |
| —    | Fix: the docked keyboard hid the pinned bar (`KeyboardInset`)  | `dc3ffbc`                       |

Each step has a log commit after it with its hash in the heading (`CHECKPOINT_8.md`).

## What comes next

The owner's decisions listed in `CHECKPOINT_10.md` ("Needs the owner's decision"), (R1 to R4 are done since; R3/R4 differ from the mockups on purpose) and
N1–N24 from the evaluation. Fable 5.2 ran it on 2026-12-17 in three passes (7/10 overall), the second on filled Offers and
Upgrade results, the planner and the purchase sheets. The third pass saw the dry runs, single and batch. N19, N20 and N24 are fixed since. The list below is as of 2026-12-15.

### As of 2026-12-15

1. **Checkpoint 9, the test phase** — the checklist, what is already known and what cannot be run here are in
   `CHECKPOINT_9.md`. Do not declare a check passed unless it was really run (master prompt §13).
2. **The gaps Checkpoint 8 closed with** (they are Checkpoint 9's first candidates): a floating keyboard; the owner's
   phone; a sheet's passphrase field (`Sheet.tsx`); the gate's secrets face, its error/busy states and the boot failure
   (they need a state wipe, forbidden on the paired emulator); the real Market and planner sheets and the picker in
   light; TalkBack; the Maestro flows.
3. **The Upgrade alternate** ("Ceilings and bargains · default", "Changing grade 7 clears what has been read") if it
   is still wanted; see `CHECKPOINT_6_DECISIONS.md` decision 1. Purchase-bar option B is done (2026-12-17,
   `CHECKPOINT_9.md`); what is pinned after an unknown outcome ("Buy for real" returns) is still a question for the
   owner.
4. **ADR notes the redesign owes** (see the open items below).

## Open items found on the way (none is decided; each is in the log of the step that found it)

- **The docked keyboard** (steps 10 and 12): found hiding the pinned bar on 2026-12-15 (edge to edge, `adjustResize`
  does nothing) and fixed with `KeyboardInset` (`dc3ffbc`, see the step 19 log). Still unchecked: a floating keyboard,
  a sheet's passphrase field (`Sheet.tsx` has no keyboard handling) and the owner's phone (adb id `R3CTA0BZTJT`,
  usually attached: **do not run anything on it unasked**).
- **Picker failure has no "Try again"** (step 11): the mockup draws it; the read has nothing to re-run, so it would be
  new behaviour and a string. Ask the owner.
- **"Record vs you"** heading of the detail screen's record error (step 9): not in the approved copy. The owner kept the
  form's new strings (step 10), which could settle this one too.
- **Roster, at about 360 dp and 1.45×:** the viewer card breaks the name inside the word ("Xyrer ris"). **A change of
  text size while the app is open** (1.3× → 1.45×) left text clipped everywhere until the next launch. Not investigated.
- **At 360 dp and 200 %:** the rounded combat power breaks before its "M" (step 5; fixed, `CHECKPOINT_9.md` W1). Cinzel's accented capitals are
  clipped (earlier step). Light skeletons are faint (step 8).
- **`useUpgradeMarket.ts`** has the same fresh fallback object that crashed Offers; no state is set during render, so
  no loop, but a read interrupted by toggling Grade 7 and back may stay "running" until Stop. Not reproduced.
- **Maestro flows never run:** `player-detail.yaml` and `catalogue.yaml` (`clearState`: **never on the paired
  emulator**). Nothing names the picker's or the hub's controls.
- **ADR notes the redesign owes:** `CHECKPOINT_6_DECISIONS.md` decision 12 (ADR-0033 and ADR-0038 are amended; check
  the rest, including the ADR-0018 note mentioned in the log).
- Not checked anywhere yet: TalkBack, a physical device. The light theme was seen on the emulator for most screens (see the step 19 log and the closing of `CHECKPOINT_8.md` for what was not).

## Decisions already made (do not reopen without the owner)

1. **Direction: hybrid B+A.** Deep green-black, ivory text, mint accent; Cinzel only for the wordmark, screen titles
   and rank numerals; mono numerals; hairline lists instead of cards; one filled action per screen; quiet underlined
   tabs; **fixed app bar**. Dark **and** light themes.
2. **Fonts: the bundled trio** (Barlow, Cinzel, JetBrains Mono). `react-native-svg` for icons (ADR-0003).
3. **Bottom bar: Option 1** (three sections, docked, hidden on pushed screens and while the keyboard is open).
4. **AA contrast stays the floor.**
5. **Flow changes need the owner's approval each time** (filters in a sheet, prose into info sheets, "Read again" in a
   toolbar, sticky Save, …). The approved ones: the tappable viewer card, helper text only on focus, the pinned Save,
   **the "You" hub entered by a person icon** (owner, 2026-11-20).
6. **CHECKPOINT_7 §9 answers:** Q1 the detail hero stops at 1.5×; Q2 the wider pinned-action rule (it stops at the
   avatar page, the account gate and the secrets screen); Q3 the title rule (Cinzel for root and task screens, Barlow
   in the bar of browse sub-pages, Barlow at most 1.3× in sheets); Q4 as recorded there.
7. **Copy:** the approved list is "New copy, in one list" in `CHECKPOINT_6.md`; the owner asked for no strings outside
   it. Kept by the owner since: "Identity", "Power", "Stats", "Game code (optional)", the game-code hint.

## Rules of the process

- The advisor (`/advisor claude-fable-5-2`) is consulted **before writing a step and before closing it**; report it in
  the log as "Parere di Fable (advisor) — step N", only if it really answered. It has asked for changes at every close.
- **No commit and no push without the owner saying so.** In practice: build the step, verify, log it, close with the
  question "commit?"; on "Esegui il commit" do the code commit, then a second commit that puts the hash in the log
  heading, then push (what has been done since step 18, and what the memory "push after each completed step" asks).
- Do not touch backend, database, API contracts, logic or behaviour; new dependencies only with the owner's OK. A step
  that needs a behaviour (a "Try again", a new read) is a question, not a decision.
- Every step: sentence case, no raw colour or spacing outside `core/design-system`, no UI words in design-system
  components except the Catalogue and tests, tests at 1× and at 2× (jest-expo runs at fontScale 2; the helper
  `atFontScale` is in `redesignComponents.test.tsx`), a Catalogue sample for a new shared component, the log written.
- `npm run verify` is the gate; run it as its own command (`rm -f /tmp/v.log; npm run verify > /tmp/v.log 2>&1`).
  Prettier covers `docs/` and `.maestro`.

## Working on the emulator (what the last sessions did)

- Emulator `Galaxy_S22_Ultra` (1440×3088, density 560): `emulator -avd Galaxy_S22_Ultra`. Metro: `CI=1 npx expo start
--port 8081` and `adb -s emulator-5554 reverse tcp:8081 tcp:8081`. **`CI=1` turns off file watching: restart Metro
  after code edits**, and stop it by PID (stopping the background task leaves its child holding the port).
- Launch the dev client: `am start -W -a android.intent.action.VIEW -d
"arenascout://expo-development-client/?url=http%3A%2F%2Flocalhost%3A8081"`, then wait about a minute. Deep links
  (with `MSYS_NO_PATHCONV=1` in Git Bash): `arenascout:////me`, `/you`, `/player/new`, `/catalogue`, …
- `wm density 640` is about 360 dp (the tight case); `settings put system font_scale 1.0|1.3|1.45|2.0`. Reset both
  afterwards (`wm density reset`) and stop the app.
- Drive it with `uiautomator dump` and taps by `resource-id` (the testIDs). The scripts used were in the session's
  scratchpad and are not kept: write a small one. **Keep a list of testID prefixes it must refuse to tap** (buy, save,
  remove, confirm, record, scan, picker rows, keystore, avatar save, backup, unsettled-clear, account); raw coordinate
  taps bypass it, so look before tapping near them.
- **The emulator's app is paired to the live backend with real data: do not create accounts, save, buy, remove,
  record a match or use "Fill from screenshot"** (it deletes a photo). Look, scroll, open, go back.
- Hooks in this environment (GateGuard) ask for a short "facts" statement before the first command of a session and
  the first edit or creation of each file; state the importers, the affected API, the data touched and the user's
  words in your text, then retry. A denied call in a batch is skipped while the rest apply: check each one. A large
  heredoc in the shell can fail on quoting: write a small Python script to a file and run that.
- `NC-Market` (the owner's C# bot) and the Nine Chronicles client folder are read-only (`CLAUDE.md`).

## Facts worth knowing

- `@shopify/flash-list` is pinned at 2.3.2 (`expo.install.exclude`): with 2.0.2 the top rows of the lists are never
  drawn. Do not let `expo install --fix` change it.
- Coolify deploys the backend from `claude/backend-data-management-w98hph`; this branch never touches `backend/`.
- The mockups are plain HTML opened over HTTP (`?theme=light&fs=2&w=412` switches the view); they are references, not
  React Native.
- `HANDOFF_checkpoint7.md` is obsolete (Checkpoint 7 was approved on 2026-11-22).
