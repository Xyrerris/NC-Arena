# Checkpoint 8 — Implementation log

Started 2026-11-22, after the mockups were approved (`CHECKPOINT_7.md` §9). Branch `feature/application-design-restyle`.
**Closed 2026-12-15** (steps 1 to 19, see "Closing of Checkpoint 8" at the end). All steps are committed and pushed
(hashes in the headings below); where it stands and what comes next is in [HANDOFF.md](HANDOFF.md) and
[CHECKPOINT_9.md](CHECKPOINT_9.md). Each step ends green on `npm run verify`.

## Step 1 — Colour schemes (done, `1382ae4`)

**What exists now**

- `src/core/design-system/themes.ts`: `darkScheme`, `lightScheme` (one `ColorScheme` shape, solid text tiers per scheme),
  `resolveScheme`, and `LIGHT_SCHEME_ENABLED = false`.
- `src/core/design-system/useTheme.ts`: `useTheme()` returns one stable object per scheme.
- `themes.test.ts` (fast project): the contrast table of `CHECKPOINT_5.md` §1 for both schemes, the tightest cells pinned with
  `toBeCloseTo` (light accent 4.61, light muted 4.78, light onAccent 5.03, dark subtle on raised 4.76), border 3:1 on background,
  surface and raised, and the two documented light exceptions. `useTheme.test.tsx`: dark while light is off; stable identity.
- `react-native-svg` 15.15.4 added with `npx expo install` (ADR-0003, approved). **It needs one dev-client and EAS rebuild before
  any icon renders**; no icon is drawn yet.
- Nothing visible changed: no component reads `useTheme()` yet, and the static `color` is untouched.

**Deviations from `CHECKPOINT_5.md` §6, on purpose**

- §6 put the schemes in `tokens.ts` with `color` as an alias of the new dark scheme. I added a separate `themes.ts` and left
  `color` as the _old_ palette, so that no existing screen changes until its own step. The alias switch happens at the end.
- The light scheme is gated by `LIGHT_SCHEME_ENABLED` (advisor point), flipped in the same commit as
  `userInterfaceStyle: 'automatic'` in `app.config.ts` and covered by a test.
- `accentWashFaint` (6 %) added to the scheme: the mockup's picker and viewer rows use it.

**Token mapping for the migration** (old `color.*` → scheme)

