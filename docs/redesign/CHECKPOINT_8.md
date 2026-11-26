# Checkpoint 8 — Implementation log

Started 2026-11-22, after the mockups were approved (`CHECKPOINT_7.md` §9). Branch `feature/application-design-restyle`.
Steps 1 and 2 are committed (`1382ae4`, `37242ad`). Each step ends green on `typecheck`, `lint`, `check:rules`, `format` and both Jest projects.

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
