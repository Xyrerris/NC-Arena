# Checkpoint 8 — Implementation log

Started 2026-11-22, after the mockups were approved (`CHECKPOINT_7.md` §9). Branch `feature/application-design-restyle`.
Nothing is committed. Each step ends green on `typecheck`, `lint`, `check:rules`, `format` and both Jest projects.

## Step 1 — Colour schemes (done, not yet committed)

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