| Old                                              | New                                                                         |
| ------------------------------------------------ | --------------------------------------------------------------------------- |
| `backdrop`, `surface`, `raised`                  | `background`, `surface`, `raised` (values change: surface is now lighter)   |
| `decorative.hairline`, `decorative.divider`      | `divider`                                                                   |
| `decorative.fill`, `fillStrong`, `track`         | `fill`                                                                      |
| `decorative.accentWash`, `accentWashFaint`       | `accentWash`, `accentWashFaint`                                             |
| `decorative.accentEdge`, `accentHairline`        | `accent` (the viewer's edge is an accent line in the mockup)                |
| `decorative.sheen`, `shade` (ProgressBar glint)  | dropped: the mockup's bar is flat; the glint goes under reduced motion too  |
| `compare.mine`, `compare.theirs`                 | `compare.mine`, `compare.theirs`                                            |
| `text.*`                                         | `text.*` (alpha clamp replaced by solid values)                             |
| `negative`, `accent`, `accentBright`, `onAccent` | same names; new `warning`, `info`, `success`, `border`, `disabled`, `scrim` |

**Still open from the design system, and where each lands**

| Item                                                                   | Step                               |
| ---------------------------------------------------------------------- | ---------------------------------- |
| `displayRank` role, body 14, retire the four sub-11 px roles           | step 2 (typography)                |
| `radius.xl` dropped (check its users first)                            | step 2                             |
| `tokens.test.ts` rewritten for both schemes                            | when `color` is removed (last)     |
| `Icon` + glyphs, `IconButton`, `AppBar`, `BottomBar`, `Sheet`, …       | steps 3–4 (components, navigation) |
| Screens, group by group                                                | steps 5+                           |
| Light on, `userInterfaceStyle: 'automatic'`, lint rule against `color` | last                               |

## Step 2 — Typography (done, `37242ad`)

- `displayRank` added (Cinzel 20 · 500, reuses `Cinzel-Medium`); `body` 13.5 → 14 (leading kept at 1.65, so line height at 1× is
  23 and at 2× is 46, tests updated).
- The four sub-11 px roles are gone: `labelMicro` and `labelNano` → `labelSmall` (11), `numericTiny` and `numericMicro` →
  `numericSmall` (11.5), at all 20 call sites. The font files are unchanged, so `REQUIRED_FONT_ASSETS` and the font tests did not move.
  A new test fails if any role goes below 11 px.
- `radius.xl` dropped; its only user, `ViewerCard`, takes `lg`.
- **Visible effect on today's screens, small and temporary:** the old uppercase micro-labels are 1–1.5 px bigger and lose their
  letter-spacing, and the season label loses its spacing, until each screen is redrawn (strings become sentence case in the
  screen steps, decision 10). `numericSmall` carries a leading of 1.6 where `numericTiny` had none: rows using it may be a few
  px taller.
- Green: typecheck, lint, format, both Jest projects (99 suites, 1538 tests). Not run: `check:rules`, coverage, the app on a device.
- The advisor was not consulted on this step: it is a mechanical remap with no new design choice.

## Step 3 — New components (done 2026-11-26, `a2ab64d`; bold fix `8f5669f`)

**What exists now** (all in `src/core/design-system`, all reading `useTheme()`)

- `Icon` and 16 glyphs (`icons/`, one file each, copied from the mockup's `<symbol>`s), `IconButton`, `ThemedButton`
  (primary, secondary, quiet, danger), `ListRow`, `InsetGroup`, `AppBar`, `BottomBar`, `Sheet`, `Dialog`, `Toast`,
  `EmptyState`, `ErrorState`, `LoadingState`.
- `ThemeOverrideProvider`: forces a scheme on a subtree, for the Catalogue and tests. `LIGHT_SCHEME_ENABLED` stays off.
- Type role `sheetTitle` (Barlow 20 · 700, no leading; the font file was already required).
- The Catalogue ends with a "Redesign" section showing them, with a dark / light switch.
- No existing screen or component changed. Green: `npm run verify`.
- **Seen on the emulator** (`Galaxy_S22_Ultra`, dev client rebuilt 2026-11-26), Catalogue: dark at 1× (bar, row, group,
  buttons, states, bottom bar, sheet, dialog, toast), light at 1× (top half only), 200 % dark (bar, row, buttons,
  states, bottom bar, pinned sheet). Fixed from it: the toast's line sat at the top of its box. **Not checked:** Maestro
  (the Catalogue's baselines will differ), light at 200 %, the bottom bar and a sheet with the keyboard open, the
  physical device.
- **Fixed (owner approved, 2026-11-26): weight 700 rendered in the system font.** `ArenaText` sent `fontWeight` beside
  the bundled family, and on Android `'700'` then drew Roboto instead of `Cinzel-Bold` / `Barlow-Bold`. It now sends
  `fontWeight` only on the unbundled fallback path; a test pins it. Seen on the emulator: the roster's "Arena" and the
  app-bar title are in Cinzel again. This changes today's screens (titles and old button labels).

**Deviations, on purpose**

- `ThemedText` instead of changing `ArenaText`, whose tones still come from the old `color`. `ThemedText` and
  `ThemedButton` take the plain names (or fold into the old components) at the alias switch.
- The approved mockup wins over CP5 where they differ: icons 22 px (not 24); the selected bottom-bar tab has a wash pill;
  no drag handle on sheets; the rank column is 2.1 × the text size (not 3 digits' worth); "New player" on an empty
  roster is filled.
- `BottomBar` only reports the choice; the route calls `router.replace` (step 4). It hides itself with the keyboard.
- `Sheet` takes either `footer` or `close`, never both (CHECKPOINT_7, Q2).

**Left for the screens that use them:** bottom safe-area inset under `BottomBar`; placing the `Toast`; the pinned footer
with the keyboard open (`Sheet` does nothing special yet; check on a device); focus ring for text fields; the Cancel
variant of the app bar for task screens; select, checkbox, radio, switch (only when a mockup needs them); restyling
`ArenaButton`, fields, tabs and chips.

## Step 4 — Section bar (built and seen on the emulator 2026-11-26, `7239382`)

**What exists now**

- `SectionTabs` renders the docked `BottomBar` (icons `trophy`, `grid`, `up`; labels in sentence case, decision 10;
  same `router.replace`, same no-op on the current section). `SectionFrame` puts a screen above it; the three section
  routes compose it. The screens lost their `sectionTabs` prop.
- `BottomBar` pads itself with the bottom (and side) safe-area insets, so the inset goes with it when the keyboard opens.
- `index`, `collection` and `upgrade` have `animation: 'none'` in the root stack.
- Green: `npm run verify`.

**Narrower than the plan.** The `AppBar` and the person icon move to the screen steps: each screen has its own title to
redraw, both Maestro flows use the current roster header, and `/you` does not exist yet.

**Seen on the emulator** (read only): the three sections with the bar, the right tab selected, `arenascout://upgrade` on a
cold start, no bar on a player's page, back from the roster leaves the app, labels fit at 200 %, the bar gone with the
keyboard open (the emulator's floating keyboard) and back after it. A frame caught mid-push suggests the player's page
still animates.

**Section switching, 40 taps** (two runs of 20, with the view tree read before each tap, then at fixed coordinates):
every tap reached its section in the view tree 6 s later, with 25 to 160 new frames drawn.

**Emulator captures lag.** The first screenshot after a tap often shows the previous frame and a second one the new one,
with `animation: 'none'` or without it. Two things seen before the 40 taps stay unexplained: a Collection tap that had
not changed the view tree about 25 s later (once), and a second capture still stale in one run with and one without the
option. The old top tabs were not measured. **Check section switching on the physical device.**

**Temporary:** the bar is in the new scheme under screens still in the old palette. In the Catalogue the sample bar takes
the bottom inset inside a screen that already pads it, so it shows an empty band under its labels (debug screen only).

**Not checked:** a docked keyboard, a 360 dp width at 200 %, the Upgrade selection bar and "↑ Top" above the bar, the
physical device. Maestro was not run: both flows start with `clearState`, which would wipe the emulator's pairing.

## Step 5 — Roster (built and seen on the emulator 2026-11-26, `7aa132b`)

The first of the main screens; Collection and Upgrade follow as their own groups.

**What exists now**

- Fixed `AppBar` (title, season below 1.5×, "+"). Sync strip under it while syncing; the failure banner fixed below
  1.5×, at the top of the list header from 1.5×.
- One list. Its header holds "Updated … · N registered players", your row (opens your page, decision 9) with "Update
  my stats" / "Who are you?" under it, the search field and the sort chips.
- Rows on `ListRow`, with the swipe, its accessibility actions and hint unchanged. Loading, error, empty roster and
  empty search on the step 3 state components.
- New in the design system: `FilterChip`, `SearchInput`, `RecordText`, `SelectedBlock`; `ListRow` takes an eyebrow
  and the accessibility actions, `StateViews` an inline empty state and an optional retry. The old `ViewerCard`,
  `SortChip`, `SearchField` and `RecordBadge` stay for the screens not moved yet.
- `ViewerCardUi` carries the player's id. Sentence case (decision 10). `boot.yaml` edited to match.
- The list has `maintainVisibleContentPosition` off and keeps taps while the keyboard is up.
- Green: `npm run verify`.

**Fixed from the emulator:** clearing a search with no result brought the ladder back scrolled past the header, the
focused field with it; at 200 % the "·" hung at the end of a line and the chips touched the field.

**Deviations from the mockup**

- No person icon: it waits for `/you`; the settings stay under `/me`.
- The bar has no "+" while loading or in error, as before.
- An empty roster and an empty search keep your row, search and chips (the code and its tests, not the figure).
- With the list's position keeping off, a re-sort stays at the same offset instead of following a row.

**Seen on the emulator:** loading, ready at 1× and 200 %, scrolled, syncing, a failed sync offline at 1× and 200 %,
typing in search (filtering confirmed in the view tree), your row opening your page.

- **Swipe:** a 14 s drag of 220 px on another row, each way, drew about 640 frames against 2 for a press held still,
  opened no page and left the record as it was; the held press opened the page. The mid-drag screenshots showed the
  row pressed and unmoved, so the labels were not seen.
- **Search focus:** with the field focused, scrolling it off and back kept the focus, the keyboard and the text, and
  delete still worked. Typing while it was far off screen brought it back. In one earlier run, after six fast swipes
  back to the top (which also pulled to refresh), the field was unfocused and delete did nothing; not reproduced.
- The pull-to-refresh swipes and the offline test ran real syncs against the live backend. The Metro on port 8081 was
  an `expo run:android` already running, not started for this check.

**Not checked:** the swipe labels, a committed swipe (the emulator holds live data), the error, empty-roster and
nobody-chosen states on the device (tests only), a docked keyboard (search at 200 % in particular: the field is low
on the first screen), 360 dp, light, TalkBack, the physical device, Maestro.

**Found, not changed**

- One screenshot taken after clearing a no-result search showed "No players yet". A reading of the view tree about 3 s
  after a later clear did not. Inferred from the code, not measured: `useRoster` can hold the new query before the new
  rows, and the old screen read the same state.
- **Line height was scaled twice** (older than this step): fixed on its own in `0f26673` (ADR-0014 amended). Open from
  that fix: the leading is tighter than the token at large sizes on Android 14+, and Cinzel clips accents.
- The sync error is the source's raw text (host name and Java exception).
- ADR-0018 still describes the header as a sibling of the list; it needs an amendment (ARCHITECTURE.md is updated).

## Step 6 — Collection (built and seen on the emulator 2026-11-26, `aeed103`)

The screen and its three views. The market sheet, the offer card and the two purchase steps belong to the modals step
and still use the old style and uppercase labels.

**What exists now**

- Fixed `AppBar` and underlined tabs; progress, notices, filters, sorts and the Offers controls are the header of each
  view's list. What is unfolded in the filter panel is held by the screen, so it survives a change of view.
- Collections rows, Items lines, the Offers rows and the docked purchase bar in the new scheme. "Find offers" is
  filled before the first read and outlined after it, so Buy is the one filled action. Sentence case (decision 10).
- New in the design system: `UnderlineTabs`, `Meter`, `Notice`, `SelectToggle`; `FilterChip` takes an accessibility
  label and `EmptyState` no longer needs an icon.
- The three lists have `maintainVisibleContentPosition` off, as the roster.

**Fixed from the emulator:** "↑ Top" was drawn under the purchase bar (the old screen was built the same way); at 200 %
the sort chips touched the filter line, and Select now goes under the offer from 1.5×; at 360 dp and 200 %
"Collections" broke onto two lines, so from 1.5× the tabs take the width their labels need.

**Deviations from the mockup**

- The progress block is under the tabs and scrolls away (the tabs are fixed); the figure has it above them.
- The filter sections fold one by one with their summaries, "Reset" shows only after a change and the whole line
  toggles, as built (decision 6). No "Edit".
- Every row keeps its action button, which the figure omits.
- **Option B is not applied:** the purchase bar keeps every line at every scale, because the review sheet that follows
  does not show the balance. It lands with the sheets. At 200 % the bar takes about a third of the screen.
- No person icon; "Open You" still opens `/me`.

**Seen on the emulator** (live account): Collections and Items at 1× and 200 %, the filter panel at 1× and, on Items,
at 200 %; Offers before, during and after a read (stopped or complete), one offer selected with the bar at 1× and
200 %, "↑ Top" above the bar at both scales; the tabs and the section bar at 360 dp (density 640) and 200 %.

- Filters inside the list header: Unlocked, Disputed (empty) and Reset, at the top and with the list scrolled a little,
  left the filter line where it was and changed the rows. Pull to refresh showed "Reading the chain…".
- The market and chain reads were real. No marking or buying control was tapped on purpose, and the balance read at
  the end matches the one read earlier. The driver did tap off-screen nodes more than once before it was limited to the
  visible area (one such tap landed on the Arena tab), and its taps by label do not go through its guard list.

**Not checked:** a category or reward chip, "Under standard" and the level chips, the no-avatar and game-data screens,
the failed-read notices and empty states other than Disputed (tests only), light, TalkBack, the physical device. The
new shared components of steps 5 and 6 have no Catalogue entry and no test of their own. The game-data failure has no
icon.

**Seen on the roster, step 5**

- At 360 dp and 200 % your rounded combat power breaks before its "M" and the exact one after "CP".
- Its sort read "CP" during step 5 and "My wins" during this step. No tap of this step aimed at it; the cause is not
  known (the sort is a stored preference).

## Step 7 — Upgrade (built and seen on the emulator 2026-11-26, `f4f671e`)

The last of the main screens, without the planner sheet and the purchase sheet (modals step).

**What exists now**

- The approved flow (decisions 1 and 2): before a read, the intro, "Find material", the "Grade 7" chip with "Changing
  grade 7 clears what has been read.", the "Ceilings and bargains · default" line and the idle notice. Grade and slot
  chips, "Only raised", "Plan an upgrade" and "Add all bargains" appear once a read has started. "Find material" is
  filled; afterwards "Read again" is outlined, so Buy is the one filled action.
- Ceilings and bargains are one fold, grouped by grade, with the grade kept in each label. With a value of your own
  the line drops "· default". The old testIDs `upgrade-ceilings-toggle` and `upgrade-bargains-toggle` are now
  `upgrade-thresholds-toggle`.
- New in the design system: `SelectableRow` and `SelectionBar` (used by Upgrade and by Offers) and `ThemedField`.
- The list has `maintainVisibleContentPosition` off and keeps taps while the keyboard is up. The game-data failure of
  both screens has its icon.
- Green: `npm run verify`.

**Fixed from the emulator:** Android drew its own line inside the new field.

**Deviations from the mockup**

- Open, the fold shows a chevron; "Reset" and "custom: grade 8" are not on the approved copy list, so neither is
  there.
- The bar keeps its note at every scale, because the review sheet that follows does not show it (as on Offers). At
  360 dp and 200 % the bar leaves the list about a quarter of the screen.

**Seen on the emulator** (live account, nothing bought, planner not opened): before a read; reading (Stop, the meter,
the status line); results; Stop ending a read; grade 7 switched off after a read, which removed the rows and filters;
typing in a ceiling (the field kept its focus and place; a grade chip took the first tap with the keyboard up); a
selection with the bar and "↑ Top" above it; at 360 dp and 200 % before a read, the filters and the bar. On Offers,
which now draws through the shared row and bar, a selected row with its bar at 1×, and once the real game-data failure
with its icon and "Try again". The market reads were real. The roster's sort read "My wins" before and after. The
emulator's keyboard is its floating toolbar, which covers part of the focused field.

**Decisions (owner, 2026-11-27)**

- Switching "Grade 7" off while the list is filtered on grade 7 puts the filter back to "All grades" (before, the list
  stayed empty with no chip saying why). Done after `f4f671e`, covered by two tests, not seen on the device.
- The shared components without a Catalogue entry or a test get a step of their own.
- The roster's sort changing from "CP" to "My wins" (step 6) was the owner, using the emulator.

**Not checked:** the failed-read notice, "Only raised" with hidden pieces, "Add all bargains" (none in range),
Upgrade's game-data states (tests only), the 360 dp chip spacing after its fix, a docked keyboard, light, TalkBack, the
physical device.

**Next, its own step:** Catalogue entries and direct tests for the eleven shared components added in steps 5 to 7.

## Step 8 — Catalogue and tests of the shared components (2026-11-27, `f1397a4`)

The eleven added in steps 5 to 7: `FilterChip`, `SearchInput`, `RecordText`, `SelectedBlock`, `UnderlineTabs`, `Meter`,
`Notice`, `SelectToggle`, `SelectableRow`, `SelectionBar`, `ThemedField`.

- Each has a sample in the Catalogue's "Redesign" block (so the scheme switch covers it), with the widest content the
  screens draw. The sample bottom bar no longer takes the screen's inset.
- Direct tests in `redesignComponents.test.tsx`, including both font-scale branches of the tabs and the row, the props
  steps 5 and 6 added to `ListRow` and `StateViews`, and a render of the whole Catalogue in both schemes.
- Fixed while writing them: `SelectableRow` keyed its lines by text, so two equal lines collided.
- `catalogue.yaml` is written to photograph the new block at four anchors, dark and light. It has never run.
- The empty band under the sample bottom bar noted in step 4 is gone with the inset.
- Green: `npm run verify`.

**Seen on the emulator** (restarted for this): the samples in dark and light at 1×, and in dark at 200 %. The samples
then got the screen gutter: after that only the top of the block at 1× dark and its tabs area at 200 % were seen. Also the
grade 7 filter of `3cc51ec`: filtered on 7, switched off and read again, "All grades" was selected and the grade 7
chip gone.

**In light:** the skeleton bars of the loading state are faint on the paper background. The palette is approved; not
retuned.

**Not checked:** the new samples in light at 200 %, `catalogue.yaml` (Maestro not run; unlike the other two flows it
does not clear the app's state), the physical device.

## Step 9 — Player detail (built and seen on the emulator 2026-11-27, `c38cc59`)

The first screen pushed over the sections.

- Bar with back and a quiet "Edit"; rank, Cinzel name, identity and CP in the content; underlined tabs; hairline rows.
  The exact CP stops growing at 1.5× (`HERO_MAX_SCALE`, CHECKPOINT_7 Q1 A). _Reversed 2026-12-18 (N6, `CHECKPOINT_10.md`): the hero is the rounded value, the cap is gone._
- New in the design system, with catalogue samples and tests: `PushedScreen` / `PushedScroll`, `StatLine`,
  `CompareLine`, `CountStepper`. `AppBar` gained `trailing` and `back.testID`, and has no line under it when it has no
  title. The old `StatRow`, `CompareBar`, `SegmentedTabs` and `RecordBadge` stay, used only by the catalogue and tests.
- Loading, error and not found use the shared states; not found has "Back to the roster" as a button.
- Sentence case: rank, level, tabs, "Head to head", "Wins", "Losses", "Try again". `player-detail.yaml` updated.
- The record error moved from above the tabs' content to under the stepper. It could only ever appear on "Vs you":
  picking a tab clears it.

**Where it differs from the mockup:**

- The comparison keeps the exact and the rounded value on each side, over its bar, and the "you lead / they lead" word:
  the mockup abbreviates them, and CHECKPOINT_6 asked to match the component.
- The record-error figure's "Record vs you" heading is not in the approved copy and was not added.

**Found on the emulator and fixed:** at 360 dp and 200 % Android broke an exact stat in the middle of its digits, because
the number could shrink. It no longer does: the rounded value drops under it when both do not fit, which for the values
on this ladder does not happen, so the caption "exact value left · rounded value right" holds. Also, a comparison value
that wraps under "you" / "them" stays right-aligned.

**Seen on the emulator**, after the fixes: another player's stats at 1×; the viewer's own stats at
360 dp and 200 %; the largest safe integer in the catalogue at 1.3× (whole, with the rounded value
under it). Before the last stat-row change, which the comparison does not use: another player's
comparison at 1× and at 200 % with the stepper, not found at 200 %, and the new catalogue samples
at 1×.

**Not checked:** adding or removing a match and the record error (they write to the live backend; tests only), saving
from Edit, loading and error on the device, "no avatar" on the device, light scheme, a value near the largest safe
integer at 200 % on the device, `player-detail.yaml` (not run: it clears the app's state) and `catalogue.yaml` (not
run), TalkBack, the physical device.

## Parere di Fable (advisor) — step 9

Consulted 2026-11-27 before writing: a pushed-screen frame in the design system first, since later screens inherit it;
extend `AppBar`; keep both values and the verdict in the comparison; add no copy outside the approved list; tests for
the 1× branch, the cap and the not-found action; never press the stepper on the paired emulator. All accepted.

Consulted again on the built step. Verdict: not ready; the stat row's stacking at 200 % looked avoidable, the log
claimed more than had been re-seen, the new samples were unseen and unphotographed by the flow, one sample was
hand-written, and comments still said "RANK" and "LV.". All done.

## Parere di Fable (advisor) — step 8

Consulted 2026-11-27 before writing: samples inside the "Redesign" block and direct tests, no snapshots, no token
changes; keep the old section titles the flow scrolls by; fix the row's keys. All accepted.

Consulted again on the built step. Verdict: nearly closed; the new flow steps would have photographed only the first
samples. Done: centred anchors.

## Parere di Fable (advisor) — step 7

Consulted 2026-11-26 before writing: the approved figures win over the as-built one; approved copy only; add the field
beside `FormField`; share the row and the bar with Offers; keep the field in place while the rows re-rank. All
accepted, except that the Catalogue entries are left as their own step.

Consulted again on the built step. Verdict: not closed until Offers was looked at after the shared row and bar, and a
wrong log entry removed. Done: both, the reading state, grade 7 and the field on the device, the fold's accessible
name, the meter's label, a row gap between wrapped chips, the unused underline prop.

## Parere di Fable (advisor) — step 6

Consulted 2026-11-26 before writing: the screen without its sheets; settle the list headers first; the code wins over
the figures; keep the bar's lines unless the sheet shows them; add components beside the old ones. All accepted, except
that the structure was built together with the style, not proven unstyled first.

Consulted again on the built step. Verdict: not closed until the final tree was verified and the filters in the list
header and the tabs at 360 dp were tried on the device. Done: all three (above). One run of the suite failed on a
keystore test timing out (5 s) and passed when run again.

## Parere di Fable (advisor) — step 5

Consulted 2026-11-26 before writing: roster only; prove the scrolling header on the device; add themed components
beside the old ones; keep behaviour and wording over the mockup's samples; cover the 1× branch. All accepted.

Consulted again on the built step. Verdict: not closed until the drag and the focus of a scrolled-away field were
checked. Done: both (above), the log's wording, stale comments, the loading label read once by a screen reader.

## Parere di Fable (advisor) — step 4

Consulted 2026-11-26 before writing: narrow the step to the bar; keep `sectionTabs` as the owner and compose it in the
routes; hide the inset with the bar; do not run Maestro on the paired emulator. All accepted.

Consulted again on the built step. Verdict: not closed, a missed switch must be told apart from a stale capture. Done: the
40 taps above, the settled player page, the log corrected, stale comments removed. Not done: the same run on the old top
tabs (the new bar showed no miss to compare).

## Parere di Fable (advisor) — step 3

Consulted 2026-11-26 before writing: run the baseline first (done, green); keep the new colours behind an explicit,
removable opt-in; add a scheme override limited to Catalogue and tests; cover the 1× branches by mocking the font scale;
follow the later mockup and log each difference; warn that the barrel now needs the rebuild. All accepted.

Consulted again on the built step. Verdict: built, not closed until seen on a device. Accepted and done: render it on
the emulator (above); the sheet fades instead of sliding, because `slide` dragged the scrim with it (a deviation from the
200 ms slide of CP5 §3); button paddings, the dialog's neutral "Keep", a footer action that hugs its label at 1×, no
doubled hairline on a group's last row (`last`); `ThemedButton` gained `busy`; `ListRow.subtitle` takes a node, for the
exact CP in mono.

Consulted a last time after the device check. Done: the bold fault filed as above, with its cause proven; tighter message
leading (`bodyMessage`, 1.45); buttons at least 48 dp wide. These two were not looked at again on the device.

## Parere di Fable (advisor) — step 1

Consulted 2026-11-22 on the step as built. It checked every hex and alpha of `themes.ts` against the CP5 table (all match) and
the test count (1462 + 68 = 1530). Verdict: **do not close yet**; three blocking points and some checks.

| Point (advisor)                                                                                     | Disposition                                                                                                                                                                                  |
| --------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Light can leak mid-migration (`useTheme` follows the OS; `userInterfaceStyle` may not hold)         | **Accepted.** `LIGHT_SCHEME_ENABLED = false`, with tests; flipped with the config change                                                                                                     |
| The scheme lacks tokens the mockup uses (`accent-wash-faint`, track, sheen, shade)                  | **Accepted.** Diffed the mockup's CSS variables against `ColorScheme`: only `accentWashFaint` was missing (added); track maps to `fill`, sheen and shade are dropped by design (table above) |
| Scope and deviation from §6; open items; call it "colour schemes", not "group 1"                    | **Accepted.** This section; the open items are in the table above                                                                                                                            |
| Pin the tightest cells; border on surface and raised; stable `useTheme` object; coverage; hook test | **Accepted.** Done; coverage run green                                                                                                                                                       |
| Start CHECKPOINT_8.md; tell the owner about the rebuild; ask for the commit order; swap CP7 §8/9    | **Accepted.** Done here and in the reply; CP7 sections reordered                                                                                                                             |

The advisor did not re-review after these fixes. Per the process it must be consulted again before a group of screens is
declared closed; this step is infrastructure and nothing visible depends on it yet.

## Fix — offers: a change of filter crashed the screen (2026-11-27, `48df1b9`)

Outside the redesign: the bug is on `main` too (`useBestOffers.ts`, since `ceb6f61`). Approved by
the owner ("Sì, correggi"). It goes in a commit of its own, apart from step 9.

- **Symptom:** in Collection → Offers, changing a filter gave "Too many re-renders".
- **Cause:** for another set of pieces the hook built a new empty `outcomes` on every render. The
  ranking is memoised on it and handed to state during render, so it never settled.
- **Fix:** one module constant for "nothing read". A read interrupted by a change of filter is now
  ended as STOP ends it; before, coming back to those pieces would have shown it running for ever.
- **Tests:** two in `CollectionScreen.test.tsx`. Both failed with the error above before the fix;
  the second also fails, on the Stop button still there, with the constant in and the old cleanup.
- **Seen on the emulator:** a full read, then Rewards: SPD and back; a read interrupted by selecting
  and clearing the same filter, then shown as "Stopped after 311 of 374 pieces" with "Read again".
  No error screen, and no error from the app in the log.
- **Behaviour to know:** a finished read's offers come back when the filter is undone (Jest only),
  unless another read was started under the other filter (seen on the emulator).
- **Left alone:** `useUpgradeMarket.ts` has the same fresh fallback object, with no state set during
  render, so it does not loop. From the code, not reproduced: a read interrupted there by switching
  grade 7 and back would stay shown as running until Stop.

### Parere di Fable (advisor) — offers fix

- Before: the likely cause, with a red test first, the second hook Upgrade has to be looked at, and
  a commit of its own.
- Closing: prove the second test red on its own, attribute each claim to Jest or the emulator, read
  the log again, search for the pattern and not the names. Done as above.

## Step 10 — Player form (built and seen on the emulator 2026-11-27, commit `c363a7b`)

**What changed**

- The form takes the pushed frame: Cancel (and "Not you?") in a bar with no title, the title in the
  content, the scan button with its caption and result, fields under Identity / Power / Stats, Save
  in a `PinnedBar` outside the scroll, "Remove player" last as red text.
- Removing asks in the shared `Dialog` instead of the system alert. Loading and "unavailable" use
  the shared state views, with the footer still drawn.
- Level, game code and Crit % hints show on focus; the Score hint and the scan caption stay, the
  caption also after a scan (it used to give way to the result).
- Shared: `PinnedBar` (new), `useKeyboardHeight`, `AppBar` takes a leading action, `PushedScroll`
  keeps taps while the keyboard is up, `ThemedField` takes keyboard settings and a focus-only hint
  and draws an icon beside an error (no other screen passes one today). `PinnedBar`, the bar with
  two worded actions and the error field have Catalogue samples.

**Differences from the mockup, and choices to confirm**

- `/me` keeps Save in the content while its footer is there: a pinned Save would sit on the
  keyboard of the avatar and keystore fields. Temporary, until the You hub removes the footer.
- The import notice, not drawn, sits in the pinned bar above the button (ADR-0031, "beside Save").
- New strings, drawn in the mockup but not in "New copy, in one list": Identity, Power, Stats,
  "Game code (optional)", and the game-code hint without "Optional —". **Owner, 2026-11-28:
  keep them.**
- Placeholders are as before: the mockup's "Name" and "#a984" were not added.

**Found on the emulator and fixed:** with a floating keyboard the pinned button dropped onto the
navigation handle (the inset now goes only when the keyboard takes height); "Remove player" was
indented from the fields.

**Seen on the emulator** (nothing saved, removed or scanned): new player and edit at 1×, the remove
dialog closed with Keep, the import notice at 1× and at 360 dp / 200 %, `/me` and its Save in the
content at 1× and at 360 dp / 200 %, the new Catalogue samples in dark and light, no error in the
app's log.

**Not checked**

- **A docked keyboard: to try on the phone.** The emulator's stayed floating after three attempts,
  so whether the bar rides above a docked keyboard or sits under it on Android is unknown, and the
  branch that drops the inset is covered by a test only.
- Saving, removing and scanning on the device (tests only); loading, unavailable and validation
  errors on the device; the form itself in light; TalkBack; a physical device.
- Maestro. `player-detail.yaml` is unchanged; it centres `form-field-spd`, which now ends the new
  player's scroll with 16 dp under it.

**Risk:** at 360 dp / 200 % the notice and button take about 30 % of the screen. With a docked
keyboard the focused field may have little or no room left. An estimate, not seen.

### Parere di Fable (advisor) — step 10

- Before: pin only without the footer; the notice in the bar; look at the keyboard before claiming
  anything about it; the shared pieces to extend; the strings outside the approved list go to the
  owner.
- Closing: look at the notice at 1× and at Save on `/me`, photograph the samples in both schemes,
  stop on the docked keyboard and say so, two tests more. Done; Save in the content now hugs its
  label below 1.5×, as in the bar.

## Step 11 — "Who are you?" picker (built and seen on the emulator 2026-11-28, commit `85557ef`)

**What changed**

- `ViewerChoiceScreen` takes the redesigned frame: `PushedScreen`, Cancel in the app bar, the
  title and the explanation in the content, scrolling away with what is under them.
- Rows are `ListRow`, as on the ladder; the current choice has the wash, the accent edge and a
  check with "This is you", under the name from 1.5×.
- Loading is the skeleton with its caption; failure is `ErrorState`, which now takes `inline`;
  nobody to pick is `EmptyState` with "New player" as the filled action.
- A refused choice is a notice between the bar and the list, so it shows wherever the list is.
- The footer on `/me` stays in all four states, now edge to edge (it pads itself). The form of
  step 10 had it inside its gutter too, inset twice; it is out of it, so "Not you?" no longer moves
  the blocks sideways.
- A tap on a footer control with the keyboard up reaches the control.

**Differences from the mockup**

- No "Try again" on the failure: the picker's read has nothing to run again, so it would be new
  behaviour and a string the picker does not have.
- The title and the explanation stay in loading, failure and nobody to pick; the mockup's nobody
  figure has neither.

**Seen on the emulator** (no row pressed): the picker at 1×, its end with the footer clear of the
navigation handle, 200 % at the normal width and at about 360 dp (the widest CP wraps to a second
line there), Cancel back to the form, and the form's footer after the inset fix.

**Not checked**

- Loading, failure, nobody to pick and a refused choice on a device (tests only); light theme;
  TalkBack; a physical device; Maestro (no flow names the picker's controls or strings).
- A density change while the picker was open left the list near its end. A change of text size
  or a split screen is the same kind of event. Not investigated, and not known to predate this step.

### Parere di Fable (advisor) — step 11

- Before: title in the scroll; the refused choice over the list; `ListRow` rows; `ErrorState`
  takes `inline`; keep the footer in all states; no "Try again" without asking; forbid the rows in
  the emulator script.
- Closing: compare the footer's inset with the form's; the explanation in the mockup's body style;
  complete the log; say what was left running. Done: both fixed in code.

## Step 12 — "You" hub, structure (built and seen on the emulator 2026-11-28, commit `9cfb173`)

**What changed**

- New screens `/you`, `/you/avatar`, `/you/wallet`, `/you/backup`: `PushedPage` (back and title in
  the bar) over the route. The list has one `NavRow` per page, each owned by its feature and
  stacked by the route: your player (or "Who are you?"), avatar, unsettled purchases while there
  are any, keystore and purchases, backup, account while unpaired.
- A person icon, neutral, in the bar of Arena, Collection and Upgrade, in every state.
- `/me` has no footer: the form, or the picker. Save is always pinned.
- Collection's "Open You" opens `/you/avatar`, which with nobody chosen says so and offers the
  choice.
- "the You tab" is "the You screen" in four strings (the checkpoint counted three).
- The wallet row reads the stores again on every focus.
- The player and backup rows say nothing until their first read, instead of "Who are you?" or
  "No players yet".
- `PushedPage` keeps its fields above the iOS keyboard, as the form does (not tried on iOS).
- `AccountConnectPrompt` is gone, replaced by the Account row.
- ADR-0033 Decision 9 and ADR-0038 are amended; the route example in `CLAUDE.md` and
  `ARCHITECTURE.md` is repointed.

**Not done: the pages' contents.** The avatar, keystore and backup blocks are the old ones, moved
as they are, each still under its own heading. Their redesign (headings dropped, one filled action
on the avatar page, unsettled first and the mode above the limits on the wallet page) is the next
step. The two confirmations stay inline until the sheets step.

**Differences from the mockup, and choices to confirm**

- The avatar row shows planet and short address: the avatar's name is on the chain, and the list
  does not read it.
- New string, in no approved list: "No avatar saved" (a viewer with no avatar). "Back" is the back
  control's spoken name.
- After "Choose who you are" the person lands on the form, one Cancel away from the avatar page.
- Seen, existing text left as it is: the keystore block still says "buying is not built yet",
  which is no longer true. The mockup's sentence drops it; it goes with the page's redesign.

**Seen on the emulator** (nothing saved or removed): the icon on Arena and Collection, the list,
the avatar, wallet and backup pages, the form with Save pinned; at about 360 dp and 200 % the Arena and
Collection bars and the list.

Also seen: the Arena bar at about 360 dp and 1.45× with the season inline beside both icons, and
the `NavRow` samples in the Catalogue, the alert row at 1× (dark) and 2× (both schemes).

**Seen on the roster, not changed by this step**

- At about 360 dp and 1.45× the viewer card breaks the name inside the word.
- A change of text size from 1.3× to 1.45× with the app open left text clipped across the roster
  and the bottom bar until the next launch. Not investigated.

**Not checked**

- The wallet row's reading on return to the list is covered with a mocked `useFocusEffect` only.
- On a device: nobody chosen, unsettled purchases, "Real purchases: ON", the Account row, the
  Upgrade bar; light theme; TalkBack; a physical device; Maestro.
- The pinned Save now covers `/me` too, so the docked keyboard case left open in step 10 includes
  it.

### Parere di Fable (advisor) — step 12

- Before: two passes, structure first; one shared row; the icon in every state of the three bars;
  move the ADR-0033 guarantee into tests rather than drop it; re-read the stores on focus.
- Closing: the rows must wait for their first read; the keyboard on the pushed pages; tests for
  `PushedPage` and Upgrade's icon; the label out of the hooks; stale headers; look at the bar
  between 1.3× and 1.45× and at the alert row. Done.

## Step 13 — "You" pages, contents (built 2026-12-02, seen on the emulator after the commit, commit `8e450b2`)

**What changed**

- Avatar, wallet and backup pages lose their own headings, boxed cards and uppercase labels. Each is
  now `PageSection`s (label, caption, controls, a hairline between sections) with `ThemedField`,
  `ThemedButton`, `FilterChip` and `StatusLine` (results: neutral, accent, or negative with an icon).
- Avatar page: "Save avatar" is the one filled action. The nobody-chosen state is one section with
  "Choose who you are" filled.
- Wallet page, in the approved order: unsettled purchases (label in negative, only when there are
  any), "Purchases" (the real-purchase line and switch above the two limits), then the keystore.
  "Remove keystore" is red text, "Remove limit" quiet text. The `liveBuilt === false` and
  `purchase === null` branches are unchanged.
- Backup page: stakes sentence as the caption, Export and Import as two secondary buttons, the
  import confirmation in the shared `Dialog` (Keep / Replace, Replace red) instead of the system
  alert.
- Shared: `PageSection` and `StatusLine` (new), `ThemedField` takes `multiline` and `secret`. Tests
  at 1× and 2×, and a Catalogue sample.

**Owner's answers, 2026-12-02**

- Keystore hint: only the first sentence ("Paste your Nine Chronicles keystore (the JSON file) so the
  app can check that it is yours."). "buying is not built yet" is gone; the passphrase promise stays
  in the passphrase field's own hint.
- The two inline confirmations ("Yes, this is me", "Yes, turn them on") are secondary until the
  sheets step, so a page never has two filled buttons.
- Backup import uses the shared `Dialog`.

**Differences from the mockup**

- Labels are the mockup's: "Purchases" and "Wallet keystore" (the page title is "Keystore and
  purchases"). The avatar and backup pages carry no label: the page title says it. The mockup has no
  backup page figure; this one follows the avatar's.
- The keystore field is a multiline `ThemedField`, not the mockup's fixed 120 px box.
- The mockup's "empty keystore" figure still says "buying is not built yet"; the owner's choice above
  overrides it.

**Not checked**

- Not looked at on a physical device, in the light scheme (off in the app: see below), or at 1.3×/1.45×.
- TalkBack. The wallet keeps its live regions; the avatar and backup result lines gained one each.
- Unsettled entries are not re-composed ("Valkyrie Blade +12 · 1,200 NCG · sent 2 hours ago" in the
  mockup): the existing `unsettledLine` is used.
- Maestro: nothing names these controls.
- After the backup dialog closes the file picker opens at once; tests use a fake file, so the
  hand-over from the dialog to the system picker is untried.
- The new Catalogue sample (it sits in a guttered view, so `PageSection` is probably indented twice
  there): **not seen**.
- The wallet's unsettled block, the "turn on real purchases" confirmation, and every result line
  (saved, wrong passphrase, backup note): they need a tap or data the emulator does not have.

**Seen on the emulator (2026-12-02, dark, `/you/avatar`, `/you/wallet`, `/you/backup`)**

- At 1× and at 360 dp with 200 % text, nothing is clipped and no control leaves the screen. At 200 %
  the backup's two buttons stack, and "Save limit" / "Remove limit" stay side by side. Look and
  scroll only: nothing was tapped on the wallet or backup pages.
- Avatar: one filled action, "Save avatar". Wallet: "Purchases" first (no unsettled entry on this
  data), then "Wallet keystore", a hairline between. This build shows the "switched off" note, so
  the real-purchase switch was not on screen.
- The light scheme could not be seen: with the system in light mode the app stays dark, because
  `userInterfaceStyle` is not yet `automatic` (the last group). Light is covered by the tests only.
- Found: "Remove keystore" (the shared `danger` variant, 12 px of side padding) started 12 px inside
  the page margin. Fixed on the wallet page only, with a negative margin (`686686c`); the variant is unchanged, so "Remove player" and the dialog confirm do not move.
  Whether the variant itself should lose that padding is open.
- A development warning toast ("Open debugger to view warnings") was on screen; its text was not
  read, and Metro's log does not carry it.

**Also changed after review**

- The avatar's "could not check" message is a neutral line again (the mockup's), not negative.
- "Real purchases: ON" is body size like the OFF line (`StatusLine` takes `large`).
- `ThemedField` `secret` and `multiline` carry everything `FormField` set (no autofill, no context
  menu, no spell check).
- Tests of the step's own requirements: wallet order, one filled button on the avatar page, red
  text for "Remove keystore", secret and multiline fields.
- Docs: no ADR text mentions the backup `Alert` or the old keystore hint (searched `DECISIONS.md`
  and `ARCHITECTURE.md`).

### Parere di Fable (advisor) — step 13

- Before: read the section-10 figures and the approved copy first; three passes (avatar, backup,
  wallet last); the hint, the two inline confirmations and the backup dialog go to the owner.
- Closing: tests for what the step changed, not only the old ones; `ThemedField` parity with
  `FormField`; the ON line must not shrink; the unchecked message back to neutral; log corrections;
  an emulator look (not possible here: `adb` is not on the path). Done, except the look.

## Step 14, part 1 — Sheets: the frame, Market, Offer, the purchase card (built 2026-12-02, commit `23e22cf`)

The step is split in four, each with its own "commit?" (it is the path that moves money): **1** the sheet frame, Market,
Offer and the purchase card; **2** the batch sheet; **3** the planner; **4** the two inline confirmations (avatar, "Turn on
real purchases"). Parts 2 to 4 are not started.

**What changed**

- `Sheet` gains a footer slot: `SheetFooter` (exported) pins its children in the sheet's footer for as long as it is
  mounted and follows them as they change; while one is pinned the header has no Close (the sheet's rule). It exists
  because a purchase card's buttons depend on state that lives inside the card (its check, its attempt), which mounts only
  once the check is ready and resets with `key`: lifting that state would change when the hooks mount.
- `MarketSheet`, `OfferSheet` are `Sheet`s now (scrim, fade, Barlow title capped at 1.3×). The title becomes "Before
  buying" while a card is open. Chips are `FilterChip`s, results are `StatusLine`s, listings are hairline rows
  (`ListingRow`, shared by both sheets).
- `PurchaseCard` / `PurchaseTry`: dry run keeps its buttons in the body (secondary "Try buying (dry run)", Back as text,
  last). **Live:** the pinned footer holds the one filled action, "Buy for real (price)" with Back as text, and after
  pressing it "Confirm and pay (price)" with Cancel as text; the warning (negative, with its icon) and the passphrase
  stay in the body. After a purchase is confirmed or in flight nothing is pinned and Back sits in the body. The
  passphrase field is `ThemedField` `secret`.
- Labels in sentence case: Close, Back, Cancel, Try again, Try buying (dry run), Buy for real, Confirm and pay (the batch's
  too, since they share the constants).
- `SheetActions` (new, exported) is the footer's pair: side by side and centred at 1×; from 1.5× the filled action takes
  the whole width with the way out under it (the mockup's `.pin` / `.btnrow`). Tested at 1× and 2×.
- Every testID, the passphrase cleared on use and on cancel, the `key` reset and the `onBought` ref are unchanged.

**Owner's answers, 2026-12-02**

- Close with a footer: the sheet's rule wins (no header Close while a footer is pinned). The mockup's Close in those
  figures is an inconsistency of the figure.
- "Buying for real is not available yet. Nothing is ever sent from here." is gone in every mode (it was false: a real
  purchase has been made). The dry-run note says what matters.
- Purchase bar option B (the balance in the review sheet, the bar's note gone from 1.5×) is **not** done: the batch sheet
  shows no balance and a new read is new behaviour. The bar keeps its lines. Still open.

**Tests:** `SheetFooter` (pins, drops Close, restores it, follows the body) at 1× and 2×; the live card pins its pair in
`sheet-footer` and keeps the passphrase out of it; the live card tests now render inside a `Sheet`; two assertions on the
removed note now say it is absent. `npm run verify` green: 102 suites and 1651 tests in the app, 77 and 1163 under
coverage, backend included. Catalogue: "Open sheet, action pinned by its body".

**Seen on the emulator (2026-12-02, dark)**

- The market sheet of Collection 17 ("Nothing of this piece is on sale right now"), at 1× and at 360 dp / 200 %: scrim,
  Barlow title, Close beside it, the piece line and the notes wrap and nothing is clipped. A read only; nothing pressed.

**Not checked**

- The purchase card and listings on a device: the piece opened had nothing on sale, so no card was reached. This build is
  `liveBuilt` false, so the live and confirm states can only be seen in tests and the Catalogue (not looked at either).
  Try, buy and confirm are never pressed on the emulator.
- The keyboard over a sheet's passphrase field (the pinned footer above a docked keyboard): unchecked, as in steps 10 and 12.
- The footer follows the body one effect later (`SheetFooter` sets it after render): no flicker seen in tests, not seen on a
  device.
- Light scheme on a device (off until the last group). TalkBack.

### Parere di Fable (advisor) — step 14, part 1

- Before: split the step in four with a "commit?" each (money path); settle three things with the owner first (Close with a
  footer, the stale "not available yet" note, purchase-bar option B); put the footer in one frame owned by the sheet
  rather than lifting the purchase hooks or giving each state its own `Sheet` (a `Modal` would remount). Done.
- Closing: the footer pair must follow the mockup's `.pin` / `.btnrow` and live in `Sheet` (row at 1×, full-width at 2×),
  not in a local row: done as `SheetActions`, with a 2× assertion. Look at the emulator: done for the market sheet; the
  card is not reached on this data. Open: whether the footer flashes Close before it is pinned (not seen; the effect
  would become a layout effect if it does), and what is pinned after "the send got no clear answer" (an unknown outcome):
  the filled "Buy for real" is offered again there, as before this step. **Question for the owner, not decided.**

## Step 14, part 2 — Sheets: the batch sheet (built 2026-12-02, commit `ecd2f07`)

**What changed**

- `BatchSheet` is a `Sheet` now (scrim, fade, Barlow title, scrolling body). Lines are `ThemedText` / `StatusLine`
  (`live` where a result arrives after a press), the passphrase is `ThemedField` `secret`, and the batch's lines are
  hairline rows built from `useTheme` colours (no feature row component is reachable from `core/purchase`).
- **Live:** the pinned footer holds "Buy the selection for real (total NCG)" with Close as text; after pressing it,
  "Confirm and pay (total) NCG" with Cancel as text. The warning (negative, with its icon) and the passphrase stay in the body.
  The confirmation repeats no summary line (CHECKPOINT_7, Q4).
- **Dry run, running, finished, refused, empty, no keystore:** nothing is pinned and the header carries Close
  (`batch-close`). Once the batch has run the footer goes and the header Close returns.
- `batchCancel: 'CANCEL'` was unused and not in sentence case: removed. Every testID, the passphrase clearing and
  `useBatchPurchase` are unchanged; `batchState.ts` is untouched.

**Tests:** live — the pair is pinned in `batch-sheet-footer` with Close beside it and no header Close; the confirmation
pins Confirm and Cancel; after the result the footer is gone and Close is back. Dry run — no footer, header Close.
`npm run verify` green.

**Not checked:** the sheet on a device (the build is `liveBuilt` false, so the live states are seen only in tests); the
keyboard covering the pinned Confirm while the passphrase is typed; 2×, 360 dp, light scheme, TalkBack.

### Parere di Fable (advisor) — step 14, part 2

- Before: do not pass a footer unconditionally (a sheet with neither footer nor Close cannot be dismissed): choose
  `close` or `footer` from the state; keep the confirmation's warning and field in the body; map the batch tones in the
  sheet and leave `batchState.ts` alone; check that `StatusLine` keeps the testID on the text; no import of a feature's
  row. Done.

## Step 14, part 3 — Sheets: the planner (built 2026-12-03, commit `812802b`)

**What changed**

- `PlannerSheet` is a `Sheet` now (scrim, fade, Barlow title, scrolling body). Slot chips are `FilterChip`s (the last
  screen using `SortChip` here), pieces are hairline rows with the accent wash for the chosen one, results are
  `StatusLine`s: reading in accent, no avatar and "could not be read" negative, "nothing can be raised" and "nothing in
  this slot" neutral, "Read again" secondary.
- The target level is two `IconButton`s (48 dp, tonal, minus and plus, disabled at the limits) around "Target level: +N",
  which wraps instead of clipping. `CountStepper` was not used: it carries its own page gutter and prints a bare number.
- The plan reads in roles (`planSentences`, new in `plannerUiState.ts`; `planLines` is the same text): the total strong,
  what to buy in body size, side notes muted, and "the offers fall … short" negative with its icon.
- **Pinned footer:** from the moment there is a plan, "Select these pieces" is pinned (disabled when the plan has no pieces
  to select, as before) with Close beside it as text. Before a plan, and in the reading, no-avatar, failed and none states,
  nothing is pinned and the header carries Close.
- Labels in sentence case: Close, Read again, Change, Select these pieces. `plannerLower` / `plannerHigher` (the
  "−" and "+" labels) were dead after the icons and are removed.

**Differs from the figure:** the figure draws "Select these pieces" alone in the footer. With the sheet's rule (no header
Close while a footer is pinned) that would leave no Close control at all, and the scrim is hidden from a screen reader,
so Close stays beside it as text, as in the batch and the purchase card. **Mention at "commit?".**

**Tests:** `planSentences` roles; no footer and a header Close before a piece is chosen; after it, `planner-sheet-footer`
holds select and Close with exactly one `planner-close`, and the minus is disabled at level + 1; no footer when the bag
cannot be read. `npm run verify` green: 102 suites and 1656 tests in the app, 77 and 1164 under coverage.

**Not checked:** the planner on a device (the emulator was off; unlike the purchase sheets it buys nothing and can be looked
at: Upgrade, Find, Plan) at 1×, at 360 dp / 200 %, in light; the select action disabled with a shortfall (no test arranges
a plan the offers cannot reach); TalkBack.

### Parere di Fable (advisor) — step 14, part 3

- Before: choose `close` or `footer` from the state, as in the batch; no `CountStepper` (gutter, bare number, breaks
  `planner-target`); roles for the plan lines in `plannerUiState`, not string matching in the component; Close stays in the
  footer and is logged as a difference; look at the emulator before "commit?". All done except the emulator.
- Closing for part 2 (not asked at the time): the committed `BatchSheet` was read after the commit and needs no change.

## Step 14, part 4 — Sheets: the avatar lookup and "Turn on real purchases?" (built 2026-12-14, commit `befe347`)

**What changed**

- **Avatar (`ViewerAvatarSection`):** the lookup that used to open under "Save avatar" is one `Sheet` for as long as it
  runs (checking, the question, the two failures), so it does not remount between the question and its answer.
  - **The question:** title "Is this you?", the identity in the body, footer with the one filled action "Yes, this is me"
    and "Change" as text.
  - **Could not check:** title "Could not check the address", the message, and "Save without checking" as a secondary
    choice with a new "Cancel" as text. No filled action: nothing there is the recommended path.
  - **Checking, and no avatar at that address:** title "Checking the address", the live line or the negative message, and
    a header Close.
  - Every way out (scrim, back, Close, Change, Cancel) is `form.onCancel`, which drops the in-flight lookup and keeps the
    field. What stays on the page: the format error, "Saved", and the store refusal (`failed`).
- **Keystore (`KeystoreSection`):** "Turn on real purchases?" is a `Sheet`: the warning in negative text in the body, "Yes,
  turn them on" as a `danger` button (red text, it arms paying and does not pay) and "Cancel" as text. `onMode('live')` is
  reachable only from that button; the scrim and back leave the mode off.
- `SheetActions` takes `stretch` (default true): the unchecked sheet's first action is a secondary choice and keeps its
  width at 1.5× (the mockup stretches only `.btn-primary` and `.btn-danger`).
- Planner (advisor's note on part 3): the target text no longer grows, so − and + stay beside it as in the figure.

**Differs from the figure:** the figure draws one title for checking and for both failures; the code has three states
(checking, not found, could not check) and "Could not check the address" is the unchecked one's, as the figure has it.
New copy: "Checking the address" (title), "Cancel" (unchecked), "Close". **Wider scope than the title says:** the sheet takes
all four lookup states, not only "Is this you?". **Mention at "commit?".**

**Tests:** the confirm footer holds the one filled button (Yes, this is me) and Change as text, with no header Close; the
scrim stores no avatar; a failed lookup has no footer, a header Close and Close drops it; the turn-on sheet's footer holds
Yes and Cancel and the scrim leaves the mode off. The step 13 test "exactly one filled button while it asks" now looks at
the sheet's footer. `npm run verify` green: 102 suites and 1659 tests in the app, 77 and 1164 under coverage.

**Not checked:** both sheets on a device (the avatar one is reachable and only reads: Save avatar, then Change, never "Yes,
this is me"); 1× / 360 dp / 2× / light; the keyboard over the avatar field when the sheet opens; TalkBack.

### Parere di Fable (advisor) — step 14, part 4

- Before: one sheet for the whole lookup, not one per state; map states from the hook (a failed lookup is `unchecked`,
  `failed` is the store refusing); check the mockup before stretching a secondary in `SheetActions`; `onMode('live')` only
  from the Yes button; look at the step 13 tests that counted filled buttons. Done.
- Closing: not asked for yet.

### Seen on the emulator after step 14 (2026-12-14, dark, `LIVE_SENDING_BUILT` false)

Galaxy S22 Ultra; Metro and the emulator started for the look, Metro stopped after. Nothing that spends or stores was
pressed: "Yes, this is me" never, "Select these pieces" never.

- **Avatar sheet, 1×:** "Save avatar" opens "Is this you?" over a scrim, the identity in the body ("Xyrerris · level
  509"), "Yes, this is me" as the one filled action and "Change" as text beside it, no header Close. "Change" closes the
  sheet and the field keeps its address.
- **Avatar sheet, 360 dp / 200 % (app restarted after the font change):** hairline over the footer, "Yes, this is me" the
  full width, "Change" under it, nothing clipped.
- **Planner, 360 dp / 200 %, read of 78 items:** choosing a piece has Close in the header, no footer, wrapped slot chips
  and hairline rows. With "Ultimate Ring +2" chosen: "Change" under the piece line, − and + beside "Target level: +3",
  the plan's lines (muted notes, the total in body size, the shortfall in red with its icon), and the pinned footer with
  "Select these pieces" disabled across the width and Close as text under it. This is the shortfall case.
- **Found while looking:** a font scale changed while the app is running is not picked up by `useWindowDimensions` (the
  footer pair stayed unstacked until the app was restarted). Not a defect of the sheet: restart the app after changing it.
  Also, at 360 dp the last planner row sits under the home indicator until it is scrolled.
- **Not reached:** the "Turn on real purchases?" sheet (the build cannot send, so the button is not shown), the purchase
  card, the batch sheet, the Market and Offer sheets with a real card (need a piece with offers and real purchases on),
  light scheme, the keyboard over the avatar field, TalkBack.

## Step 15, the account gate, the boot failure and "Not found" (commit `0362dfe`)

Built. Picked from "What comes next" item 3 under "procedi con il resto"; the owner can redirect.

**What changed**

- `AccountSetupScreen` stands on `PushedScreen` + `PushedScroll` (no bar, no pinned action: CHECKPOINT_7 §9 Q2), with
  `ThemedText`, `ThemedField` (`numeric`; it already turns capitalising and correcting off, which a base64url code
  needs, and a test now says so), `ThemedButton` (the action filled, "Continue offline" outlined, both full width) and
  `StatusLine` (the failure and the warning, negative with an icon). The two secrets are bordered boxes in the mono face,
  selectable and wrapping; their labels lost `toUpperCase()`. `BackHandler` is untouched.
- Working: the action keeps its label with `ThemedButton`'s spinner over it and blocks the press, and the skip is
  disabled. The separate `ActivityIndicator` is gone.
- `+not-found.tsx`: `PushedScreen`, an `AppBar` titled "Not found" (no back), the message in the display role and a quiet
  "Back to the roster" button that navigates to `/`.
- `_layout.tsx` boot failure: `ThemedText` title and a negative `StatusLine`, on the scheme's `background` (it was the old
  `backdrop` alias).

**Differs from the figure**

- The figure's "Working…" line is not in the approved copy: the busy button's spinner stands for it.
- The wrong-code failure sits under the field as a `StatusLine`, not inside `ThemedField` (it also carries "offline" and
  "failed", which are not about the code), so the field's own hint stays visible under it.
- "Not found": `AppBar` without a back draws the Cinzel root title, the figure a Barlow sub-title.
- The secrets' boxes and the mono face are drawn here, not by a shared component.

**Tests:** the busy check reads `accessibilityState.busy` on the action; the label assertions lost `toUpperCase()`; new:
the code field leaves capitals and corrections off; the ask face holds the action and the skip and not Continue. The
not-found route and the boot failure have no test (a test file under `src/app` would become a route; the boot failure is
inside `RootLayout`). `npm run verify` green.

**Seen on the emulator (dark, 2026-12-14):** "Not found" (an unmatched deep link): the Cinzel bar title, the message and the
quiet "Back to the roster", which led to the Arena roster. The account screen (`/account`, the ask face), at 1× and at 360 dp
/ 200 % after an app restart: the title wraps, the hint stays visible under the field, the filled "Create an account" and
the outlined "Continue offline" are full width and scroll with the page. Nothing was pressed or typed. (A first launch
showed the old bundle: the app has to be force-stopped after Metro starts.)

**Not checked:** the secrets face and the error and busy states (they need an account to be created), the boot failure
(needs a failing database or font), light, TalkBack, the gate in front of the roster on a fresh install.

### Parere di Fable (advisor) — step 15

- Before: check `ThemedField`'s capitalising and the `testID` on the input; no pinned action on the gate; the gate is
  outside the `Stack`; the boot failure must not depend on what failed; keep the testIDs and `selectable`; no new copy
  ("Working…"); `Link asChild` for the route (not done: the quiet button calls `router.navigate('/')`, which worked on
  the emulator); leave the old components for the last group. Done.
- Closing: committed as `0362dfe` after the owner's "effettua il commit".

## Step 16, the last group, part 1: the sections leave the old scaffold (commit `473cc1c`)

Built. Picked from "What comes next" item 5 under "procedi con il prossimo passo"; the last group is split
(advisor): this part changes no colour and no behaviour, the rest follow.

**What changed**

- Roster, Collection and Upgrade (and the Catalogue) stand on `PushedScreen` instead of `ScreenScaffold`: the same top
  and side insets, no bottom inset, and the scheme's `background` instead of the old `backdrop` alias. `ScreenScaffold`
  and its `screenGutter` export are removed (nothing else used them; `layout.screenGutter` stays).
- `_layout.tsx`: the stack's `contentStyle` reads the scheme's `background` through `useTheme`, so it follows the scheme
  once light is on; the root layout no longer imports the static `color`.

**Closed, not built**

- The Upgrade alternate ("Ceilings and bargains · default", "Changing grade 7 clears what has been read") has been in
  since step 7 (seen on the emulator in step 14's pass): the HANDOFF item was stale.
- The remaining notices of mockup section 9 (the duplicate-player note, the picker's reading and failure states) are in
  the code from steps 10 and 11. The picker's missing "Try again" is still the owner's question from step 11.

**What is left of the last group, in this order (each its own part):** (2) fold `ArenaText` into `ThemedText` and move
`CompareBar`, `RecordBadge`, `SearchInput`, `SegmentedTabs`, `SortChip`, `StatLine`, `StatRow`, `ViewerCard` off it, then
delete the old components and `FormField`; (3) the lint rule against the static `color`, **with its own probe in
`check:rules`** (`CLAUDE.md`), and `tokens.test.ts` for both schemes; (4) light on: `userInterfaceStyle: 'automatic'`
in `app.config.ts` (native config: a dev-client rebuild is needed before a device shows it), `LIGHT_SCHEME_ENABLED`
true (`themes.test.ts:160` asserts false), `StatusBar style` and the remaining dark-only values in `_layout.tsx`.

**Tests:** none added (the frames are the same in dark, and the screens' tests render through them). `npm run verify`
green: 102 suites and 1661 tests in the app, 77 and 1164 under coverage; one run failed on a 5 s timeout of the scrypt
keystore test (`keystore.test.ts`, "opens the scrypt keystore too"), which passes alone and on the rerun.

**Seen on the emulator (dark, 1×, 2026-12-14):** the Arena roster, Collection and Upgrade look as before: the same
background, bars and spacing, the bottom bar docked, nothing clipped at the bottom edge. (The owner's phone was also
attached: every command named `-s emulator-5554`; the first batch, without it, was refused for the ambiguity and ran
nothing.) **Not checked:** 360 dp / 200 %, the Catalogue's bottom edge, light.

### Parere di Fable (advisor) — step 16

- Before: start the last group as part 1 with no behaviour change; split light on into its own part (native config, the
  hard-coded `StatusBar`, `contentStyle`, the test asserting false); the lint rule needs a `check:rules` probe; `ArenaText`
  cannot be deleted while `ThemedText` wraps it. Done.
- Closing: not asked for; the step was committed as `473cc1c` after the owner's "Check emulator first" and its look.

## Step 17, the last group, part 2: the old components go, `ArenaText` is folded into `ThemedText` (commit `ca84326`)

Built. Picked under "Procedi con la parte 2".

**The owner's direction, so the next session does not undo it:** `ThemedText` is the text primitive and `ArenaText` is
gone; the `Themed*` names stay (they are not renamed to the plain ones). The comments that described the reverse plan
(`ThemedText`, `ThemedButton`, `ThemedField`, and CHECKPOINT_8's "take the plain names") now say so.

**What changed**

- Deleted, with their tests, Catalogue sections and exports: `ArenaButton`, `FormField`, `StatRow`, `SegmentedTabs`,
  `SortChip`, `ViewerCard`, `RecordBadge`, `CompareBar` (nothing but the Catalogue and tests used them; the redesigned
  `ThemedButton`, `ThemedField`, `StatLine`, `UnderlineTabs`, `FilterChip`, `RecordText`, `CompareLine` took their
  places in steps 5 to 13). `CompareLine` now owns its props type.
- `ThemedText` is the whole primitive (its header carries the three decisions and why the prop is `variant`): the scheme's
  colours through `useTheme`, `tabular-nums` on numerics, a family name and no `fontWeight` when the faces are bundled,
  no font-scale cap by default. `ArenaText.test.tsx` was ported to `ThemedText.test.tsx` (all nine tests). `Tone` and
  `ArenaTextProps` had no importer outside the deleted components; `accentBright` as a tone had no live caller.
- Gate scripts: `scripts/check-boundaries.mjs`'s "may reach the design system" probe imports `ThemedText` now, and
  `eslint.config.js`'s raw-colour message says `ThemedText`. No rule changed; `check:rules` still passes all of its
  deliberate violations (20, 19 and 7 checks).
- Docs and comments: `ARCHITECTURE.md`'s component list, `fontAssets.ts`, `typography.ts`, `SearchInput.tsx`,
  `rosterUiState.ts`, and the "takes over X's place" notes of the components that did.
- The Catalogue keeps its one `color.backdrop` (static) for part 3, which removes the static `color`.

**Tests:** 1634 in the app (it was 1661: the deleted components' own tests are gone; nothing that tested a live
component was dropped), 1164 under coverage. `npm run verify` green.

**Colour drift:** the old static palette had a different ink (232, 239, 236) from the scheme's (236, 230, 216). Only text
that still drew through the static `ArenaText` could move, and none of it is live on a screen; the roster's search field
(`SearchInput`, `SearchField`) draws its own colours and looks as before.

**Seen on the emulator (dark, 1×):** the Arena roster (search field, chips, rows) and the Catalogue (search field, the
numeric text section, the scheme button and the samples) as before. **Not checked:** 360 dp / 200 %, light.

### Parere di Fable (advisor) — step 17

- Before: delete the dead components first, then fold `ArenaText`; move `CompareBarProps`; check the lint exemptions
  (none by path), the palette drift, `accentBright`, the exports; port `ArenaText`'s tests; write the owner's
  direction into the log. Done.
- Closing: not asked for yet.

## Step 18, the last group, part 3: the static `color` goes, and a lint rule keeps it out (commit `12165b1`)

Built. Picked under "Procedi con la parte 3".

**What changed**

- `color` is no longer exported from `tokens.ts` (nor from the `index.ts` barrel); `tokens.ts` holds `space`, `layout`
  and `radius` only, and its header says where colour lives now. The palette and the alpha-contrast essay went with it
  (the contrast table lives in `themes.ts` and `themes.test.ts`).
- **Decision for the owner to veto: `ProgressBar` and `SearchField` are deleted** (and `components.test.tsx`, which held
  only `SearchField`'s two tests). No screen used either: `Meter` and `SearchInput` replaced them (both comments said
  so), and porting `ProgressBar` would have needed the `sheen` and `shade` colours that `ColorScheme` does not have.
  `SearchInput`'s behaviour is covered in `redesignComponents.test.tsx`. Recoverable from `ca84326`.
- `Catalogue.tsx`: its SearchField section is gone and the scroll content no longer paints `color.backdrop` itself
  (`PushedScreen` already paints the scheme background, the same `#07100d` in dark).
- **The rule:** `no-restricted-imports` in `eslint.config.js`, one block over all of `src/` (design system, tests and
  routes included), rejecting an import named `color` from the design-system barrel or `tokens`. It is a rule apart from
  `no-restricted-syntax`, so the "last block wins" trap of the other rules cannot replace it. The raw-colour message now
  says `useTheme().color`. The type checker already rejects the import; the rule is the second wall, against the
  export being re-added to make a file compile. A namespace import (`import * as ds`) is not matched.
- **The probe** (`check:tokens`, now 23 checks, `no-restricted-imports` added to its rule ids): rejects `color` from the
  barrel in a feature, from `./tokens` inside the design system, and from the barrel in a route test; allows
  `useTheme().color` (so the rule is not over-broad). The "token values are legal" case no longer imports `color`.
- `tokens.test.ts` is deleted rather than rewritten: it tested only the static palette, and `themes.test.ts` already
  asserts every one of its cases for both schemes (text tiers, accent, negative, onAccent, the decorative tokens). Nothing
  was left to port.
- Comments: `themes.ts`, `useTheme.ts`, `Meter.tsx`, `SearchInput.tsx` no longer talk about the alias or the old components.
  `LIGHT_SCHEME_ENABLED` is still `false`; its comment says the wait for the alias is over and what is left is looking at
  the screens in light.

**Tests:** 1613 in the app (it was 1634: the two deleted files), 1145 under coverage. `npm run verify` green;
`check:rules` all probes ok (20, 23, 7).

**Seen on the emulator:** not looked at (no screen changed; the Catalogue lost one section). **Not checked:** the Catalogue
bottom edge.

### Parere di Fable (advisor) — step 18

- Before: migrate the three consumers then delete the export; delete the unused `ProgressBar` and `SearchField` and say
  so; use `no-restricted-imports` in one block (not `no-restricted-syntax`, whose last block wins) and add it to the probe's
  rule ids; probes for reject (barrel, `./tokens`) and allow (`useTheme().color`), and rewrite the allow case that
  imported `color`; port nothing from `tokens.test.ts` that `themes.test.ts` lacks; fix the stale prose. Done.
- Closing: not asked for yet.

## Step 19, the last group, part 4: the light theme is on (commit `0092447`, seen on the emulator)

Built. Picked under "Procedi con la parte 4". ADR-0051 records the decision.

**What changed**

- `LIGHT_SCHEME_ENABLED = true` (`themes.ts`) and `userInterfaceStyle: 'automatic'` (`app.config.ts`): the OS picks the
  scheme, `useTheme` follows it. The flag stays as the one switch back to dark-only. `android/` is generated and
  git-ignored, `expo-system-ui` (which applies the style) is a declared dependency, and `uiMode` is in the main
  activity's `configChanges`, so a theme change does not recreate the activity and cannot reset the setup gate's latch
  (the recovery code stays on screen).
- The status bar follows the scheme (`_layout.tsx`: light icons on dark, dark icons on light) instead of a fixed `light`.
- **Splash and adaptive icon stay dark in both modes (`#07100d`)**: the splash image is not drawn for a light background.
  A light variant of the image is a follow-up if the owner wants one (the plugin accepts a `dark` key, so the change is
  the other way round: a light default and the dark one under `dark`).
- No other dark-only value was found: no hex or `rgba` outside `themes.ts`, no `Appearance` use; platform defaults
  (`ActivityIndicator`, cursor) are already given theme colours.
- **Tests:** jest-expo reports the OS as `light`, so flipping the flag moved about fifteen native tests into light. The
  native project now pins the OS scheme to dark (`jest.setup.native.js`, a mock of `useColorScheme`, wired in
  `jest.config.js`); a test that means light changes the mock. `useTheme.test.tsx` was rewritten (light follows the OS;
  dark, and "unspecified", give dark; dark by default under test); the old `spyOn(ReactNative, 'useColorScheme')` had
  never taken effect, it only looked right because the default was light. `themes.test.ts` now asserts light ON and the
  `false` branch of `resolveScheme`.
- 1616 tests in the app, 1146 under coverage. `npm run verify` green; `check:rules` 20, 23, 7.

**Seen in light:** **nothing.** The installed dev client has `userInterfaceStyle: 'dark'` baked in, so the emulator stays
dark whatever the JS says; only the Catalogue's override shows light, and it is not logged as "seen". The change needs a
rebuilt dev client (`expo run:android` on `emulator-5554` only, the owner's phone is attached) or an EAS build, then a
look at every screen in light: roster, collection, upgrade, player detail and form, the picker, "You" and its pages,
every sheet, the account gate, Not found, TalkBack contrast.

### Seen in light on the emulator (2026-12-14, `emulator-5554`, `cmd uimode night no`, 1×)

Rebuilt locally (`expo prebuild` then Gradle `assembleDebug`, x86_64) and installed on the emulator only. Seen, light:
the account gate's ask face (Cinzel title, outlined field, filled green "Create an account", outlined "Continue offline",
dark status-bar icons), the empty roster (bar, "Who are you?", outlined search, selected "Rank" chip, empty state, the
section bar with its selected pill), Collection (empty state and "Open You"), Upgrade (text, filled "Find material",
selected "Grade 7 on" chip, the "Ceilings and bargains · default" row with "Edit"), "You" (four nav rows), Not found, and
the Catalogue (its numeric text in light; its Redesign sample stays dark on purpose, it is forced by its own button).
Nothing looked wrong: no dark island, no unreadable text, status-bar icons follow the scheme.

**A second look, same day** (after the owner re-entered their recovery code, the roster synced: 41 players): the roster with
data (the "Your avatar" hero with its large mono figure and "Update my stats", the search field, the chips, rows with a
rank in Cinzel, `1W · 0L` records, the viewer's row washed), a player's detail (large Cinzel name, green CP figure, the
Stats table, the "Vs you" tab with the head-to-head counters and the green and red comparison bars), the player form
(opened with Edit, **left with Cancel, nothing saved**: outlined fields, "Fill from screenshot", pinned "Save changes"),
and the three "You" pages: avatar (chips, address field, "Save avatar"), keystore and purchases (two limit fields, "Save
limit", the keystore text field) and roster backup ("41 players and 26 records…", Export and Import). All readable, no
dark island; the green and red bars and the `-92,3%` delta text keep their contrast on paper.

**A third look** (emulator back up after a restart, Metro again): the Catalogue with the scheme button set to light. Seen
and readable: the sheet ("Buy this piece", pinned Buy), the sheet with its footer pair ("Before buying": "Buy for real
(1,200 NCG)" and Back), the dialog ("Remove this player?": Keep pressed, **Remove not pressed**), the toast ("Saved"),
the disabled and busy buttons, the empty state, the error state with "Try again" in red, the skeletons (faint but
there), the tabs, the chips, a valid field and one with its error. Then 360 dp (`wm density 640`) with a 200 % font
(`font_scale 2.0`): roster (the viewer card stacks into one column, "82.110,27" breaks before its "M", as already
noted), the "You" hub (every row wraps, nothing clipped), the new-player form. Density and font scale were put back
(560, 1.0), the theme to `auto`.

**Found, not light-specific: the docked keyboard hides the pinned bar.** In the new-player form, with the keyboard up
(the emulator's keyboard was docked this time), the "Add player" bar is **not** above it: at 1× the body ends at the
keyboard and the bar is out of sight; at 360 dp / 200 % the focused Name field sits half under the keyboard as well.
With the keyboard closed (Back) the bar is pinned at the bottom as drawn. `PushedScreen` leaves the resize to Android
(`KeyboardAvoidingView` only on iOS) and `PinnedBar` reads `useKeyboardHeight`; that assumes the window shrinks, and
here it does not. This answers the open question of steps 10 and 12 for this emulator.

**Fixed, same day (commit `dc3ffbc`).** The emulator is API 36 and the app is edge to edge (SDK 57):
`adjustResize` no longer shrinks the window, so the keyboard was drawn over it, and both `KeyboardAvoidingView`s
(`PushedPage`, `PlayerFormScreen`) passed `behavior={undefined}` on Android, which does nothing. New
`KeyboardInset` (design-system) wraps `KeyboardAvoidingView` with `padding` on both platforms; both places use it, and
their comments now say why. JS only, no rebuild. Test: `KeyboardInset.test.tsx` pins `padding` on iOS and Android.
Seen on the emulator (light, docked keyboard): new-player form at 1× (Name focused: "Add player" sits on the keyboard;
after Back it returns to the bottom with the navigation inset); at 360 dp / 200 % (Name visible, the bar on the
keyboard); `/you/avatar` (the address field and "Save avatar" both above the keyboard). Nothing was typed or saved.
**Not checked:** a floating keyboard (the emulator's would not undock), the owner's phone, a sheet's passphrase field:
`Sheet.tsx` has no keyboard handling of its own and sits in its own window, so it may need the same; not read further
and left alone.

**Not seen in light:** the secrets face and error/busy states of the gate and the boot failure (the owner is signed in;
reaching them means clearing the app's state, which the rules forbid on this emulator), the picker, the real sheets of
Market and the planner (they need an offer and a press that acts), TalkBack. The splash is dark by choice.

**What it took, so the next build is quicker**

- `expo prebuild` clears and recreates `android/` (git-ignored): it loses `android/local.properties`, so write
  `sdk.dir=C:/Users/<user>/AppData/Local/Android/Sdk` again before Gradle.
- Build only `x86_64` for the emulator (`-PreactNativeArchitectures=x86_64`); the emulator's primary ABI is x86_64 and an
  arm64-only APK crashes in SoLoader (`libreactnative.so` not found).
- **`expo-sqlite` had no `x86_64` library in the app** (the app crashed with `libexpo-sqlite.so not found`; only an
  `arm64-v8a` copy came from a prebuilt artifact). Adding it to `expo.autolinking.android.buildFromSource` in
  `package.json` fixed it. **That edit is uncommitted: keep it only if the owner wants x86_64 builds from source** (it is
  also what an x86_64 build needs; EAS arm64 builds do not care).
- `adb install -r` over an install of another ABI keeps the old ABI and crashes; the app had to be **uninstalled** (the
  owner agreed; its local data on the emulator went with it, and the owner re-entered their recovery code).
- Metro must be up before the first launch, or the app reports "Unable to load script".
- Emulator theme set back to `auto`; Metro and the app stopped by PID.

### Parere di Fable (advisor) — step 19

- Before: check that `android/` is generated and `uiMode` is in `configChanges` (the recovery code must survive a theme
  change); flip the flag first and run both Jest projects to see what moves; pin dark in tests rather than rely on the
  default; status bar from `useTheme().name`; decide the splash and say so; ADR line; stop before the rebuild. Done.
- Closing: not asked for yet.

## Closing of Checkpoint 8 (2026-12-15)

The implementation is built end to end: steps 1 to 19, the static `color` gone and fenced off by a lint rule, the light
theme on, the docked-keyboard defect found and fixed. `npm run verify` is green on the closing tree: **1619 tests in the
app, 1146 under coverage, 46 in the backend**, typecheck, lint, the three `check:rules` gates and Prettier included.

**Closed with these declared open (the owner agreed on 2026-12-15; none was checked, none is a known failure):**

- A **floating keyboard** (the emulator's would not undock).
- The **owner's phone** (adb id `R3CTA0BZTJT`): nothing in the redesign was run on it.
- A sheet's **passphrase field**: `Sheet.tsx` has no keyboard handling of its own and sits in its own window, so it may
  need what `KeyboardInset` gave the pages.
- The **account gate's secrets face and error/busy states, and the boot failure**: reaching them means clearing the
  app's state, which `CLAUDE.md` and the handoff forbid on the paired emulator.
- The **real Market and planner sheets** (they need an offer and a press that acts) and the **picker** in light.
- **TalkBack.**
- Whether the **Maestro flows** still run (`player-detail.yaml`, `catalogue.yaml`): never run; `clearState`.

These, the other open items of [HANDOFF.md](HANDOFF.md) and the regression sweep are carried into
[CHECKPOINT_9.md](CHECKPOINT_9.md). The advisor was not asked to close the checkpoint as a whole (the master prompt
requires it at Checkpoint 10, and before a group of screens is declared done, which it was for each step).
