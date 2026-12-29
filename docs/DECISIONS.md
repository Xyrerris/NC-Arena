# Decisions (ADRs)

One entry per decision that would otherwise be re-litigated. Newest last.
Open questions live in [ARCHITECTURE.md §9](ARCHITECTURE.md); they move here once answered.

---

## ADR-0001 — Pin Expo SDK 57 / React Native 0.86.2

**Date:** 2026-08-14 · **Status:** accepted · **Phase:** 0

**Context.** ARCHITECTURE.md §3 says to pin the SDK at project start and record it. At the
time of writing, `expo@latest` is **57.0.13** and `react-native@latest` is **0.87.0** — but
the version SDK 57 is built and tested against is **0.86.2**.

**Decision.** Pin `expo ~57.0.13`, `react-native 0.86.2`, `react 19.2.3`. Add dependencies
with `npx expo install`, never bare `npm install`, so the SDK resolves the compatible
version rather than the newest one. Two examples from this phase: `@shopify/flash-list`
resolved to **2.0.2** where npm's latest is 2.3.2, and `jest-expo` was installed through
`expo install` for the same reason.

**Consequences.** Upgrades are scheduled work with their own ADR, not a side effect of an
install. `expo-doctor` runs in CI to catch drift. The cost is being a version or two behind
`latest` on individual libraries, which is the intended trade.

**FlashList is the exception, 2026-11-19.** `@shopify/flash-list` is pinned at **2.3.2**, not the 2.0.2
that `expo-doctor` asks for. On RN 0.86 version 2.0.2 shifts its render window by the list's distance
from the top of the screen, so the top rows of the roster are never drawn (fixed once in `e7e0284`,
2026-09-30). `npx expo install --fix` put 2.0.2 back on 2026-10-15 (`0c5dc9b`) and the bug returned on
every build since. `expo.install.exclude` in `package.json` now keeps both `expo install --fix` and
`expo-doctor` from reverting it. Drop the pin only after a FlashList release that the SDK itself lists.

**Patch drift, 2026-08-20.** `expo-doctor` had been failing since Phase 0 — not on anything
this project did, but because SDK 57 moved on: `expo`, `expo-router`, `expo-splash-screen`,
`expo-linking` and `expo-background-task` were each a patch behind what the SDK expects.
Realigned with `npx expo install --fix`, which is the tool this ADR already mandates, and
`expo-background-task` gained its config plugin in `app.config.ts` at the same time.
`expo-doctor` now reports 21/21.

Patch alignment inside a pinned SDK is not the kind of upgrade the paragraph above is about
— it is the drift `expo-doctor` exists to catch, and letting it accumulate turns a red CI
step into background noise, which is worse than the drift.

---

## ADR-0002 — Routes live in `src/app/`, not `app/`

**Date:** 2026-08-14 · **Status:** accepted · **Phase:** 0

**Context.** ARCHITECTURE.md §4 was written with routes at the repository root (`app/`).
The SDK 57 default template puts them at `src/app/`. Expo Router supports both.

**Decision.** Follow the template: `src/app/`. Everything lives under `src/`, and the
`@/*` path alias maps to `./src/*`.

**Consequences.** ARCHITECTURE.md §4 updated to match. Following the template's convention
means future `create-expo-app` output, upgrade guides and community answers line up with
this repo instead of needing translation.

---

## ADR-0003 — Keep React Compiler enabled

**Date:** 2026-08-14 · **Status:** accepted · **Phase:** 0

**Context.** `experiments.reactCompiler` is **on by default** in the SDK 57 template.
ARCHITECTURE.md §8 was written assuming manual memoisation, and says the roster row
component is memoised while the screen is not.

**Decision.** Leave it on.

**Consequences.** The manual `React.memo` guidance in §8 becomes a fallback rather than a
rule: the compiler should handle row memoisation automatically. **This is not yet
verified** — Phase 3 measures the 1 000-row scroll with the compiler doing the work, and if
rows still re-render, the manual memo goes back in and this ADR gets a follow-up. Treat §8's
memoisation sentence as provisional until then.

---

## ADR-0004 — Android only; no web target

**Date:** 2026-08-14 · **Status:** accepted · **Phase:** 0

**Context.** ARCHITECTURE.md §9.6 keeps iOS as a costed open decision. Web was never in
scope. The template ships `react-native-web`, `react-dom`, a `web` block in the config, and
`.web.tsx` component variants.

**Decision.** No `web` block in `app.config.ts`, no `ios` block, no `react-native-web`, and
no web build script. `react-dom` **is** kept as a direct dependency — see below.

**Consequences.** Removing `react-dom` breaks `npm install` outright. `expo-router@57`
depends on `vaul` and `@radix-ui/*` for its dev overlay; those peer-depend on `react-dom`,
which then floats to `19.2.8` and demands `react@^19.2.8` while the SDK pins `react@19.2.3`.
Declaring `react-dom` at exactly `19.2.3` keeps the two in lockstep and the tree resolvable.

So: the app does not target web, but the dependency cannot be pruned. Recorded because it
looks like dead weight and will otherwise be "cleaned up" by someone, breaking the install.

---

## ADR-0005 — Jest split into `node` and `native` projects

**Date:** 2026-08-14 · **Status:** accepted · **Phase:** 0

**Context.** ARCHITECTURE.md §10 runs domain and formatting tests in plain Node with no RN
preset, and component tests through `jest-expo`.

**Decision.** One `jest.config.js` with two projects. `src/core/**/*.test.ts` (excluding
design-system) runs on `testEnvironment: 'node'`; components, hooks and screens run under
the `jest-expo` preset.

**Consequences.** The tests that guard the §2 numeric rules stay fast enough to run on
every save and cannot accidentally acquire a React Native dependency. Snapshot testing is
deliberately not configured as a visual gate — see the note in `jest.config.js`.

---

## ADR-0006 — Module-boundary rule was written but enforced nothing

**Date:** 2026-08-14 · **Status:** resolved 2026-08-18 · **Phase:** 0, closed in 2

**Context.** The Phase 0 exit criterion is not "the rule is configured", it is "a deliberately
added illegal import fails CI". That test was run, and it **failed to fail**:

```
# src/features/roster/index.ts
import { DATABASE_NAME } from '../../core/db';   // illegal per §4

$ npx eslint src/features/roster/index.ts
eslint exit code: 0        # ← guardrail did not fire
```

The cause is a major-version API change. `eslint.config.js` was written against
`eslint-plugin-boundaries` v5 syntax (`boundaries/element-types` + `rules` + string
selectors). The installed version is **7.2.0**, where the rule is renamed to
`boundaries/dependencies` and takes `policies` with object selectors. The old shape is
accepted, warned about, and **silently ignored** — so lint passes and reports nothing.

Retried with the `@/core/db` alias and with a relative path: same result, so this is not an
import-resolver problem.

**Status.** The migrated config is drafted but not applied: a repository `config-protection`
hook blocks edits to `eslint.config.js`. That hook is doing its job — it cannot distinguish
"weakening a rule to silence errors" from "repairing a rule that enforces nothing" — so
unblocking it is an explicit human decision, not an automated one.

**Until it was applied, the §4 boundary was documentation, not enforcement.** Treat every
import in `src/features/` as unguarded. This matters most in Phase 3, which is the first
phase that writes real feature code.

**Next action.** Temporarily disable the config-protection hook, apply the v7 migration, and
re-run the failing-import test above. The criterion is met when that command exits non-zero
with an ARCHITECTURE.md §4 message — not before.

**Re-verified 2026-08-18** while building Phase 2. Unchanged: the same illegal import still
exits 0, and `npx eslint .` still prints the v7 deprecation warnings on every run. Phase 2
wrote no feature code, so nothing shipped unguarded — but Phase 3 does, and this is now the
oldest open item blocking it.

**Resolved 2026-08-18.** The diagnosis above was right about the symptom and wrong about the
cause, which is worth recording because the wrong cause was the plausible one.

Migrating to v7 syntax removed every deprecation warning and changed nothing: the illegal
import still passed. The plugin's own debug output said why.

```
$ ESLINT_PLUGIN_BOUNDARIES_DEBUG=1 npx eslint src/features/roster/__probe.ts
[boundaries][debug]: Description of file "src/features/roster/__probe.ts":
  { "element": { "types": null, "captured": null, "isUnknown": true }, ... }
```

**`isUnknown: true`.** No file in the project was ever classified as any element, so no
policy could apply to anything. `boundaries/elements` patterns describe **folders**, and
Phase 0 wrote them as file globs — `src/core/db/**/*` where the plugin wanted
`src/core/db`. That defect is independent of the version; the v5 config would have enforced
nothing either. The deprecation warnings were a real problem sitting on top of a different
real problem, and fixing only the loud one left the rule exactly as inert as before.

The fix is therefore two changes, not one:

- Element patterns are folder patterns (`src/features/*` with `capture: ['feature']`).
- The rule is `boundaries/dependencies` with `policies`, object selectors and `{{...}}`
  templates.

One genuine violation surfaced the moment the rule woke up: `rosterRepository.test.ts`
imports `core/testing`, which no policy allowed. Rather than widen core/data's permissions,
test files are now classified (`boundaries/files`, category `test`) and the exception is
stated as "a test may reach the fakes". Production code still cannot — verified, because
core/testing opens a real `better-sqlite3` handle that must never reach a bundle.

**The criterion is now met, and it stays met.** `npm run check:boundaries` writes eight
deliberate probes — six that must be rejected, two that must be allowed — lints each, and
fails if any behaves differently. It runs as its own CI step, separate from `Lint`, because
that is the whole lesson here: a clean `eslint .` is indistinguishable between a rule that
enforces and a rule that classifies nothing. The check was itself checked by reintroducing
the folder-pattern defect and confirming it fails.

**Config protection.** The hook that blocked `eslint.config.js` in Phase 0 did not fire on
this edit. Recorded so the next person is not surprised in either direction.

---

## ADR-0007 — Phase 0 left two toolchain gaps that only a real test could find

**Date:** 2026-08-18 · **Status:** accepted · **Phase:** 2

**Context.** Phase 0 configured the Jest projects and the typecheck, but shipped with
`jest --passWithNoTests` and zero test files. Both configurations were therefore
declared and never executed. The first Phase 2 test run failed twice before it ran:

```
Cannot find module 'babel-preset-expo'      # jest.config.js referenced it; nothing declared it
error TS2593: Cannot find name 'describe'   # TypeScript 6 no longer auto-includes @types/*
```

`babel-preset-expo` existed only nested under `node_modules/expo/`, which Babel cannot
resolve from the project root. And TypeScript 6.0.3 does not pull every
`node_modules/@types` package in without a `types` entry, so `@types/jest` was installed
and inert.

**Decision.** Declare `babel-preset-expo` as a devDependency (build-time only — it is
never bundled) and add `"types": ["jest", "node"]` to `tsconfig.json`.

**Consequences.** A configuration nobody has run is a configuration nobody has checked.
This is the same class of finding as ADR-0006, and the same lesson: the Phase 0 exit
criteria were written as "verify it fails" for a reason, and the two criteria that were
not written that way are the two that were wrong. Phase 1 should assume its own test
scaffolding is unproven until a test fails for the right reason.

---

## ADR-0008 — One ranked list of 15, viewer at rank 9

**Date:** 2026-08-18 · **Status:** accepted · **Phase:** 2

**Context.** ARCHITECTURE.md §7 and prototype defect 4: the prototype ranks 14 players
1–14, gives the viewer an independent `rank: 12`, and reports `count = DB.length + 1 = 15`.
Three numbers that cannot all be true.

**Decision.** `assets/seed.json` is one ranked list of 15 with the viewer flagged rather
than stored separately. Ordering is score descending — the order the prototype's own `DB`
array is already in. Krios (score 1842, CP 2,145,880) lands at **rank 9**, and the count
of 15 turns out to have been right by accident.

The merge was checked against combat power as well as score: both orderings produce the
identical sequence for all 15, so the single list is not an artefact of picking a key.
`localSeedRosterSource` asserts the ranks form a contiguous `1..n` on every load, so the
inconsistency cannot walk back in through a hand-edited seed.

**Consequences.** The "registered players" count is now `players.length`, not
`length + 1`. Player ids are opaque and deliberately non-ordinal (`plr_9d41c0`), so
nothing can derive an id from a name or a rank — which is the prototype's actual
navigation bug (defect 2), not just its symptom.

---

## ADR-0009 — Half-up means ties away from zero, and the formatter takes a locale

**Date:** 2026-08-18 · **Status:** accepted · **Phase:** 2

**Context.** ARCHITECTURE.md §2.2 bans `toFixed` and requires "a half-up helper
implemented in integer arithmetic", without saying which half-up or which locale.

**Decision.** Three things, stated because each is a fork:

- **Ties round away from zero**, i.e. Java's `RoundingMode.HALF_UP` rather than
  round-half-ceiling. This is the rule the Kotlin proposal's `BigDecimal` would have used.
- **No float is ever produced.** `divideHalfUp` takes the remainder first
  (`abs % d`, then `(abs - r) / d`), both exact for safe integers, and decides the tie on
  `2r >= d`. Rounding a double half-up would still answer "9.99" for 9.995, because by
  then the value is 9.99499999999999921 — the defect is upstream of the rounder.
- **`createStatFormatter(locale)`**, with the default instance pinned to `'en-US'`.
  Grouping is probed at construction: if `Intl` groups correctly it is used, since it
  knows the locales that do not group in threes; otherwise a hand-rolled grouper takes
  over. The §6 fallback is therefore always present rather than conditional on a device
  check, and `expo-localization` stays out of core/common so the module keeps running in
  plain Node.

**Consequences.** The Phase 0 exit criterion "`Intl.NumberFormat('en-US').format(...)` on
a real Android device" is **still worth running** — it decides whether the separators come
from ICU or the fallback — but it is no longer load-bearing for correctness. Tests cover
`9.995 B -> "10.00 B"`, `99.95 B -> "100.0 B"`, `100 B`, `Int32.MAX + 1`,
`MAX_SAFE_INTEGER`, rejection above 2^53, and `71.05 % -> "71.1%"` (where `toFixed(1)`
answers `"71.0"`) — the crit-scale twin of the 9.995 case.

---

## ADR-0010 — `deltaPercent` signs from the rounded value; a zero baseline renders "—"

**Date:** 2026-08-18 · **Status:** accepted, pending product confirmation · **Phase:** 2

**Context.** The prototype computes `pct = (theirs - mine) / mine * 100` and renders
`(pct >= 0 ? '+' : '') + pct.toFixed(1)`. Two edges fall out of that: the sign is decided
on the _unrounded_ value, so a delta of −0.04 % renders `"-0.0%"`; and `mine === 0`
divides by zero and renders `Infinity`.

**Decision.** The sign follows the rounded value, so a hairline deficit renders `"+0.0%"`.
A zero baseline returns the em dash `"—"` rather than throwing or emitting `Infinity`.

**Consequences.** Both are deliberate divergences from the ported behaviour and are
tested as such. `"—"` is a placeholder for a product answer, not the answer: ROADMAP.md
Phase 4 already owns the Vs You semantics (defects 6 and 7 — tie handling and the
inverted-reading delta colour), and this belongs in the same conversation. If Phase 4
decides the row should say something explicit, the change is one constant.

---

## ADR-0011 — The `RosterSource` port lives in core/common

**Date:** 2026-08-18 · **Status:** accepted · **Phase:** 2

**Context.** `localSeedRosterSource` (core/data) and the Phase 5 remote source
(core/network) must implement the same interface. §4 forbids core/network from importing
core/data, so the port cannot live where its first implementation lives. It cannot live in
core/model either, because it returns `Result<RosterSnapshot>` and core/model imports
nothing.

**Decision.** `RosterSource` and `RosterSnapshot` live in `core/common`, alongside
`Result`. core/network, core/data and core/db may all import it, which is exactly the set
that needs it.

**Consequences.** Phase 5's "the `features/` diff for this phase is empty" exit criterion
now has a mechanism behind it rather than a hope: the only line that changes is which
source is passed to `createRosterRepository`. `RosterEntry` and `PlayerDetail` — referenced
by §7 but never located — are in core/model, since both are pure aggregates.

---

## ADR-0012 — Observers return `{ query, map }`, and `ArenaDatabase` is widened with `any`

**Date:** 2026-08-18 · **Status:** accepted · **Phase:** 2

**Context.** §7 has the repository return `LiveQuery<T>` observers, and §10 requires sort
and search to be tested "against `better-sqlite3` in Node — no emulator in this phase's
test loop". `useLiveQuery` is a React hook that takes a Drizzle query, so a repository that
returned data would have to call it, which would pull React and `expo-sqlite` into the one
layer that has to stay runnable in Node.

**Decision.** Each observer returns `{ query, map }`: the Drizzle query, and the mapping
from its rows to domain objects. On device the query goes to `useLiveQuery` and `map` is
applied to the result; in Node the test calls `query.all()` and applies the same `map`. The
generic is over the query type, so the concrete Drizzle type survives to the call site
instead of pushing a cast into every screen.

`ArenaDatabase` is `BaseSQLiteDatabase<'sync', any>`. `unknown` was tried first and does
not work: `transaction(cb)` puts the result type in a callback parameter, which makes the
type invariant there, so with `unknown` **neither** driver is assignable and the seam does
not exist at all. The `any` is confined to a type no query in the module reads.

**Consequences.** 55 tests run in about two seconds with no emulator, including all three
sorts, case-insensitive search, LIKE-wildcard escaping, and survival across a close/reopen
of a real database file. The cost is one `any` and one indirection at each call site;
Phase 3 is where that indirection is judged in practice.

Two smaller decisions recorded here rather than in their own entries:

- `babel.config.js` and `metro.config.js` now exist, solely so `babel-plugin-inline-import`
  can inline the generated `.sql` files that drizzle-kit's `driver: 'expo'` output imports.
  Without them the migrations bundle does not resolve.
- Search escapes `%`, `_` and `\` and declares `ESCAPE '\'`. Unescaped, a search for `_`
  matches every row — so the test asserts that a query of `_` returns the one player whose
  name contains a literal underscore, not merely that it returns nothing.

---

## ADR-0013 — The contrast floor is implemented, and is a test rather than a comment

**Date:** 2026-08-20 · **Status:** accepted, pending design sign-off · **Phase:** 1

**Context.** ARCHITECTURE.md §2.4 measures six of the prototype's text opacities against
WCAG AA and finds all six failing, between 2.44:1 and 3.67:1. It states the fix as a
decision — "any token intended for text clamps at α ≥ 0.50" — while ROADMAP.md keeps design
approval open as decision 5. A token module cannot defer: it has to write a number down.

**Decision.** Implement the clamp. `color.text.*` holds five values from α 0.50 to 1.0;
`color.decorative.*` holds the sub-floor values the design uses for hairlines, bar tracks
and chip fills, where contrast does not apply because nothing there is text.

The measurements were re-derived from the sRGB definition rather than copied, and they
reproduce §2.4 exactly. One value §2.4 does not list: α 0.50 on the `raised` surface is
**4.66:1**, so the floor holds on all three backgrounds rather than only on `surface`.

`tokens.test.ts` computes every ratio at run time and fails below 4.5:1. It also asserts
the converse — that every `decorative` token is _under_ 4.5:1 — because a decorative value
that starts clearing AA is usually a value that has quietly become text, and belongs in the
other group where the floor applies.

**Consequences.** If design waives AA, the waiver is one edit to `color.text` and one
deliberate change to the test. That is the whole reason the values live in one file, and it
is why implementing before sign-off is cheap rather than presumptuous. Until then the app is
AA-compliant on text contrast and the prototype's exact opacities are not what ships — a
visible difference the design review should be shown.

---

## ADR-0014 — Leading is a multiplier, and ArenaText is the only text in the app

**Date:** 2026-08-20 · **Status:** accepted · **Phase:** 1

**Context.** React Native scales `fontSize` with the OS font setting and does **not** scale
`lineHeight`. ARCHITECTURE.md §2.5 gives text scaling the same severity as the data
constraints, and the product's promise is a thirteen-character number rendered in full.

**Decision.** Three things, all in one place:

- **`lineHeight` is never stored in pixels.** The type scale carries a unitless `leading`
  and `ArenaText` computes `fontSize × leading × fontScale` at render. Most roles omit
  leading entirely and let the font metrics decide, which is what a single line wants anyway.
- **No `maxFontSizeMultiplier` by default.** Capping the scale is an accessibility
  regression, so it is opt-in per call site and Phase 6 audits each one. The layout is what
  has to survive 200 %, not the text — hence `flexWrap` and `rowGap` on every numeric row
  rather than `numberOfLines`.
- **Colour is a `tone`, not a string.** No prop accepts a hex, so the §2.4 floor is
  unavoidable rather than remembered.

`fontVariant: ['tabular-nums']` is set for every numeric role whether or not JetBrains Mono
is bundled, because the jitter it prevents is a property of the _fallback_ font.

**Consequences.** jest-expo runs at `fontScale` 2, so every component test in the design
system is already a 200 % font-scale test. That was luck rather than design, and it is
recorded here so nobody "fixes" the environment to 1 and quietly deletes the coverage.

**Amended 2026-11-26.** The premise above is wrong: React Native applies the OS setting to
`lineHeight` itself, on both platforms. `ArenaText` therefore applied the scale twice
(`bodySmall` measured 18 dp a line at 100 % and 43 dp at 200 % on an Android 16 emulator).
`lineHeightFor` now returns `fontSize × leading` and leaves the scaling to React Native. Leading
stays unitless and the other decisions stand. Open: Android 14+ scales the two values separately
on a non-linear curve, so at 200 % `body` delivers about 1.4 instead of 1.65.

---

## ADR-0015 — Spacing is keyed by its own value

**Date:** 2026-08-20 · **Status:** accepted · **Phase:** 1

**Context.** ROADMAP.md Phase 1 wants a spacing scale "typed `as const`, so a value outside
the scale is a type error rather than a review comment". The prototype uses sixteen distinct
spacing values. Sixteen semantic names is not a scale, it is a thesaurus; snapping to eight
steps changes a design the roadmap calls final.

**Decision.** `space[16]`, not `space.wide`. The keys are the numbers, so the scale holds
every value the design uses, `space[15]` does not compile, and a style reads the way the
prototype does. Two off-grid values are snapped — 9 px and 58 px, to 8 and 56 — because a
scale with a 9 in it is a list. Recurring roles get semantic aliases on top
(`layout.screenGutter`, `layout.cardPadding`, `layout.minTouchTarget`), which is where
intent belongs.

**Consequences.** The type system enforces membership; the ESLint rule enforces that
features go through it at all. Both are needed — the first cannot see a bare `24` written in
a screen's stylesheet, and the second cannot tell 16 from 15.

---

## ADR-0016 — Every architectural rule gets probes, and two more Phase 0 configs were untested

**Date:** 2026-08-20 · **Status:** accepted · **Phase:** 1

**Context.** ADR-0006 was a rule that looked configured and enforced nothing. ADR-0007 was
two configurations that were declared and never executed. Phase 1 adds a third rule of the
same kind — no raw colours or spacing outside core/design-system — and ran the jest-expo
project for the first time.

**Decision.** `scripts/lint-probe.mjs` is a shared runner; `check-boundaries.mjs` and
`check-design-tokens.mjs` are its two suites, seventeen probes between them, wired to
`npm run check:rules` and a CI step separate from `Lint`. A rule that has not rejected
something is not known to work.

One probe is not about tokens at all: it asserts that `toFixed` is _still_ rejected in
core/common. `no-restricted-syntax` is replaced wholesale by the last config block matching
a file, so adding the token rules in a second block would have silently deleted the §2.2
rounding ban for every file both covered. Nothing would have failed. That is ADR-0006's
failure mode exactly, and it is now a test.

**What running jest-expo for the first time found.** React Native Testing Library 14's
`render` is **async**. Without `await`, `screen` reports "render has not been called" for a
component that rendered perfectly well, and the render result is a bare promise. A second
`render` inside one test overlaps React's `act` scope and the queries then read the wrong
tree — so the convention is one render per test. Both are recorded because neither is
discoverable from the config, and Phase 0 shipped that config without running it.

---

## ADR-0017 — Phase 1 shipped without the fonts and without the screenshot gate

**Date:** 2026-08-20 · **Status:** fonts resolved; screenshot gate ⚠️ still open · **Phase:** 1

**Context.** Two Phase 1 deliverables could not be completed in the session that built the
rest, and both need a human rather than more code.

**The fonts.** Cinzel, Barlow and JetBrains Mono are OFL and must be committed under
`assets/fonts` with their licences. Fetching a font file is a download, and downloads are
the user's decision. `FONT_ASSETS` is empty, `FONTS_BUNDLED` is false, and every role falls
back to the platform face at the correct size and weight. `assets/fonts/README.md` lists the
eight files, and `typography.test.tsx` fails on a partial drop. **The app does not look
finished until this is done** — the display face is half its character.

**The screenshot gate.** ROADMAP.md Phase 1 wants Maestro baselines for every component at
default and 200 % font scale, and — more importantly — wants their wall-clock cost
_measured here_, because that measurement decides whether the gate survives two screens
(ARCHITECTURE.md §10). Maestro needs an emulator. Neither the baselines nor the measurement
exist, so the risk table's "visual regression gate too slow to run per-PR" mitigation has
not been exercised.

**What stands in for it meanwhile.** `src/app/catalogue.tsx` renders every component in one
scroll, keyed on the seed's largest player, with test ids ready for Maestro. The component
tests all run at `fontScale` 2. Neither proves a number is unclipped — only pixels do that,
which is the point §10 makes about snapshots.

**Fonts resolved 2026-08-20.** The eight faces and their licences are committed and
`FONTS_BUNDLED` is true. Three things came out of doing it that were not obvious beforehand:

- **The other thirty-two weights were deleted.** Google Fonts hands over about forty faces
  per family; every file under `assets/fonts` is bundled into the APK, so the unused ones
  were three megabytes of nothing. `fontLicenses.test.ts` now fails if a stray reappears.
- **The `require` map moved to `fontAssets.ts`.** An asset `require` only resolves under
  Metro, so leaving it in `typography.ts` would have pinned the whole type scale to the
  jest-expo project. Split out, `typography.ts` imports nothing at all and the scale is
  tested in the fast project beside the tokens. `lineHeightFor` lost its
  `PixelRatio.getFontScale()` default in the same move — a static read that would not
  re-render on an OS font-size change, which is the one thing it exists to track.
- **The licences were wrong, and nothing said so.** All three `OFL-*.txt` files were
  byte-identical copies of Barlow's, so Cinzel and JetBrains Mono shipped attributed to
  "The Barlow Project Authors". The OFL requires the copyright notice to travel with the
  font; this was a compliance break that no build step could see.

  The fix did not involve writing a copyright notice by hand. Each font carries its own in
  its TrueType `name` table (id 0), and the OFL 1.1 body is a fixed document identical
  across every OFL font — so the correct header was read out of the binary and put in front
  of the licence text that was already there. `fontLicenses.test.ts` now does the same read
  on every run and asserts the file matches the font. Verified by reverting one licence and
  confirming it fails.

**Still open: the screenshot gate.** Unchanged. Maestro needs an emulator, and the point of
running it in Phase 1 is to measure what it costs before two more screens depend on it.

**Next action.** Stand up Maestro against the catalogue route and record the run time in
ROADMAP.md Phase 1.

---

## Still open

These block or shape later phases and are **not** decided. Full text in
[ARCHITECTURE.md §9](ARCHITECTURE.md).

| #   | Question                                                                 | Needed by             |
| --- | ------------------------------------------------------------------------ | --------------------- |
| 1   | Is there a backend, and what is its contract (incl. max stat magnitude)? | Phase 5               |
| 2   | How large is a real roster?                                              | Phase 3               |
| 3   | How is "your avatar" identified?                                         | answered, ADR-0022    |
| 4   | Where does head-to-head data come from?                                  | Phase 4               |
| 5   | AA contrast fix — approve or waive?                                      | implemented, ADR-0013 |
| 6   | iOS in or out (+6 to +8 days)?                                           | Phase 6               |
| 7   | Does `shortUnit` become user-facing?                                     | Phase 4               |
| 8   | Season semantics — is "SEASON 41" dynamic?                               | Phase 3               |
| 9   | Localisation scope                                                       | Phase 6               |
| 10  | OTA update governance                                                    | Phase 7               |

Decisions 1, 2 and 5 are the Phase 0 exit criteria.

**Moved by Phase 1.** Decision 5 is no longer urgent, because the answer is now cheap to
change: the clamp is implemented (ADR-0013), so a waiver edits one object in `tokens.ts`
rather than every component that consumed a token. It still needs an answer — the app
currently renders text at higher contrast than the prototype does, and design has not seen
that.

**Moved by Phase 2.** Decision 7 (`shortUnit` user-facing) was listed against Phase 2 and is
now against Phase 4. Phase 2 owed it a stored preference, and that exists — `core/prefs`
persists `shortUnit` and the formatter already takes it per call. What is still missing is a
_control_, and the only screen with somewhere to put one is the detail screen. Nothing is
blocked by the delay; the preference is written and read today.

Decision 8 (`SEASON 41`) is unblocked cheaply: the seed carries `meta.season`, so whichever
answer Phase 3 gives, the value is already data rather than a literal in a template.
Decision 3 ("how is your avatar identified?") is answered **for the offline app** by ADR-0022:
you pick one of your own rows on `/me`, and `core/prefs` remembers it. What is still open is
the part that needs a server — an identity a backend issues, and the auth story that comes
with it, neither of which is budgeted.

---

## ADR-0018 — The roster's header is state, its order is not tested through the list

**Date:** 2026-08-23 · **Status:** accepted · **Phase:** 3

**Context.** ARCHITECTURE.md §8 sketches `RosterUiState` as four cases, and ROADMAP.md Phase 3
asks for component tests proving that search narrows the list, a non-match shows the empty
state, each chip reorders, and the sort survives a restart. Building that turned up four
forks worth recording, because each one is a place where the obvious implementation is wrong.

**Decision 1 — `empty` carries the header.** §8's `{ kind: 'empty'; query }` has no viewer, no
count and no sort, so a screen rendering it faithfully would unmount the search field, the
sort chips and the hero card the moment a query matched nothing. That is prototype defect 5
one level up: the same reasoning that produced a blank screen, applied to the frame around it
instead of the list. `ready` and `empty` therefore share a `RosterHeaderUi`. The union still
makes the impossible unrepresentable — there are no rows on `empty` — which is the property
the discriminated union was for.

The empty _message_ lives inside the list as `ListEmptyComponent` rather than in place of it,
so a fruitless keystroke does not tear down and rebuild a recycler to show one sentence.

**Decision 2 — the repository arrives through context, and the live-query runner travels with
it.** `arenaRepository` opens a real `expo-sqlite` handle and a real MMKV store at module load,
so a screen that imported it could not be rendered in a test — and Phase 3's exit criteria are
component tests. `ArenaDataProvider` supplies `{ repository, useLiveData }`; `src/app/_layout.tsx`
builds it once at module scope, and a test builds it over `better-sqlite3`.

That `useLiveData` field is ADR-0012's other half. ADR-0012 said the cost of `{ query, map }`
was "one indirection at each call site, and Phase 3 is where that indirection is judged in
practice". The verdict: it is paid once, in `useRoster`, and it bought the entire test
strategy — the roster's sorts and searches are asserted against real SQL in about two seconds
with no emulator. Keep it.

**Decision 3 — the sort order is asserted through the hook, not through the rendered list.**
`FlashList` does not re-order in the jest environment. With no layout to measure, its recycler
keeps the window it built on the first commit, so a pure re-order of the same keys is invisible
to the renderer even though the data changed — verified directly, with a two-item list and a
button that swaps them. A test that pressed a chip and read the rendered rows would therefore
assert FlashList's test-environment behaviour rather than the sort.

So ordering is proven in `useRoster.test.tsx`, where it is a data question, and
`RosterScreen.test.tsx` keeps what is genuinely the screen's: that a chip press selects, is
announced as selected, and persists. **This makes the still-open screenshot gate (ADR-0017)
more load-bearing, not less** — the rendered order of the roster is now something only pixels
can confirm.

**Decision 4 — the season stopped being a literal.** Open decision 8 asked where "SEASON 41"
comes from. It comes from the source: `RosterSnapshot` carries `season`, `localSeedRosterSource`
reads `meta.season` from the seed it was already carrying, and the repository caches it in
preferences. It is a preference rather than a column because it describes the snapshot as a
whole, and one integer does not justify a migration and a table. Before the first sync the
header renders no season label at all, which is the same rule the viewer card follows: nothing
beats a guess. Season _history_ remains open.

**Consequences.**

- `rosterRepository` gained `observeRosterSize`, `getViewerId` and `getSeason`. The first is
  live because the count sits above a list a sync can grow underneath it; the other two are
  subscription keys — every observer resolves the viewer at call time, so a sync that discovers
  a different viewer has to re-key them.
- `core/testing` gained `createStubLiveData` and `createTestRepository`. The second exists
  because §4 forbids a feature from importing `core/prefs` **at all**, and a test file living
  inside a feature is still inside it — so the wiring a test needs goes through the module that
  is allowed to import everything. The boundary rule caught this; it was not noticed by hand.
- The viewer's own row shows no record. The prototype's `ME.record` is a hard-coded `0W · 0L`,
  and there is no head-to-head between a player and themselves to render instead.
- Two React-testing traps cost real time and are recorded so the next screen does not pay
  again. `render`, `renderHook`, `unmount` and `act` are all **async** in this version of RNTL,
  and a missing `await` on any of them corrupts the renderer for the _rest of the file_ rather
  than failing the test that caused it — the symptom is a later, unrelated test seeing an empty
  tree. Relatedly, fake timers do not drive the debounce: React's scheduler defers the state
  update produced by `fireEvent` into the same tick the timer advance runs in, so the settled
  value always lands one advance late. The search tests use real timers, which is also the more
  honest assertion — "no query yet" then means 250 ms of real time, not a statement about
  `advanceTimersByTime`.

**Amended 2026-12-18 (the redesign).** Decision 1 holds in what it protects and is out of date in where the header sits.
The header is no longer a sibling above the list: since the redesign it is the list's own `ListHeaderComponent`, so it
scrolls with the rows, and the empty message is still `ListEmptyComponent` under it. `ready` and `empty` still share one
`RosterHeaderUi`, and a search that matches nothing still keeps the search field, the sort and the viewer card; what
changed is that they leave the screen when the list is scrolled, not that they unmount. The header is passed as an
element, not a component, so typing does not remount the field (`RosterScreen.tsx`, header comment). ARCHITECTURE.md §8
says the same.

---

## ADR-0019 — Phase 4 keeps two behaviours it was asked to question, and says so

**Date:** 2026-08-23 · **Status:** accepted; two product answers outstanding · **Phase:** 4

**Context.** ROADMAP.md Phase 4 does not ask for the Vs You tab to be built and left alone.
It asks for two inherited behaviours to be _confirmed or changed_ — the delta direction and
what an exact tie counts as — and for a not-found state that a deep link can actually reach.
Each of those turned out to be a fork.

**Decision 1 — the delta still reads `(theirs − mine) / mine`, and a tie still counts in
your favour.** Both are the prototype's, both are kept, and neither is a preference of this
implementation. The delta's direction means a _positive_ number is bad news, rendered in the
negative colour, which reads backwards at a glance. The tie rule means `mine >= theirs`
scores as a lead, so a mirror match reports "you lead in 5 of 5 stats".

Changing either is a one-line edit and a product decision. Making it silently, inside the
phase that was told to raise it, would be the worst of both — so instead each is asserted
by name (`counts an exact tie as YOUR lead, as the prototype does`), which means changing
one breaks a test that explains what it is protecting. **Both still want a design answer**,
and are listed in ROADMAP.md Phase 4 as unmet rather than ticked.

**Decision 2 — the viewer is LEFT joined, and `PlayerDetail.viewer` is nullable.**
`playerDetailQuery` inner-joined the viewer, so a roster with no viewer yet returned zero
rows for _every_ id — "no such player" and "no avatar yet" arrived as the same empty result.
The not-found state Phase 4 asks for would then have told a real player they did not exist,
half the time. Left joined, the two answers are different: a missing row is genuinely a
missing player, and a missing viewer renders the Stats tab in full with a Vs You tab that
explains it has nothing to compare against. Same shape as the roster's nullable hero card,
same cause (open decision 3).

**Decision 3 — back is `canGoBack() ? back() : replace('/')`.** A deep link has no history
behind it, so `back()` would leave the app from a control labelled "ROSTER". Android
predictive back is already enabled app-wide (`app.config.ts`, since Phase 0), and the button
has to agree with the gesture about where back goes or the animation and the tap disagree
in front of the user.

**Decision 4 — Reanimated is mocked in `__mocks__/react-native-reanimated.js`, by hand.**
The bars animate on the UI thread, which is what ROADMAP.md Phase 4 asks for and is the
right call on a screen that paints five of them at once behind a tab transition. Under jest
that costs a mock, and the library's own `react-native-reanimated/mock` cannot be used: it
imports the real entry point for its enums, reaches `react-native-worklets`, and dies
installing a Nitro native module Node does not have (`loadUnpackers` of undefined).

The replacement is ~60 lines in a root `__mocks__` module, picked up automatically with no
`jest.mock` call in any test. It resolves every animation instantly, so a test asserts where
a bar _ends up_ and never how it travels. That is the honest boundary: motion is a thing
only pixels can confirm, and confirming it is the Maestro gate's job (ARCHITECTURE.md §10),
not a mock's.

**Decision 5 — the selected tab is plain component state.** It survives backgrounding,
because Android keeps the process alive and nothing unmounts; it does not survive process
death, and it should not. A persisted "last tab" is per-player state that would outlive its
usefulness the moment you opened someone else — and `core/prefs` is a store for decisions
the user made about the app, not for where they happened to be looking.

**Consequences.**

- `.maestro/player-detail.yaml` exists and is registered in the screenshot harness, keyed on
  the seed's largest player. **It has never been run** — ADR-0017's emulator is still the
  blocker, and Phase 4's screenshot criterion is the second one in a row to depend on it.
  Two phases of visual promises are now stacked behind a gate nobody has executed.
- `usePlayerDetail` reads the whole screen from the single `observePlayer` observer, so the
  two tabs cannot disagree about which sync they are showing.
- Phase 5 owes this screen nothing new: the observer already returns `{ query, map }`, and
  the feature diff for the backend swap should stay empty here as well.

---

## ADR-0020 — Offline user data: the app writes players, and a sync may not take them

**Date:** 2026-08-23 · **Status:** accepted; two product answers outstanding · **Phase:** 4.5
(between the demoable milestone and the backend work)

**Context.** Everything through Phase 4 is read-only. The roster is whatever
`assets/seed.json` said, and the only way a row changes is a refresh that replaces the whole
ladder. The request is for the app to **manage user data locally now**, with an online
database taking over later, and specifically for the roster list to be able to add players.

That is not simply "add an INSERT". `replaceRoster` deletes every row on every sync, so a
naive add is a feature the next refresh silently destroys — and the app's first _write_ puts
pressure on three things a read-only design never had to answer: who owns a row, what `rank`
means for someone who has not played, and what happens when the server later learns about a
player this device invented.

**Decision 1 — a row has an `origin`, and it is `REMOTE` or `LOCAL`.** A new column, with a
migration (`0001_round_brood.sql`) defaulting to `REMOTE` so an already-seeded database
converts without inventing user data. `REMOTE` rows belong to whoever syncs the ladder;
`LOCAL` rows were entered here and nothing upstream knows about them.

`origin` is deliberately **not** a field on `Player`. A roster source produces players and
has no business declaring where they will be stored — so it travels on `RosterEntry` and
`PlayerDetail`, the two shapes that come back _out_ of the store. The practical consequence
is that `RosterSnapshot` did not change at all, which is what Phase 5 needs.

**Decision 2 — only `LOCAL` rows can be edited or removed.** Not a permissions model, an
honesty one: a synced row is overwritten by the next refresh, so an edit the app appeared to
accept would vanish without explanation. The detail screen therefore renders no edit control
for a synced player rather than a disabled one — an affordance that explains why it will not
work is still an affordance that does not work — and the repository refuses the write even
if something reaches it another way.

**Decision 3 — a sync keeps the local rows and re-seats them below the new ladder.**
`replaceRoster` reads the local rows out, replaces the remote ladder wholesale as before,
then writes them back renumbered from `snapshot.players.length + 1`. Both halves matter: a
sync that dropped them makes "add a player" a lie, and a sync that kept their old ranks
recreates the prototype's rank-12-in-a-14-player-roster inconsistency the moment the ladder
changes size. Where a snapshot claims an id a local row already holds, **the snapshot wins** —
upstream has caught up with that player, and two rows sharing one id is the only outcome
worse than losing the edit.

**Decision 4 — a new player joins at the bottom, and removing one closes the gap.** `rank` is
a _season standing_, and someone who has not played this season has not earned one; deriving
it from combat power would quietly redefine the column the roster header describes. Appending
also keeps the 1..N invariant a one-line consequence rather than a re-sort. Delete shifts only
the ranks below the removed one — one UPDATE that cannot read a value it is halfway through
rewriting, which a `SET rank = (SELECT count(*) …)` renumber does, silently and only on some
rows.

**Decision 5 — validation lives in `core/model`, not in the form.** `validatePlayerDraft` is
called by the screen _and_ by the repository before every write. A second entry point — a deep
link, a future import, Phase 5's sync — must not be able to store a row the form would have
refused, and a rule stated in two places is a rule that will disagree with itself. It is
hand-written rather than Zod because `core/model` imports nothing, and Zod belongs at the
network boundary where the input genuinely comes from elsewhere.

**Decision 6 — crit is entered in basis points, not as a percent.** Accepting "58.4127" means
parsing a decimal and scaling it, and a parse that rounds is exactly what ARCHITECTURE.md §2.2
refuses to let `toFixed` be — that contract covers _formatting_ only. Every number on the form
is therefore an integer, and the field renders the percent back as a live hint so nobody does
the arithmetic in their head. **This is the weakest part of the change and it is a known one:**
it is honest and it is not friendly. A percent field needs the §2.2 contract extended to
parsing, which is real work and is not smuggled in here.

**Decision 7 — the form is a third feature, `features/playerForm`.** Both the roster and the
detail screen link to it, and §4 forbids one feature importing another — so a form living in
either would be unreachable from the other. The boundary rule turning a naming question into a
structural one is what it is for.

**Consequences.**

- `rosterRepository` gained `createPlayer` / `updatePlayer` / `deletePlayer`, each returning
  `Result`. A rejection is a `PlayerDraftRejected` carrying **per-field** messages, so the form
  puts each one under its own input instead of dumping a sentence at the top. It is still an
  `Error`, so a caller that only reads `.message` keeps working.
- Duplicate names are refused case-insensitively, because the roster's own search is
  case-insensitive: two players the search cannot tell apart are two the user cannot either. It
  is a query rather than a unique index — uniqueness is a rule about what this device lets the
  user create, and a remote ladder shipping two players with one name is the server's business,
  not a reason to fail a migration.
- `core/design-system` gained `ArenaButton` and `FormField`. Until now every affordance was a
  bespoke `Pressable` wrapping an `ArenaText`, which was fine at two; this change adds six, half
  of them destructive or submitting. The two existing ad-hoc buttons (the roster's retry, the
  detail screen's back chevron) were **left alone** — converting them is a separate diff with
  its own screenshots.
- Routes: `player/new` (static, so it wins over `player/[id]`) and `player/edit/[id]`. The edit
  route is not `player/[id]/edit` because that would turn an already deep-linked,
  Maestro-referenced, twice-asserted file route into a directory for no behavioural gain. The
  cost of the static `new` segment is that a player whose id were literally `new` would be
  unreachable — which is why local ids are prefixed (`local-…`) rather than free-form.
- **A locally added player is announced, not drawn.** `RosterRowUi.isLocal` reaches the row's
  accessibility label and nothing else. The design has no badge for "you added this", and
  inventing one here would put a mark on the roster that never went past design review — but
  leaving a screen-reader user unable to tell an editable row from a fixed one would be worse.
  **This wants a design answer**, and it is the first of the two outstanding.
- **The second outstanding answer is what this feature is _for_.** Open decision 1 asks whether
  the backend exists; open decision 3 asks how "your avatar" is identified. Hand entry is a
  plausible answer to both — ARCHITECTURE.md §9.1 already lists "manual entry" as one of the
  shapes the data source might take — but nobody has said so. If it is the answer, local rows
  become the thing Phase 5 _pushes_ rather than the thing it works around, and the `origin`
  column is where that starts. If it is not, this is a convenience feature and Decision 3's
  preservation rule is the whole of its lifecycle.
- Phase 5 owes the form nothing new. The observers it reads are unchanged, and the sync path it
  writes through is the one `replaceRoster` already was.
- The Maestro flow for this screen is **not** written. Two phases of screenshot criteria are
  already stacked behind ADR-0017's absent emulator; adding a third unrun flow would be filing
  paperwork rather than testing anything. The form's states are asserted in
  `PlayerFormScreen.test.tsx` at 200 % font scale, which is what jest can honestly claim —
  clipping is still only a pixel question.

**Answers, 2026-08-24.** All three questions this ADR left open came back, and two of them
changed the code.

**Crit is a whole percentage, and it can exceed 100 %.** Decision 6 above is **superseded**.
Real values are 10, 113, 178 — so the `MAX_CRIT_BP` cap at 100 % was not a safeguard, it was
rejecting valid data, and it is gone. The remaining ceiling is `MAX_CRIT_PERCENT`, which is only
the 2^53 rule (§2.1) arriving through the x10 000 conversion.

The unit moved rather than the storage. `PlayerDraft` now carries `critPercent`; the column
still stores basis points, because §2.2's formatting contract and the seed's fractional values
both depend on it. The scaling happens once, in `core/db/write.ts`, **after** validation — and
that ordering is the whole point. Had the draft carried bp and the form multiplied, `1.5` would
have become `15000`: a perfectly valid basis-points value that no validator downstream could
have questioned. Keeping the draft in percent makes crit obey exactly the same rule as every
other stat — "a non-negative whole number" — and deletes Decision 6's special case instead of
documenting it.

It also disposes of the complaint Decision 6 made about itself: there is no decimal parse, so
there is no parse that rounds, so §2.2 does not need extending. The form asks for 113 and means 113.

**Manual entry is the data source, for now.** This answers the first of the two outstanding
product questions, and partly answers open decision 1. `LOCAL` rows are therefore not a
convenience feature working around the sync — they are the content. Two consequences follow:
Phase 5 needs a **push** direction it is not currently budgeted for (recorded in ROADMAP.md),
and the preservation rule in Decision 3 is now load-bearing rather than defensive.

**One thing this exposes, and it is unresolved.** The seed's 15 players are written as `REMOTE`,
so under the answer above they cannot be edited or removed — while every player the user
actually cares about can. That was coherent when the seed stood in for a real ladder; it is odd
now that nothing else is remote. The options are to leave them as demo data, to seed them as
`LOCAL` (which means `ensureSeeded` stops going through the snapshot path, since `replaceRoster`
stamps `REMOTE` by construction), or to drop the seed and start empty. It is a product call and
is deliberately **not** made here.

**"Who am I" gets its own screen, and only edits.** Open decision 3 stays open as a _product_
question, but its _shape_ is now decided: a screen like the add-player form, with no create and
no delete — you edit the viewer, you do not invent or remove them. Not built in this change.
What matters meanwhile is what it rules out: the add-player form must not grow a "this is me"
checkbox, because that would answer open decision 3 as a side effect of a different feature.
`preferences.setViewerId` still has exactly one caller, the sync.

---

## ADR-0021 — No seed. A new install starts empty.

**Date:** 2026-08-24 · **Status:** accepted · **Phase:** 4.5

**Context.** ADR-0020 flagged this and declined to decide it. Once manual entry became the
data source, the 15 players from `assets/seed.json` were the only rows in the database the
user could not touch — seeded rows are written `REMOTE`, and `REMOTE` rows are not editable by
design, because a sync would overwrite the edit. So the app shipped a roster where the first
15 entries were permanent and everything below them was not, with nothing on screen explaining
the difference.

**Decision. Delete the seed.** `assets/seed.json` and `localSeedRosterSource` are gone. A new
install runs its migrations, paints the empty roster, and waits for the user to add someone.

The seed was scaffolding and it did its job: Phases 1–4 were built, tested and demoed against
it before any backend existed, which is exactly what ARCHITECTURE.md §7 designed it for. It
stopped being scaffolding and started being furniture the moment the app could write its own
rows.

**What deliberately did _not_ change.** The `RosterSource` port stays in `core/common` with no
implementation, and `RosterRepositoryDeps.source` stays in the signature — optional. Phase 5
adds an argument rather than reintroducing a concept. Deleting the port along with its only
implementation would have been the tidier diff and the wrong one: it is the seam the entire
data layer is shaped around, and a repository that had to _grow_ one back is a repository
whose boundary has moved.

**Consequences.**

- `ensureSeeded()` is gone, and with it the third thing the splash screen used to wait for.
  Boot is now migrations and fonts. Screens may still assume the tables exist; they may no
  longer assume the tables have rows.
- **`refresh()` with no source returns `ok(undefined)`.** A no-op, not a failure. Nothing
  upstream exists and the roster is already showing everything there is — and in
  `RosterUiState` _any_ failure replaces the entire list, so reporting one would put a
  working, hand-filled roster behind "The ladder could not be read".
- The empty state stopped being an edge case and became the first screen of the product. Its
  copy changed accordingly: "pull the roster again once the season opens" described a pull
  that cannot happen.
- Both Maestro flows were rewritten, because both asserted seed data that will never exist
  again. `boot.yaml` now proves a first run paints a working empty state rather than the
  prototype's blank screen (defect 5). `player-detail.yaml` **enters its own subject through
  the add-player form** — with `atk 2,418,904,113`, the Int32 overflow the formatting contract
  exists for — because there is nobody to deep-link to on a fresh install. That makes it a
  longer flow covering more: add, save, detail, and the edit affordance in one pass. Neither
  has been run; ADR-0017's emulator is still the blocker.
- **The 1 000-row scroll budget (open decision 2) lost its fixture.** The seed supplied 15
  rows, which never exercised it either — but hand entry cannot supply 1 000, so that
  criterion now needs a deliberate load fixture rather than a bigger seed file.
- The `REMOTE` / `LOCAL` distinction currently has no `REMOTE` rows to describe. It is not
  dead code: it is what stops Phase 5's first sync silently eating the roster the user built
  in the meantime, which is precisely the failure ADR-0020 Decision 3 exists to prevent.

---

## ADR-0022 — You are a player you pick, and your stats are yours to update

**Date:** 2026-08-24 · **Status:** accepted · **Phase:** 4.6 (after 4.5, still before the backend)

**Context.** The request was small: _let me update my own stats — CP, ATK, DEF._ There was
nowhere to do it, and the reason turned out to be older than the request. `preferences.setViewerId`
had exactly one caller, the sync (ADR-0020), and there is no sync and no seed (ADR-0021). So on a
real install **nobody was the viewer**: the roster rendered with no hero card, the detail screen's
Vs You tab had nothing to compare against, and every one of those was a designed graceful
degradation quietly covering for a hole where identity should be.

ADR-0020 had already decided the _shape_ of the answer — "who am I" gets its own screen, edit-only,
no create and no delete — and had explicitly forbidden the add-player form from growing a "this is
me" checkbox. What it could not decide was where the viewer would come from, because at the time
only a server could name one.

**Decision 1 — the viewer is chosen from the rows that already exist.** `/me` lists the roster and
asks which player is you. It offers no name field: choosing is a _selection_, so answering "who am
I" cannot invent a player as a side effect — which is ADR-0020's "you do not invent or remove them"
enforced rather than restated. An empty roster is sent to the add-player form; the one creation path
in the app stays the one creation path.

**Decision 2 — `setViewerId` refuses an id that is not a row.** A stored viewer id pointing at
nothing renders a roster with no hero card and no explanation, which is the silent-empty failure
ADR-0021 spent a whole change removing. The repository checks and returns a `Result`; it does not
store a promise it cannot keep.

**Decision 3 — the viewer id becomes a subscription, not a render-time read.** Every observer
resolves the viewer at call time, so the id is part of each subscription's identity. Reading it with
`repository.getViewerId()` during render was correct while a sync was the only thing that could
change it — a sync rewrites the whole ladder, so something always re-rendered. Now the user changes
it from a screen pushed **over** the roster, and the roster below has nothing to re-render for.
`useViewerId` is a `useSyncExternalStore` over a listener set in `core/data`, and `useRoster`,
`usePlayerDetail` and `usePlayerForm` all read it that way.

It is `useSyncExternalStore` rather than a context value because the source of truth is MMKV: a
context would be a second copy of the id, and the two would disagree the first time a sync moved
one of them. The listener set lives in `core/data` rather than in `core/prefs` because it is
`core/data` that knows this id is a subscription key — `core/prefs` is a key-value store and stays
one.

**Decision 4 — the screen is a third _mode_ of the player form, not a fourth feature.** It is the
same eight fields, the same `validatePlayerDraft`, the same `updateLocalPlayer`. `PlayerFormMode`
gains `{ kind: 'viewer'; id }`, which is what makes "no delete" a fact about the type rather than a
condition in the screen — there is no delete control to hide, because `viewer` is not `edit`. A
fourth feature would have had to duplicate the field list and the string-to-draft parse, and
ARCHITECTURE.md §4 forbids it importing them from here, so the two copies would have drifted.

**Consequences.**

- **The roster carries one control with two labels**: "Who are you?" until an avatar is chosen,
  "Update my stats" afterwards. One control, because it is one errand — "the roster's idea of me is
  wrong" and "my numbers moved" are answered on the same screen. It sits beside the hero card rather
  than making the card pressable: the card is already read as three grouped facts, and turning it
  into a button would collapse those into one long label.
- **`/me` holds the choice as component state, not as a second route.** "Not you?" reopens the list
  in place. Routing it would put a page in the back stack whose only content is a list the user just
  left, and cancelling it returns to your stats rather than out to a roster you did not ask for.
- **Vs You starts working on a fresh install.** Nothing in `features/player` changed; it had been
  correct and unreachable since Phase 4, waiting for a viewer to exist.
- **Open decision 3 is answered for the offline app and still open for a backend.** "Which row is
  you on this device" is a preference. "Who are you to a server" is auth, and auth is still not
  budgeted. When a backend issues identities it supersedes the preference through one function.
- **Nothing about the `LOCAL`/`REMOTE` rule moved.** The viewer is edited through `updatePlayer`,
  which refuses a `REMOTE` row exactly as it did before — being your avatar does not make a synced
  row yours to rewrite, because the next refresh would still take the change.
- **No Maestro flow was written**, for the reason ADR-0020 gives and ADR-0017 caused: three phases
  of screenshot criteria are already stacked behind an absent emulator, and a fourth unrun flow is
  paperwork. The states are asserted in `ViewerScreen.test.tsx` at 200 % font scale, which is what
  jest can honestly claim.

---

## ADR-0023 — A player gains HP, a level and a game code

**Date:** 2026-08-25 · **Status:** accepted · **Phase:** 4.7 (with ADR-0024, still before the backend)

**Context.** ADR-0024 makes the game's own profile screen an input to the player form. That screen
shows nine things: a level, a name, an account code, CP, and six stats — HP, ATK, DEF, CRI, HIT,
SPD. The app's `Player` held six of the nine. HP, the level and the code had nowhere to go, and
`score` — which the app does hold — is on no screen the game paints.

The cheap answer was to scan only the fields that already existed and drop the other three on the
floor. It was rejected: an import that silently discards a third of what it reads is worse than no
import, because the loss is invisible. The user is looking at a picture with HP on it and a form
without, and nothing tells them which one is the app's opinion.

**Decision 1 — HP is a stat, and joins `STAT_KEYS` at the front.** It is a raw count like ATK and
SPD, so it needs no new formatting rule and no new column type: the detail screen's stat rows and
the Vs You comparison bars both pick it up from `STAT_KEYS` with no change. It goes first because
that is where the game's panel puts it, and a stat book that ordered its rows differently from the
screen it was copied off would make every check a hunt.

The visible consequence is that the Vs You verdict now reads "you lead in _n_ of **6** stats". That
is asserted rather than left to drift — ADR-0019's rule about inherited behaviour applies to derived
behaviour too.

**Decision 2 — the level and the game code are on `Player`, and neither is a stat.** They are
identity, not power: nothing sorts by them, nothing compares them, and neither appears in a
`CompareBar`. They render as one subtitle under the name on the detail screen — `LV. 488 · #a984` —
because that is how they are read, together and at a glance.

**Decision 3 — the game code is not an identity.** `PlayerId` stays server-issued and opaque
(`core/model`). Adopting the code as a key would make a mis-scan indistinguishable from a merge: two
players whose codes were misread as one would silently become one row, and the app would have no way
to notice. The code is stored, displayed, and otherwise inert.

It is stored **without** the sigil, lower-cased, by `normaliseGameCode`. That character is
punctuation the game paints, so a code typed by hand and one read off a screen are one value;
`gameCodeLabel` puts it back for display. An empty code is legal — a player entered from memory may
genuinely not have one — but a code that is present and malformed is refused, because that is the
shape a mis-scan produces.

**Decision 4 — `score` stays, and stays hand-typed.** It is not on the profile screen, so the
scanner never supplies it and never will: `ScannedField` excludes it at the type level. The form
field says so in its hint rather than leaving the user to wonder why one box stayed empty.

**Consequences.**

- **Migration `0002_player_profile.sql` adds three columns**, all with defaults: `level` 0,
  `game_code` empty, `hp` 0. Defaults rather than a backfill, for the reason `origin` gives in
  ADR-0020 — the migration must not invent user data for rows written before the field existed.
- **Level 0 renders as nothing.** `identityLabel` omits a zero level rather than printing `LV. 0`,
  because on an upgraded database zero means "nobody recorded one", not "a new account".
- **The form is eleven fields deep.** It is still a `ScrollView` and not a recycler, for the reason
  `PlayerFormScreen`'s header already gives: a recycled `TextInput` drops the keyboard mid-word.
- **Every `Player` fixture in the test suite changed.** That is the cost of widening a domain type
  and it was paid in one pass; nothing was defaulted in a helper to avoid it, because a fixture that
  quietly fills in HP is a fixture that cannot test HP.

---

## ADR-0024 — Stats can be read off a screenshot, and the scan never saves

**Date:** 2026-08-25 · **Status:** accepted · **Phase:** 4.7 (with ADR-0023)

**Context.** Typing a player in by hand means copying eleven fields off a game screen, several of
them ten digits long, with no way to catch a transcription error except reading it twice. The
request was to fill the form from a screenshot instead.

**Decision 1 — on-device OCR, and no network at all.**
`@infinitered/react-native-mlkit-text-recognition` runs ML Kit locally. A cloud OCR service was not
considered for long: a screenshot of a profile carries a player's name and account code, there is no
backend in this app to send it to (open decision 1), and adding one for this would mean writing a
privacy policy for a stat book. The package is an Expo module rather than a legacy native module,
which is what makes it safe on RN 0.86's New Architecture — the older and more popular
`@react-native-ml-kit/text-recognition` is bridge-era and was rejected for that reason.

**Decision 2 — the parser is pure, and lives in `core/ocr`.** `parseStatSheet` takes recognised
lines with their rectangles and returns a partial `PlayerDraft`. It imports nothing but `core/model`
and `core/common`, so the whole of the difficult behaviour is provable in the Node test project
against recorded text — no emulator, no photo library, no ML Kit. A new `core/*` element rather than
a folder under `features/playerForm`, because a feature imports React and a parser that lived behind
one would be unreachable from the fast test project.

`core/ocr` may **not** reach `core/data`. A module that could write would make "scanned" and "saved"
the same act, which Decision 5 exists to prevent. The rule is a boundary policy with a probe in
`scripts/check-boundaries.mjs`, per ADR-0016.

**Decision 3 — two ports, not one.** `ImageSource` and `TextRecogniser` are separate because they
fail for different reasons and the user has to be told which: "you did not grant access to your
photos" and "there was no readable text in that picture" have different fixes, and one port would
have flattened them into a shrug. Cancelling the picker is a **value**, not an error — it is the
most common thing that happens after opening a picker by accident, and reporting it as a failure
would put a red message on screen for a decision the user already made.

**Decision 4 — nothing is repaired.** A token becomes a stat only when, after group separators and a
trailing percent sign are removed, every remaining character is a digit. There is no letter-to-digit
rescue. A repair turns an unreadable value into a plausible wrong one, and the user cannot tell the
difference by looking at the form — whereas a field the scan left alone is visibly empty. Stripping
dots and commas from a digit run is safe only because every stat is a whole number: there is no
fractional stat for a decimal point to belong to, so a dotted eleven-digit run can only be one
integer.

**Decision 5 — a scan is a suggestion.** It writes into the form's inputs and stops. The user reads
them and presses Save, and the same `validatePlayerDraft` that guards a hand-typed player guards a
scanned one. Nothing about the write path changed.

**Decision 6 — the stat panel is the anchor.** The screenshot this was built from has **two** combat
powers on it: the profile dialog's, and the viewer's own on the roster behind it, half-covered.
Reading order picks the wrong one depending on how the recogniser walks the image. So the six stat
labels are located first, their bounding box becomes an anchor, and the CP and level nearest to it
win. The game code is read only from the header row for the same reason — elsewhere on that screen
the sigil prefixes a build number, and a scan that adopted it as a player's code would be wrong in a
field nobody thinks to check.

Both distractors are in the test fixture on purpose. Cropped to the dialog, it would pass without
either rule existing.

**Consequences.**

- **A partial scan is a success, and says what it missed** — naming the gaps rather than celebrating
  the hits, because a scan that quietly dropped SPD looks identical to a complete one. Zero fields
  is the one case reported as a failure: an empty success would leave the form untouched and the
  user unable to tell whether anything ran.
- **A scan merges; it does not replace.** A screenshot that gave up everything but the name leaves
  the name the user already typed alone. `score` is never in the result at all.
- **`allowsEditing` is off in the picker.** A crop dialog would let the user remove the header that
  the anchor in Decision 6 depends on.
- **Two root `__mocks__` entries were added**, for `expo-image-picker` and the ML Kit module, so a
  feature test can import `@/core/ocr` without a native module. Neither recognises anything: what a
  screenshot parses into is proven in `statSheet.test.ts`, not by a mock pretending an engine ran.
- **A native rebuild is required.** Both packages are native, so `expo run:android` must run before
  the scan control does anything on device. Nothing in the JS-only suite catches a failure there,
  which is one more thing the absent emulator gate (ADR-0017) would have caught.

---

## ADR-0025 — Thousands are separated by a dot, decimals by a comma

**Date:** 2026-08-25 · **Status:** accepted · **Phase:** 4.7

**Context.** Every number in the app was rendered `2,418,904,113`. The game it reads from renders the
same kind of number `11.724.329.467`. Checking one against the other meant re-reading a twelve-digit
value in two different notations, which is exactly the work the "show every stat twice" contract
exists to remove — and ADR-0024 made the mismatch worse by putting the game's own screenshot
directly into the form.

**Decision 1 — the separators are stated, not derived from a locale name.** `createStatFormatter`
takes them as an argument, defaulting to `DOT_SEPARATORS`. Switching the pinned locale from `en-US`
to `it-IT` would have been the one-word version and it is not the same thing: what a locale gives
back depends on the ICU data compiled into a particular Hermes build, and a build missing the
requested locale does **not** throw — it silently formats under a default one. That failure used to
be invisible; now it would put commas on a screen the rest of the app spells with dots.

The locale argument stays, because it still decides _where_ the groups fall — that is the one thing
`Intl` knows and a hand-rolled grouper does not, for the locales that do not group in threes. But
`Intl` is used only when its own grouping character matches the one this app chose. Otherwise the
hand-rolled grouper takes over, and the output is the same on CI, on a device with full ICU data,
and on one without.

**Decision 2 — the decimal separator moves to a comma with it.** This was not asked for and is not
optional: `short(n, 'MILLIONS')` groups its thousands and `short(n, 'BILLIONS')` prints two
decimals, so `2.419 M` and `2.42 B` can appear on the same screen. One glyph meaning both would make
those two unreadable against each other. The pair is coherent or it is broken; there is no third
option.

So crit reads `71,2043 %`, a delta reads `+104,2%`, and combat power reads `3,08 M` — while
`2.418.904.113` and `2.419 M` keep the dot for what it now exclusively means.

**Decision 3 — the form reads a separator as grouping only when three digits follow it.**
`parseStat` used to strip every comma and space. Extending that to dots was the obvious move and it
is wrong in a way nobody would catch: `1.5` would arrive as `15`, a perfectly valid stat that
`validatePlayerDraft` has no reason to reject, and the box would look right. Requiring the run of
three keeps a mistyped decimal a _visible_ rejection — `1.5` parses as 1.5 and the field says "enter
a whole number" — while `2.418.904.113`, which is what the roster displays and therefore what gets
pasted back into it, is read as the integer it is.

Both punctuation marks are accepted on input, not just the app's own. A number copied out of
somewhere else is still a number the user means, and being strict about its punctuation would refuse
data for a reason that is about the app rather than about the value.

**Consequences.**

- **Open decision 9 is narrower than it was.** The old `parseStat` comment said stripping commas was
  safe "only while the app is English-only", because in a comma-decimal locale it would turn 1,5
  into 15. The three-digit rule removes that hazard for both characters, so the app's display
  language and its number punctuation are now independent choices.
- **The scanner was already indifferent.** `core/ocr` strips dots, commas, apostrophes and thin
  spaces from a digit run and always did, for the reason ADR-0024 gives: there is no fractional stat
  for a decimal point to belong to, so a dotted run can only be one integer.
- **One test asserts the opposite convention on purpose.** `createStatFormatter('it-IT', { group:
',', decimal: '.' })` is exercised, because separators being a parameter rather than a consequence
  of the locale name is the whole of Decision 1 and would otherwise go untested.
- **No migration, and nothing stored changed.** Punctuation is a rendering decision; the columns hold
  integers and basis points exactly as they did.

---

## ADR-0026 — The scan says what it loaded, and the screenshot does not survive it

**Date:** 2026-08-25 · **Status:** accepted · **Phase:** 4.7

**Context.** ADR-0024 shipped a scan whose only feedback named what it had _missed_ — the found
values being visible in the boxes above it. In use that reads as a complaint rather than a
confirmation: nine fields change at once and the one sentence on screen talks about the tenth. And
a screenshot taken solely to be imported has no reason to stay in the photo library afterwards.

Deleting somebody's photo is not a small feature. It was asked for explicitly and confirmed
explicitly; the decisions below are about doing it honestly rather than about whether to do it.

**Decision 1 — the note leads with the confirmation.** "Stats loaded — every field was read." or
"Stats loaded — 9 of 10 fields. Still to type: Score." The gaps are still named, for the reason
ADR-0024 gives: a scan that quietly dropped SPD looks identical to a complete one. What changed is
that the sentence now answers the question actually being asked at the moment the picker closes.

An `Alert` was rejected. It would cover the form at exactly the moment the user wants to check the
values that just appeared, and it takes the list of missing fields away with it when dismissed.

**Decision 2 — the copy and the original are two different things, and the port says so.** The
picker does not hand over the photo in the library; it hands over a **copy** it made in the app's
cache. `PickedImage` carries both — `uri` for the copy, `assetId` for the original — and
`ImageSource` grew `discardCopy` and `discardOriginal` rather than one `delete`. Collapsing them
would have made "tidy up after yourself" and "destroy the user's picture" the same call, which is
the kind of thing that gets done by accident once and cannot be undone.

`assetId` is null when the user browsed the filesystem directly or granted access to selected photos
only. That is a normal outcome, not a failure: the screenshot is still perfectly readable, it just
cannot be tidied away, and the note says so.

**Decision 3 — the original goes only after a read that produced stats.** The working copy is
dropped on every path, because it is the app's litter. The original survives a cancelled picker, a
recogniser failure, and a picture that held no stat sheet. That last one matters most: a screenshot
the scan could not read is a screenshot the user still needs — to try again, or to type from — and
deleting it would turn a recoverable disappointment into a lost picture. It is the evidence.

**Decision 4 — write permission is requested at the moment of deleting, not at the moment of
picking.** A user whose screenshot could not be read is never asked to hand over the right to delete
it. A permission asked for next to the act it is for is one the user can actually reason about.

**Decision 5 — every outcome is printed, including the two where the picture survived.**
`ScreenshotOutcome` has three values and no `'unknown'`. The control promises deletion, so silence
after a refusal would be the app appearing to have done something it did not — and "go and check
your gallery" is not a job to hand to the person who trusted the promise. `KEPT` covers a denied
permission, a declined system dialog and an error alike, because the user's next move is the same
for all three.

**Consequences.**

- **The hint warns before the fact, not after.** The control's caption reads "Reads a profile
  screenshot from your photos and then deletes it" — a destructive consequence belongs in front of
  the button that causes it.
- **Android asks its own confirmation** from API 30 on, so the irreversible step has a system-level
  gate this app does not control and cannot suppress. A refusal there is a `KEPT`, not an error.
- **`expo-media-library` is mocked to throw.** The jest double's `Asset.delete` raises rather than
  resolving: a test that reaches the real adapter by accident fails loudly instead of quietly
  appearing to have removed a picture. Deletion behaviour is asserted against a fake `ImageSource`
  that records what it was told to delete — "the original survives a failed read" is a claim about a
  call that did _not_ happen, and a recording fake is the only way to state one.
- **Still unproven on device.** Both new packages are native, so as with ADR-0024 nothing in CI
  exercises the permission prompt or the system delete dialog.

**Fixed on device, 2026-09-26 — see "The third cause" below.** The account of the first two causes
is kept as it was written, because the third one is what they were both missing.

**Known defect — deletion does not work on device (open, 2026-08-26).** Decision 3 is implemented and
passes against the fake, and it does not happen on a real phone: the screenshot always survives. Two
causes were found and fixed, the outcome did not change, so a third is still out there. Parked, not
solved.

- **Android's modern Photo Picker returns no asset id.** `launchImageLibraryAsync` defaults to
  `ACTION_PICK_IMAGES`, whose `content://media/picker/…` URIs `expo-image-picker` cannot resolve to a
  MediaStore id (`ImagePickerUtils.kt` handles only the document-provider form). `assetId` was
  therefore always null and `discardOriginal` was never even called — every scan reported `COPY_ONLY`.
  Fixed with `legacy: true`.
- **The two libraries mean different things by "asset id", and both are `string`.**
  `expo-image-picker` yields the bare MediaStore row id on Android and the bare `PHAsset`
  localIdentifier on iOS; `new Asset(id)` wants `content://media/external/images/media/<id>` and
  `ph://<localIdentifier>` respectively — and its iOS constructor does an unconditional
  `dropFirst("ph://".count)`, so an unprefixed id is silently mangled rather than rejected. Fixed with
  `toMediaLibraryId` in the adapter.

The three-outcome note from Decision 5 is the diagnostic to read next: `COPY_ONLY` means the id is
still null, so `legacy` is not in effect — suspect a stale JS bundle in an installed release APK.
`KEPT` means the delete was attempted and refused or threw. Both fixes are JS-only, so the device has
to be running a freshly built bundle before anything that note says is worth acting on.

**The third cause — `legacy: true` is a request the system does not honour (fixed, 2026-09-26).**
Reproduced on the project's emulator (API 36) with a live Metro bundle: the note said `COPY_ONLY`.
`legacy` makes `expo-image-picker` send `ACTION_GET_CONTENT`, and on current Android that intent is
answered by the system Photo Picker too (`PhotopickerGetContentActivity` outranks DocumentsUI), so the
URI was a picker URI again and `assetId` was null — exactly the first cause, through a different door.
There is no picker option that gets around it.

What the Photo Picker result does carry is a file name and a pixel size. `PickedImage.assetId`
became `original: OriginalPicture | null` — the library id when there is one, a `FINGERPRINT`
otherwise — and `discardOriginal` finds the fingerprinted row in MediaStore before deleting it:

- **The name is not the real one.** The Photo Picker reports `33.jpg`: its item id, which for a photo
  on the device is the MediaStore row id. `findOriginal` (`src/core/ocr/originalLookup.ts`) accepts
  either the real name or that digits-only form, and **also requires the same pixel size and exactly
  one matching row**. An id alone is never trusted: if the picker's ids ever stopped being the
  library's, the size check is what keeps an unrelated photo from being deleted.
- **Finding the row needs read access**, which the id path never did. It is asked for inside
  `discardOriginal`, so Decision 4 holds: only after a scan that produced stats. "Select photos" is
  enough if the user selects the screenshot; a refusal is a `KEPT`.
- **`Query.within` rejects plain numbers on Android** (its list-of-either argument does not convert),
  so the size filter is a `gte`/`lte` range and `findOriginal` checks the exact pair.

Verified end to end on the emulator: scan, read-permission prompt, the system's "delete this photo?"
dialog showing the right screenshot, the note "The screenshot has been deleted.", and the row gone
from MediaStore.

---

## ADR-0027 — A match is recorded by swiping the row it is against

**Date:** 2026-08-26 · **Status:** accepted · **Phase:** 4.8

**Context.** `head_to_head` has existed since Phase 2 and nothing has ever written to it except a
sync — and there is no sync (ADR-0021). So every record on screen was zero, the `MY WINS` sort
ordered a column nobody could change, and the Vs You tab compared a scoreboard that could not move.
The ask was for the roster to record a result in place: drag a row **left** for a win, **right** for
a loss.

**Decision 1 — the direction is the user's, not the convention's.** Left is a win, right is a loss,
because that is what was asked for. It is worth naming because it is the opposite of the reflex —
a green "positive" action is usually the right-swipe — and a later reviewer reading only the code
would be tempted to "fix" it.

**Decision 2 — the swipe is never the only way to reach it.** Both acts are also
`accessibilityActions` on the row (`recordWin`, `recordLoss`), because a horizontal drag does not
exist for TalkBack and does not exist for switch access. This is not an accessibility footnote
bolted on afterwards: it is the reason the feature is testable at all. A pan needs a touch pipeline
no Node renderer has, so a jest test that "swiped" would be asserting on the gesture mock; the
tests drive the actions instead, and what they prove is the wiring the finger also lands on. The
gesture itself is motion, and motion is the Maestro gate's job (ARCHITECTURE.md §10) — the same
split ADR-0012 and the reanimated mock already draw.

**Decision 3 — the increment goes through the repository, and the repository resolves "you".**
`recordMatch(opponentId, outcome)` takes one side, not two. A call that could name both sides could
write a record between two other players — a fact this app has no way to know and no screen to show
— and the roster's swipe would then be one argument away from doing it by accident. A missing
avatar, an unknown opponent and the viewer against themselves are three refusals with three
messages, because the three name three different players: the sentence that helps is the one that
names the player who is missing.

That last sentence originally read "three refusals with two messages", and the code matched it.
ADR-0028 records why that was wrong and what replaced it.

**Decision 4 — read-modify-write, inside a transaction, instead of `wins = wins + 1`.** The
increment is not written as a SQL expression, because an upsert's `SET` clause would make the two
drivers behind `ArenaDatabase` agree on how Drizzle qualifies a column — and the whole point of that
seam is that the same statement runs on device and in Node (ARCHITECTURE.md §10). Inside a
transaction the read and the write cannot be interleaved, so the plainer form is not the weaker one.

**Decision 5 — a refused write is a line above the ladder, not the `error` state.** The roster is
not broken because one increment was declined, and taking the list down to say so would be defect 5
with a new cause. It clears on the next search, which is also when it would start describing a row
the list no longer shows.

**Consequences.**

- **`useLiveQuery` had to be re-keyed.** It subscribes to the table its select is _from_, so a write
  to `head_to_head` does not re-run a query that selects from `players` — the limitation
  `core/data/expoLiveData.ts` has stated since Phase 2, and this is the first feature to hit it. A
  counter bumped on every successful record is a dependency of the roster observer, which re-runs
  the query the same way a changed sort does. **The player detail screen has the same staleness and
  is not fixed here**: nothing on it writes a record yet, so there is nothing to go stale.
- **Recording re-sorts the ladder under `MY WINS`.** A row can move as a direct result of the swipe
  that landed on it. That is the sort doing its job, and it is asserted rather than avoided.
- **`GestureHandlerRootView` now wraps the whole app**, not just the roster. A second gesture
  anywhere else would otherwise silently do nothing on Android, which is that provider's famous
  failure and the hardest kind to attribute.
- **The reanimated mock grew two functions it does not implement.** `GestureDetector` reaches into
  `react-native-reanimated` directly for `useEvent` and `setGestureState` and refuses to mount
  without them, so a row that merely _has_ a pan gesture could not render in jest. They are stubs,
  and the honest reading of them is the one the mock's own header gives: no gesture is dispatched in
  a Node renderer.
- **There is no undo.** The only protection against a mis-swipe is `COMMIT_DISTANCE`: a drag that
  ends short of it springs back having written nothing. Removing a match recorded by mistake is not
  possible from any screen today — it is the obvious next piece of work, and it is not in this one.

---

## ADR-0028 — A refused match says which player is missing

**Date:** 2026-09-01 · **Status:** accepted · **Phase:** 4.8

**Context.** ADR-0027 gave `recordMatchResult` three reasons to refuse — no viewer, no opponent, the
viewer against themselves — and one way to say so: `null`. The repository guessed from there. It
checked the unset preference and the self case ahead of the write and mapped everything else to
"That player is not on the roster."

The guess is wrong in the one case the doc comment itself called reachable. Deleting a player does
not clear the viewer preference, so an avatar removed from another screen leaves it pointing at a
row that is gone. `recordMatch` then finds a viewer id that is not `NO_VIEWER`, falls through to the
write, gets `null` back and blames the opponent — who was on the roster the whole time. The user is
told to fix a thing that is not broken, and the thing that is broken is not mentioned.

**Decision 1 — the write layer reports which rule refused.** `recordMatchResult` returns
`{ recorded: true, row }` or `{ recorded: false, refusal }`, where `refusal` is `NO_VIEWER`,
`NO_OPPONENT` or `SELF`. Three outcomes that need three different sentences cannot share one `null`;
the alternative — the repository re-reading the viewer row before the write — is a check the delete
can still land after, so the answer is decided inside the transaction that already knows it.

**Decision 2 — the sentences stay in `core/data`.** `core/db` names the rule, not the wording. A
refusal is something a user reads, and the layer that speaks SQL has no business holding a string
that appears on screen (ARCHITECTURE.md §2.3). The mapping is one `Record<RecordMatchRefusal, string>`
in the repository, so a fourth refusal cannot be added without a sentence for it.

**Decision 3 — a deleted avatar and an unchosen one get the same sentence.** "Choose which player is
your avatar before recording a match" is true of both, and the difference between them is not
something the user can act on differently. What they must not get is the opponent's sentence.

**Consequences.**

- The repository no longer checks the self case ahead of the write; the transaction owns it, and the
  rule is stated once. The unset-preference check stays, because it saves opening a transaction to
  learn something the preference already knew.
- `recordMatchResult` now throws when the pairing it just wrote cannot be read back, rather than
  folding that into a refusal. It is a programmer error and not a sentence for anyone
  (`core/common/result.ts`), and the same shape `insertLocalPlayer` already uses.
- Three tests assert the three sentences by their text rather than by `ok: false`. Asserting the
  flag is what let the wrong message pass review in the first place.
- **Nothing clears the viewer preference on delete, and this does not change that.** The dangling id
  is still reachable; it is now merely described correctly. Clearing it — or refusing to delete the
  avatar at all — is a separate decision about what deleting yourself should mean, and it is not
  made here.

---

## ADR-0029 — The record is editable where it is read

**Date:** 2026-09-01 · **Status:** accepted · **Phase:** 4.9

**Context.** ADR-0027 shipped the swipe and said plainly what it lacked: "There is no undo. A
mis-swipe is a permanent increment." The roster is the wrong place to fix that — a row has two
directions and both are spoken for — but the detail screen already shows the record it would edit,
beside the comparison that gives it meaning.

**Decision 1 — a stepper, not a form.** Two rows, `WINS` and `LOSSES`, each with a minus, the count,
and a plus. Typing an absolute value was the alternative and it is strictly more powerful; it is also
a keyboard, a validator and a Save button in front of an act that is otherwise one tap. The stepper
matches what the swipe already does, and `-1` is the undo.

**Decision 2 — one write, signed.** `recordMatchResult` grew a `MatchDelta` of `1` or `-1` rather
than gaining a sibling. "Add a win" and "take a win back" differ only in sign, and two functions
would have given the same four refusals two homes to drift between. The repository still exposes two
_names_ — `recordMatch` and `removeMatch` — because no call site outside this screen has both.

**Decision 3 — the floor is a refusal, not a clamp.** A record counts matches that happened, so
neither column means anything below zero. Clamping would report a write that did not occur and leave
the screen showing the number it already showed, with nothing to explain it. `BELOW_ZERO` is the
fourth refusal, and it carries its own sentence like the other three (ADR-0028).

**Decision 4 — the minus is disabled at zero, not removed.** This is the opposite of the call
ADR-0020 made for the Edit button, and deliberately: an absent Edit control is a screen that has no
edit, while a stepper missing one of its two buttons reads as a layout fault. It is announced with
`accessibilityState.disabled` so the reason reaches a screen reader, and `core/db` refuses the press
anyway — the disabled state is an affordance, not the guard.

**Consequences.**

- **`observePlayer` had to be re-keyed**, exactly as `observeRoster` was. ADR-0027 noted this screen
  carried the same `useLiveQuery` staleness and left it alone because nothing here wrote a record.
  That is no longer true, so the counter that fixed the roster now has a twin here. **The staleness
  is a property of the observer, not of either screen** — a third writer will need the same thing,
  and the third time is when it should become something other than a convention.
- **The Vs You tab now has a control on your own page's version of itself**, or rather does not:
  `canAdjust` is false when the viewer and the player are the same row. The tab still renders and
  still compares you against yourself, which is pre-existing and untouched here.
- **A refused step clears on the next thing the user does**, the rule `useRoster` now states once
  over every non-record event. Both screens gained that in the same change, which is what turned it
  from a habit into a stated rule.
- **There is still no history.** The stepper edits a running total; it cannot say which match was
  removed, because nothing has ever stored one. A per-match log is a schema this app does not have
  and does not obviously need — but "undo the last thing" is not what this does, and calling it undo
  in the UI would promise that.

## ADR-0030 — MainActivity survives a configuration change, because the picker does not

**Date:** 2026-09-01 · **Status:** accepted · **Phase:** 4.9

**Context.** `Fill from screenshot` failed with a Java stack trace where a photo picker should have
been:

> Call to function 'ExponentImagePicker.launchImageLibraryAsync' has been rejected. → Caused by:
> java.lang.IllegalStateException: Attempting to launch an unregistered ActivityResultLauncher …

Nothing in this repository is wrong. `expo-image-picker` registers its launchers exactly once, in
its `RegisterActivityContracts` block, against whichever Activity existed when the module was
created; expo-modules-core's `AppContextActivityResultRegistry` unregisters them on that Activity's
`ON_DESTROY`. A configuration change destroys the Activity and React Native keeps the JS host, so
the module is never recreated and nothing re-registers. The launcher is gone for the life of the
process: every later tap throws the same exception, and only a force-stop clears it. Backgrounding
does **not** cause this — there React Native tears the instance down and the module comes back with
it. It is specifically a configuration change, which is a far narrower door and one this app holds
open.

`android:configChanges` on `MainActivity` came from the Expo template with the layout-shaped changes
declared — orientation, `uiMode`, screen size — and four left out: `fontScale`, `density`, `locale`,
`layoutDirection`. Every one of them recreates the Activity. `fontScale` is the one that matters
here: ARCHITECTURE.md §10 makes running at 200 % a gate this app has to pass, and
`scripts/e2e-screenshots.mjs` sets the scale with `adb` **while the app is running** — so the
project's own visual gate leaves the picker dead in whatever build is installed at the time. That is
how this was found.

**Decision — declare the four, in a config plugin beside the config they change.** `app.config.ts`
now ends in a `withAndroidManifest` plugin that appends the missing values to whatever the template
declared, rather than restating the whole list. The template's set is not ours to own, and a
hard-coded string would silently drop anything a future SDK adds to it.

The plugin is written inline in `app.config.ts` rather than in `plugins/`: it is nine lines, it
exists solely because of what the file next to it declares, and a `./plugins/withX.ts` would put the
reason for the change one file away from the change.

**Decision 2 — the stack remounts on a font scale change, because recreation is what used to
re-measure it.** Declaring `fontScale` fixed the picker and broke the thing this app is most careful
about, and the 200 % check caught it within a minute of installing the build: React Native applies
the new scale to the text and nothing re-lays-out the boxes around it, so `Arena` renders as `Are`
and `UPDATE MY STATS` as `UPDATE`. Cold-starting at 200 % was, and remains, correct — this is purely
a stale layout.

`src/app/_layout.tsx` therefore keys `<ArenaStack>` on `useWindowDimensions().fontScale`. A remount
is exactly what the Activity's recreation used to do, minus the part that killed the launcher, and
it carries the same visible cost it always did: the stack returns to the roster. That was already
the behaviour before this ADR — an Activity recreation dropped the user on the roster too — so this
is a cost kept, not a cost introduced.

**When the remount happens is not our choice, and it is worth being exact about.** React Native
publishes a font scale change from `DeviceInfoModule.onHostResume` — on resume, not at the moment
the configuration changes. A user changes text size in the Settings app, which means leaving Arena
and coming back, so the resume is part of the act and the screen is correct when they see it again.
A scale changed while the app is in the foreground — reachable with `adb`, and by nothing a user can
do — leaves the old layout on screen until the next resume. That is upstream behaviour, it was
measured rather than assumed, and it is why the check that matters is `background → change → resume`
and not `change → look`.

A more surgical alternative would be to re-measure without unmounting. RN's own
`enableFontScaleChangesUpdatingLayout` does try (`ReactHostImpl.onConfigurationChanged` calls
`requestLayout()` on every attached surface, and it is on by default here), and on this build it is
not sufficient — the roster still clipped. A screen mounted **after** the change lays out perfectly,
which is what proves the stale measurement is per-mount and that remounting is the honest fix.

**Rejected — patching expo-modules-core to re-register on the new Activity.** This is the real bug,
and fixing it there would cover every way an Activity can be recreated rather than the four named
above. It also means a `patch-package` step in CI and a patch to re-audit against a core module on
every SDK bump, for a failure mode this app can otherwise close in the manifest. Recorded because
the choice was made, not overlooked: if a fifth cause of recreation turns up, this is the answer.

**Rejected — catching the exception and telling the user to restart.** It is the honest version of
doing nothing. The launcher cannot be recovered from JS, so the message would be an apology in place
of a feature.

**Consequences.**

- **A font-scale change no longer restarts the app**, it remounts the stack on the next resume.
  `scripts/e2e-screenshots.mjs` does not exercise that path and is not weakened by it either: it
  sets the scale and then `launchApp`s each flow, so its 200 % screenshots were always cold starts.
  The gate is what caught the half-fix, by leaving a running app clipped — not by failing.
- **The fix is invisible in the diff of a build.** `android/` is generated and git-ignored, so the
  only evidence that this is in effect is the manifest after `expo prebuild`. Anyone doubting it
  should read `android:configChanges` there, not trust this file.
- **The bug is still upstream.** An Activity destroyed for a reason not in the list — a future
  configuration key, a device that recreates for its own reasons — will bring it back with exactly
  the same symptom, and the trace in this ADR is what identifies it on sight.

## ADR-0031 — A screenshot of somebody already on the ladder updates them

**Date:** 2026-09-05 · **Status:** accepted · **Phase:** 4.9

**Context.** ADR-0024 made "fill from screenshot" an input to the _add a player_ form, and the form
underneath it has always ended in `createPlayer`. So re-importing a player already on the roster —
the ordinary thing to do after a week of play — hit the duplicate-name rejection from ADR-0020 and
went nowhere. The user's actual options were to abandon the scan and go find the player's edit
screen by hand, or to rename one of the two. Both are the app asking the user to resolve something
the screenshot already answered: the picture says exactly which player this is.

**Decision 1 — identity for an import is the pair `name + game code`, and only the pair.** The name
alone is not one: it is a display string, and `isNameTaken` guards it as a _uniqueness rule this
device enforces on creation_, not as a key. The code alone is not one either — it is optional
(ADR-0023), so an empty string would collect half the ladder. Together they are specific enough to
act on, and `findPlayerByIdentity` compares both the way they are stored: the name case-insensitively
like every other name check here, the code after `normaliseGameCode`, so `#A984`, `a984 ` and `#a984`
are one value.

This deliberately leaves `PlayerId` as the only _identity_ in the system (`core/model/index.ts`).
The pair decides which existing row an import **writes to**; it is never adopted as a key, and no id
is derived from it. A mis-scanned code therefore produces a new player — visible, and fixable by
deleting it — rather than a silent merge into somebody else.

**Decision 2 — the rule belongs to the import, not to `createPlayer`.** `importPlayer` is a third
repository write beside create and update, rather than create quietly learning to upsert. The two
answer different questions. "Add this player I am typing" _should_ still collide with a name on the
ladder: that rejection is how a user discovers they are entering somebody twice, and it is the only
warning they get. "Import this screenshot" has a picture of which player it is, so a second row is
the duplicate — not the thing preventing one.

The form picks between them on `scanned.current`, a ref set when a scan lands. A ref rather than a
read of `scan.kind`, and not for the usual same-tick reason: `scan` describes the **last** scan, and
it returns to `idle` when the user reopens the picker and dismisses it. The scanned values are still
in the boxes at that point, so a form consulting `scan.kind` would go back to inserting and add the
row this rule exists to prevent.

**Decision 3 — the whole draft is written, not merged field by field.** A screenshot shows the
profile as it is now, and every value in it has passed through the form where the user could read it
(ADR-0024's "nothing is saved" is untouched — Save is still what writes). A merge would leave
yesterday's HP beside today's ATK with nothing on screen saying which is which. `score` is the
honest cost: the profile panel does not show one, so an import of an existing player writes whatever
the box holds over the score that was there. The field is labelled "Not on the profile screen — type
this one in", and it is the one value the user must re-enter.

**Decision 4 — a matched `REMOTE` row is refused, not inserted around.** `importPlayer` routes a
match to `updatePlayer`, which declines a synced row by name (ADR-0020). Falling back to an insert
would be worse than the refusal: it would add a second row for a player the ladder plainly already
holds, which is exactly the outcome this ADR removes. There is no sync today (ADR-0021), so nothing
can reach this in the shipping app — it is a rule written where Phase 5 will find it.

**Rejected — always upsert in create mode, scanned or typed.** Simpler, one code path, no ref. It
also turns "I typed a name that already exists" from a rejection into a silent overwrite of somebody
else's stats, and the user's only clue would be the row they landed on. The duplicate-name guard was
a deliberate call in ADR-0020 and this change had no reason to reverse it.

**Decision 5 — the notice comes before the press, not after it.** An import that quietly rewrote
somebody would be the one surprising thing this feature does, so the form says it out loud: a line
beside Save naming the matched player, and the button itself relabelled from `ADD PLAYER` to
`UPDATE PLAYER`. The control says what it does, which is the same rule `SCAN_HINT` follows about
deleting the screenshot (ADR-0026).

**After** was the obvious place and it is the impossible one. Save navigates to the player's page,
so a confirmation would have to survive a navigation that immediately follows it and then live on a
screen that is about the player rather than about the write. Before is also the more useful moment:
the user can still change the name or the code, or cancel.

`findImportMatch` is what the notice reads, and it is deliberately **re-read whenever the name or
the code changes** rather than computed once when the scan lands. Either field can be edited
afterwards, and a notice naming a player the form no longer describes is worse than no notice —
it is the same staleness ADR-0024 avoids by clearing a field's error as that field is retyped. It
is a one-off read like `playerCount`, not an observer: a subscription re-keyed on every keystroke
would cost more than the query it replaced.

The notice is gated on a scan having happened, because the behaviour it describes is the import's.
A hand-typed name that collides is still a rejection (Decision 2), and a line promising an update
there would be a lie. A matched `REMOTE` row gets the negative-tone sentence and **keeps** the
ordinary label: Save is about to be refused, not to become an update, and `UPDATE PLAYER` over a
button that cannot would be the worst of the three things this could say.

**Rejected — a modal asking "update Deus, or add a new player?"** The confirmation version, and it
is a decision put to the user in the middle of a flow whose entire point is that the screenshot
already knows. If the pair matches there is nothing to choose between; if it does not there is
nothing to ask about. A line that can be read and ignored costs a glance; a dialog costs a tap on
every single import.

**Consequences.**

- **The rank is left alone on an import**, because `updateLocalPlayer` writes only the draft columns.
  A re-import is not a new arrival, so it does not go to the bottom of the ladder and nothing below
  it moves. That is asserted rather than assumed.
- **The user is told which of the two is about to happen, beside Save.** See Decision 5.
- **A partial scan can still collide.** A screenshot that failed to read the game code produces an
  empty code, which does not pair with a stored `a984` — so the import falls to `createPlayer` and
  is refused for the duplicate name. That is the correct answer under Decision 1 and it is worth
  knowing on sight: the fix is to type the code in, not to loosen the match.
- **`createPlayer` and `updatePlayer` moved above the returned object** in `rosterRepository.ts`, so
  `importPlayer` can call them. No behaviour changed with them.

---

## ADR-0032 — A name is folded in JavaScript, once, and the fold is stored

**Date:** 2026-09-05 · **Status:** accepted · **Phase:** 4.10

**Context.** Three shipped behaviours compared names case-insensitively, and all three did it the
same wrong way: the needle was folded in JavaScript with `toLowerCase()`, and the column was folded
in SQL with `lower()`. SQLite's `lower()` folds ASCII and nothing else. For any name outside ASCII
the two never met.

```
insertLocalPlayer(db, p1, { name: 'ÄRA' })
isNameTaken(db, 'ÄRA')                -> false   // the identical string
findPlayerByIdentity(db, 'ära', 'a1') -> null
roster search for 'ÄRA'               -> 0 rows
```

Each failure was silent and each looked like ordinary product behaviour. The player was invisible
to the roster's own search; the duplicate guard of ADR-0020 never fired, so the same person could
be entered twice; and the screenshot import of ADR-0031 matched nothing, so it added a second row
for a player plainly already on the ladder — the exact outcome that ADR exists to prevent. The
ladder is a game's roster, where accented Latin, Cyrillic and Greek are ordinary.

**Decision 1 — the fold is a function in `core/model`, not an expression in SQL.** `foldPlayerName`
is now the single definition of "the same name" in the app. It lives beside `normalisePlayerName`
because it is a domain rule about identity, and it is a function rather than SQL because **SQLite
cannot express it**: there is no Unicode-aware `lower()` in `expo-sqlite`, and there is no way to
add one that both drivers behind `ArenaDatabase` would share.

**Decision 2 — the fold is stored in `players.name_folded`, and every lookup compares that column.**
If the fold can only be computed in JavaScript, it has to be computed on the way _in_. `draftColumns`
derives it for every hand-entered write, and `replaceRoster` derives it for every synced row, for
the same reason it is derived at all: a second write path that skipped it would put a name in the
table that no lookup can find. No `lower()` remains in the query layer.

**Decision 3 — normalise to NFC _after_ folding, not before.** Case folding can move a string
between normalisation forms, so composing last is what makes `é` as one code point and `é` as
`e` + U+0301 one name. They render identically, so two rows would look like the same player listed
twice with nothing on screen to tell them apart.

**Decision 4 — the migration writes an empty default, and a JavaScript pass backfills.**
`0003_folded_player_name.sql` adds the column with `DEFAULT ''` and does **not** attempt
`UPDATE players SET name_folded = lower(name)`. A SQL backfill would have written a wrong fold into
exactly the rows the column exists for, and a wrong fold is indistinguishable from a right one
until a search quietly fails. `refoldPlayerNames` does the backfill in JavaScript, runs after the
migrations on device and in the test database alike, and is idempotent — so it also repairs a fold
written by an older rule, which makes changing `foldPlayerName` a code change rather than a
migration.

**Rejected — `COLLATE NOCASE` on the column.** SQLite's built-in `NOCASE` collation is ASCII-only,
by the same documented limitation as `lower()`. It would have moved the bug rather than fixed it,
and moved it somewhere harder to see: a collation is invisible at the call site, so the next reader
would have had no reason to doubt the comparison.

**Rejected — an ICU build of SQLite.** ICU has a Unicode-aware `lower()`, and it is not available
in `expo-sqlite` without shipping a custom native build. That is a native-dependency decision the
size of a phase, taken to avoid storing one derived text column.

**Rejected — a custom `lower` function registered on the connection.** `better-sqlite3` can do this;
`expo-sqlite` through Drizzle is not the same seam, and the entire test strategy rests on the same
statements running on both (ARCHITECTURE.md §10). A rule that only holds in Node is not a rule.

**Rejected — folding accents away entirely, so `Ara` and `ÄRA` are one name.** That is a
transliteration, not a case fold. It would merge two genuinely different players, which is a worse
failure than the one being fixed and is not recoverable by the user. There is a test asserting it
does not happen.

**Consequences.**

- **The repair is part of the boot gate.** `useArenaMigrations` holds the splash screen until
  `refoldPlayerNames` has run, because every name lookup reads that column — a roster rendered
  mid-repair is a roster whose search cannot find half of it. After the first launch it is one
  scan with no writes.
- **`name` is still exactly what the user typed.** The fold is never displayed and never round-trips
  into a form; `toPlayer` does not map it, so it does not reach the domain at all.
- **`players_name_folded_idx` covers the two equality lookups.** The roster's `LIKE '%…%'` search
  cannot use it — that is a performance question for the first season-sized ladder, and it is
  unchanged by this ADR.
- **The game code needed no equivalent.** `normaliseGameCode` already lower-cases in JavaScript and
  the column stores the result, so that half of `findPlayerByIdentity` was always comparing like
  with like. Only the name was broken.

---

## ADR-0033 — The roster leaves the device as readable JSON, and an import replaces

**Date:** 2026-09-07 · **Status:** accepted · **Phase:** 4.10

**Context.** ADR-0021 removed the seed and ADR-0020 confirmed manual entry as the data source. Both
were right, and together they left something neither says out loud: the roster now exists in exactly
one place, and that place is an app-private SQLite file on one phone. There is no backend (open
decision 1), no Android Auto Backup configuration, and until now no export. An uninstall, a factory
reset, a "clear data" tap or a new phone was total, silent, unrecoverable loss of everything the
user had typed — and everything the user had typed is the entire product.

**Decision 1 — a schema-versioned JSON document, not a copy of `arena.db`.** Copying the database
file is fewer lines and is the wrong artefact. A binary written under schema 3 restores into a build
whose migrations have moved on, and nothing in the file says which schema it was; the failure mode
is a corrupt-looking database rather than a sentence. A document carries `schemaVersion`
(`SCHEMA_VERSION`, the committed migration count), so a build that cannot read a file can say so
and name the number. It is also the only format that can honour decision 5.

**Decision 2 — the document is not a `RosterSnapshot`, because a snapshot cannot say `origin`.**
The plan called for `exportSnapshot(): RosterSnapshot`, on the grounds that `RosterSnapshot` is
already the serialised form and `replaceRoster` already applies one. Both true, and both beside the
point: a snapshot is what a **server** hands over, and a server has no opinion about which rows this
device typed in — `replaceRoster` therefore writes every row it is given as `REMOTE`. Round-tripping
a backup through it would restore a roster in which nothing may be edited and nothing may be
deleted, which is a strange thing to hand somebody who has just lost their phone. `StoredPlayer` is
`Player` plus the row's own `origin`, and it is flattened rather than nested so the file stays
readable.

**Decision 3 — an import replaces, and it is a different function from a sync.** `replaceRoster`
keeps `LOCAL` rows because a sync is a partial view (ADR-0020, and the record half of the same
invariant in the phase before this one). A restore is not a partial view: the file is a whole ladder
written by this app. Keeping the rows already on the device would merge the roster the user is
replacing into the one they are restoring, and the survivors would be exactly what a wipe was meant
to undo. `restoreRoster` is therefore its own writer, and the confirmation before it says the word
"replace" rather than "continue".

**Decision 4 — everything is refused before the database is touched.** `parseRosterBackup` reads a
string and returns a `Result`; `importSnapshot` calls it first and calls `restoreRoster` only on
success. The first statement of the restore deletes the roster, so a refusal discovered inside the
transaction would roll back correctly and would still be the wrong shape of answer — "that file is
not ours" is a fact about a file and should never be reached by way of the database. Each refusal
has its own sentence: a damaged file, a file that is not ours, a future schema version (naming both
numbers), a missing or unreadable stat (naming the player and the field), a repeated id, a record
against a player the file does not carry, and an avatar the file does not carry.

**Decision 5 — the file is written to be read.** Two-space indentation, one field per line, names
spelled exactly as they were typed. It is the user's only copy of their own data, and an opaque one
would be a worse answer than none: somebody who can open the file in a text editor can recover a
name from it even if every version of this app has gone. `name_folded` is deliberately absent — it
is derived by `foldPlayerName` on the way in (ADR-0032), and a stored fold in a document could only
ever disagree with the code that reads it.

**Decision 6 — ranks are renumbered 1..N in the file's own order.** Decision 5 makes the document
hand-editable, which makes its ranks capable of arriving with a gap or a duplicate. Sorting by the
stored rank preserves the ladder the user exported; renumbering is what keeps `write.ts`'s
contiguity invariant a property of the table rather than of whatever was in the file.

**Decision 7 — an older document is read; only a newer one is refused.** The optional fields are
exactly the columns the schema defaults — `level`, `game_code`, `hp`, `origin` — and each is
defaulted for the same reason it is optional here: a migration added it to rows written before it
existed, and a backup written before that migration is the same case. Refusing an old file would
mean telling somebody their only copy is unreadable because the app moved on, which is the failure
this whole feature exists to prevent. A **future** version is refused, because a build cannot guess
what a field it has never heard of means.

**Decision 8 — the file leaves through the share sheet, and arrives through the file picker.** The
app does not choose where the backup lives. The whole point is that the data leaves this device, and
a file written to app-private storage would be taken by the same uninstall. `expo-sharing` is the
one new dependency; the picker is `File.pickFileAsync` from `expo-file-system`, which is already
here — so the import side costs nothing. Both sit behind a `BackupFile` port, the shape ADR-0024
established, which is what lets a whole export and a whole import be driven in a test with no
emulator and no file.

**Decision 9 — the controls live on `/me`, in a slot both of its faces render.** No new screen. `/me`
is the only settings-free page the app has, and the backup is about this device's copy of the ladder
— the same subject as "which player on it is you". It is passed as a `footer` node by the route
rather than imported, because ARCHITECTURE.md §4 forbids one feature importing another and getting
the roster off the device is not part of editing a player. It reaches **both** faces of `/me`
deliberately: the state that needs it most is the empty one, because a phone with nobody to pick
from is a phone that has just been wiped, and an import reachable only from the viewer's form would
be unreachable exactly when somebody needs it.

**Rejected — Android Auto Backup.** It is free, it is invisible, and it is not an answer. It does
not survive a user who taps "clear data", it cannot be inspected, it cannot be moved to a phone on
another account, and it silently does nothing when the device has it turned off. It may be worth
turning on as well; it is not worth turning on _instead_.

**Rejected — validating with `zod`.** The dependency is already in `package.json` for Phase 5, so
this would have cost nothing to import. It would have cost something to read: the exit criteria ask
for a **named sentence per refusal**, and an issue list from a schema library is a description of a
shape, not advice to somebody holding their only copy of their own roster. The validator is
hand-written and each refusal names what is wrong and where.

**Rejected — declaring `expo-sharing` in `app.config.ts`'s `plugins`.** It has an `app.plugin.js`,
and it is for the share extension — receiving files _into_ the app, which this feature does not do.
Declaring it would ship intent filters and a share target for a feature that does not exist, which
is the exact complaint ROADMAP.md 4.10.4 makes about `expo-background-task`. The `SharingFileProvider`
`shareAsync` actually needs is in the module's own manifest and is merged by autolinking.

**Consequences.**

- **`SCHEMA_VERSION` is a hand-written constant with a probe.** It has to exist on device, where
  `migrations/meta/_journal.json` is not bundled — only the generated `migrations.js` is.
  `schemaVersion.test.ts` asserts it equals the journal's entry count, so it cannot drift behind a
  migration somebody added and forgot; a stale one would label a backup with a schema it was not
  written at.
- **`ArenaPreferences` gained `clearViewerId`.** `setViewerId` selects an existing row, so it cannot
  express "nobody" — and a restore from a file with no avatar has to say exactly that, or the stored
  id would point at a row the replace has just removed. ROADMAP.md 4.10.4's `deletePlayer` fix is
  the second caller it is owed.
- **The picker cannot distinguish a failure from a cancel.** `File.pickFileAsync` turns every error
  into `canceled: true`. The port reports a cancel, which is the honest reading of what is known —
  the alternative is an error message naming a cause nobody established.
- **The picker's MIME filter is three types wide, not one.** `ACTION_OPEN_DOCUMENT` greys out
  everything the filter excludes, and which type a `.json` file is reported as depends on the
  provider it came back from — Drive, Downloads and a mail attachment do not agree. Greying out the
  user's only copy is a far worse failure than offering them too many files, and a wrong pick
  already has its own sentence.
- **A restore normalises the name and the game code, where `replaceRoster` passes a synced row
  through.** A server is authoritative about its own spelling; a backup file is this app's own
  document and is hand-editable by decision 5, so a padded name or a `#`-prefixed code written back
  in by hand has to land in the table in the one shape every lookup expects — the same
  `normalisePlayerName` and `normaliseGameCode` a form goes through.
- **The import shares ADR-0030's Activity hazard.** The picker is an `ActivityResultLauncher` like
  `expo-image-picker`'s, so it depends on the same `android:configChanges` fix. Nothing new was
  needed; it is worth knowing that the two now stand on it.
- **This does not close open decision 1.** Export is not a backend, and it is not a sync. It is the
  answer to "what happens when this phone dies", which is a question the last five phases created
  and no ADR had answered.

**Amended 2026-11-28 — Decision 9 is superseded.** The device's settings left the foot of `/me`
for a "You" screen (`/you`), a list with one row per page, opened by a person icon in the bar of
each section; the backup is `/you/backup`. Approved by the owner on 2026-11-20 with the redesign:
the settings sat several screens below the form's Save, and `/me` was two things in one route. What
Decision 9 protected still holds, by another way: neither the list nor the backup page needs a
player to be chosen, and the icon is in the Arena bar while the roster is empty, loading or failed.
The route still composes the features, now one row from each.

---

## ADR-0034 — What each unreferenced dependency is actually for

**Date:** 2026-09-07 · **Status:** accepted · **Phase:** 4.10

**Context.** Eight packages in `package.json` had no reference anywhere in `src/`. A review can
delete an unused dependency in one line and find out what it was for at the next native build, which
is the wrong moment. So the audit's job was to establish, per package, _why_ it is there — and to
write the answer down, because "nothing imports it" is the same observation for a package that is
dead and one that is load-bearing.

Three of the eight turned out to be doing something no `grep` could have found.

**Decision 1 — removed: `react-dom` and `expo-localization`.** `react-dom` is named by `expo`,
`expo-router` and `@expo/metro-runtime`, and **every one of them marks it `optional: true`**. It
exists for the web target, which ADR-0004 excludes and which `platforms: ['android']` refuses at the
bundler. `expo-localization` is named by nothing at all — not a dependency, not a peer, not a
plugin, not an import — and belongs to no phase.

Worth knowing what that removal did and did not do: `react-dom` is **still in the tree**, at the
same 19.2.3, because npm installs an optional peer when nothing conflicts and three packages ask
for one. What changed is the declaration, not the install — and the lockfile still pins it with a
resolved URL, so `npm ci` stays deterministic. `expo-localization` genuinely left.

**Decision 2 — kept, because they are required peers: `expo-linking` and `expo-constants`.** Both
are **non-optional** peer dependencies of `expo-router`, and `expo-constants` is additionally a hard
dependency of `expo` itself. Nothing in `src/` imports them because the router does; removing them
would leave the versions to whatever npm resolves for a peer, rather than to the SDK 57 set
`expo-doctor` checks. This is the "unless one is a transitive requirement" clause, and it is why the
audit had to check rather than assume.

**Decision 3 — kept, and the one that would have been deleted: `expo-system-ui`.** Nothing imports
it and nothing declares it. It is load-bearing anyway, as a **config plugin**:
`@expo/prebuild-config` registers `expo-system-ui` through `createLegacyPlugin`, whose fallback —
used when the package is _absent_ — replaces `withAndroidUserInterfaceStyle` with a build warning
that says "Install expo-system-ui in your project to enable this feature."

So `userInterfaceStyle: 'dark'` in `app.config.ts` is applied to `strings.xml` only because this
package is installed. Removing it would not have failed anything: it would have downgraded a
declared product decision — the design is dark-only, and `automatic` would hand the system a choice
the design system cannot honour — into a warning nobody reads, on a build that still succeeds.

**Decision 4 — kept as Phase 5 deliverables: `zod`, `@tanstack/react-query`,
`expo-background-task`.** All three are named in ARCHITECTURE.md §3 and in Phase 5's deliverables.
They stay, and this paragraph is the answer to the next reader who greps for them and finds nothing.

**Decision 5 — `expo-background-task` is removed from `app.config.ts`'s `plugins`, and only from
there.** The roadmap asked what its config plugin ships today for a feature that does not exist. The
answer is **nothing**: the plugin is `withInfoPlist` and nothing else — iOS `UIBackgroundModes` and
`BGTaskSchedulerPermittedIdentifiers` — and the module's own `AndroidManifest.xml` is empty. On an
Android-only build it contributed no manifest entry at all.

It is removed regardless, because a declaration that does nothing still reads as though the app has
background work. It goes back beside the code in Phase 5 — which is also when it stops being a no-op,
if iOS is ever bought (§9.6).

**Rejected — trusting `depcheck` or a "no import found" sweep.** Either would have deleted
`expo-system-ui` and broken a shipped product decision silently. A dependency in an Expo app can be
load-bearing through autolinking or through a config plugin, and neither is visible to a tool that
reads import statements.

**Consequences.**

- **A grep for one of these packages now finds this ADR.** That was the deliverable: not a shorter
  `package.json`, but a `package.json` whose contents can be explained.
- **`expo-doctor`'s version check still passes**, which is the only automated thing that would have
  noticed a wrongly-resolved peer.
- **The audit is a snapshot.** Nothing re-runs it. The next SDK upgrade can make an optional peer
  required, and this ADR will not notice.

---

## ADR-0035 — The backend: a self-hosted REST service, one account per roster owner

**Date:** 2026-09-15 · **Status:** accepted · **Phase:** 5

**Context.** Open decision 1 in ARCHITECTURE.md §9 has stood since Phase 0: "is there a backend, and
what is it?" Everything in §7 was written against the _shape_ of an answer — a `RosterSource` port,
a `RosterSnapshot` the sync hands to `replaceRoster`, a "last-write-wins from server" policy — without
anything to implement it. ADR-0020 answered half of the surrounding question (manual entry is the
data source, for now) and ADR-0033 answered what happens with no backend at all (export to a file).
Neither answers what Phase 5 actually builds against.

The owner has a self-managed OVH VPS and is willing to run the database on it. That rules out a
managed BaaS (Supabase, Firebase) as the default answer — there is somewhere to put a database
already — and it rules out treating "is there a backend" as still open. There is: it is a service this
project builds and this owner operates.

**Decision 1 — a small REST service in TypeScript, deployed as three containers on the VPS.**
Fastify, not a framework the rest of the codebase has no reason to know: it is a thin layer over Node's
`http`, its request/response validation is Zod-shaped (`@fastify/type-provider-zod`), and that is the
same validation library ARCHITECTURE.md §3 already commits the client to for exactly the reason §2.1
needs — `.int().refine(Number.isSafeInteger)` reads the same on both sides of the wire, and a
contributor who has read `core/network`'s client schema has already read the server's.

PostgreSQL, not SQLite, and not a managed database. SQLite is the right choice for one phone with one
writer (§7); a backend has to survive concurrent writers, wants transactional migrations, and the OVH
box has the disk and the CPU for it. It is self-hosted for the same reason the owner raised it: no
third party holds this roster, and the export format ADR-0033 shipped stops being the _only_ copy
without becoming the _authoritative_ one. Drizzle is kept as the ORM on this side of the wire too —
schema-as-code, migrations committed as SQL, the same discipline §7 already applies to the client
database — but it is a **second, independent Drizzle schema** against Postgres, not a shared one: the
client's `sqlite-core` tables and the server's `pg-core` tables describe the same domain from two
different storage engines and have no business being one module.

Docker Compose ties `app` (the Fastify service) and `db` (Postgres 16, a named volume for the data
directory) together as one deployable unit, built and redeployed by **Coolify** — the tool the owner
already runs every application on that VPS through. Compose over a bare `systemd` unit because `app`
has a real dependency order on `db`'s healthcheck, and because Coolify deploys a Docker Compose
resource as one unit driven by a git push, which is what turns "the whole stack" into something a
`git push` redeploys rather than a runbook. There is no reverse proxy or TLS termination in this
compose file: Coolify runs one Traefik instance for the whole VPS and attaches every app's containers
to it by their published port, so a second proxy inside this stack would either fight it for ports 80
and 443 or sit there doing nothing. See "Addendum" below and `backend/README.md` for what that means
concretely.

**Decision 2 — an account is a roster owner, not a login.** Open decision 3 (ARCHITECTURE.md §9) is
explicit that no auth story is budgeted, and ADR-0022 answered "who are you" as a **local** choice —
which player on the roster is you, not who you are to a server. A backend still needs to know _whose_
roster a request is about, which is a narrower question than authentication: it needs one durable
identity per person who owns a ladder, not an identity system.

So: `POST /v1/accounts` mints one with no email and no password, and returns two secrets once —
an **API key** (a bearer token this device stores and sends on every request) and a **recovery code**
(a second, human-typable secret, shown once, that a second device exchanges for its own API key via
`POST /v1/accounts/link`). The server stores salted hashes of both, never the plaintext, so a leaked
database does not hand out live credentials — the same reasoning a password table would get, applied
to a product with no password. Losing the recovery code before pairing a second device means that
account's roster cannot be joined from anywhere else; it does not mean the first device stops working,
because the API key it already holds is independent of it.

This is deliberately not what open decision 3 is asking. `viewerId` — which _player_ is you — stays a
local preference exactly as ADR-0022 shipped it; nothing here changes what the app does when nobody
has been chosen. The account identifies a _device's owner_ to the server, so the server knows which
roster to hand back; it says nothing about which row on that roster is the viewer.

**Decision 3 — pull is a whole `RosterSnapshot`; push is additive and returns the snapshot it
produced.** `GET /v1/roster` returns exactly the shape `RosterSource.fetchRoster()` already promises
in ARCHITECTURE.md §7 — `season`, `viewerId`, `players`, `headToHead` — so `RemoteRosterSource` is a
translation of one DTO, not a redesign of the port. `POST /v1/roster/sync` is the "push direction for
`LOCAL` rows" Phase 5's deliverables call "now required, not optional": it takes the rows this device
has that the server has never seen, keyed by a client-generated `clientId` rather than a server id
(because they do not have one yet), applies them, and answers with the map from `clientId` to the
server id it assigned — which is what lets `origin` flip `LOCAL` → `REMOTE` in one round trip, exactly
as §7 describes, rather than in a second request that could fail after the first succeeded.

A pushed row that already carries a server id (an edit to something the account has synced before)
overwrites the server's copy. Two devices editing the same row between syncs is decided by whichever
`POST /v1/roster/sync` lands second — no merge, no per-field diff. This is a deliberately small answer
for a deliberately small case: one person, at most a small handful of their own devices, editing a
personal roster. It is the same "last-write-wins from server" policy ARCHITECTURE.md §7 already
states for the _pull_ direction, extended to cover concurrent _pushes_ the same way rather than
invented fresh.

**Decision 4 — the client sees an error taxonomy, not an HTTP status code.** Every failure response
is `{ "error": { "code", "message" } }` with a fixed, closed set of codes
(`VALIDATION_ERROR`, `UNAUTHORIZED`, `NOT_FOUND`, `CONFLICT`, `RATE_LIMITED`, `INTERNAL`) rather than
a contributor having to remember that 409 means one particular thing in this API and 422 was never
used. `core/network`'s mapper turns each code into the `Result` failure shape the rest of the app
already speaks (§7's `Result<T>`), so a screen that already renders "a field was refused" for a local
validation failure renders the same sentence for a remote one — the network boundary produces the
same vocabulary the database boundary does, deliberately.

**Decision 5 — stats are validated as safe integers on both sides of the wire, not just one.**
§2.1's ceiling is enforced today by Zod on the client and by nothing on a server that does not exist
yet. The contract states it explicitly — every stat field is `z.number().int().max(Number.MAX_SAFE_INTEGER)`
— and Postgres stores each as `bigint`, which holds every value the contract allows and plenty it
does not; the `pg` driver's int8 parser is configured to return a JS `number` rather than a string,
which is safe _because_ the Zod boundary already rejected anything above 2^53 before a row reaches the
column. A value the contract accepted and the database still returned imprecisely would be the same
class of bug §2.1 exists to prevent, moved one layer over.

**Decision 6 — the contract is written down before the service is, in `backend/openapi.yaml`.**
Phase 5's own deliverables ask for this ("API contract agreed and written down first"); the OpenAPI
document is what both `RemoteRosterSource` and the Fastify route handlers are read against, and it is
what a contract test (Phase 5's exit criteria) has something to assert against without booting either
side.

**Rejected — a managed BaaS (Supabase / Firebase / a hosted Postgres).** The owner already has a VPS
and wants the database on it; paying for a second place to hold the same data answers a question that
was not open. A managed service would also have made "self-hosted" a later migration rather than the
starting design, which is backwards for a decision this load-bearing.

**Rejected — GraphQL.** One resource (the roster) with two operations (pull the whole thing, push the
new rows) has no query-shape problem for GraphQL to solve, and it would have meant a second schema
language next to the Zod one `core/network` and the backend already share.

**Rejected — real user accounts (email + password, or OAuth).** Open decision 3 is unambiguous that no
auth story is budgeted, and building one to answer a narrower question (whose roster is this) would
settle a product decision — whether this app ever has logins — as a side effect of the backend's
plumbing. The account/API-key/recovery-code shape answers exactly what Phase 5 needs and nothing open
decision 3 has not already declined to ask for.

**Rejected — CRDTs or a per-field merge for concurrent syncs.** Correct for a product with many
concurrent editors on one document; this roster has one owner and at most a few of their own devices,
syncing occasionally rather than concurrently in practice. The complexity of a real merge algorithm
buys correctness for a case (two devices editing the same player between two syncs) that last-write-
wins already answers adequately, and ARCHITECTURE.md §7 already chose last-write-wins for the pull
side — decision 3 above is the same choice, not a new one.

**Consequences.**

- **This closes open decision 1.** ARCHITECTURE.md §9 and ROADMAP.md's Phase 5 header are updated to
  point here instead of describing the shape of an answer.
- **`backend/` is a second, independent package**, with its own `package.json`, `tsconfig.json` and
  dependency tree. It is excluded from the root `tsconfig.json` and `eslint.config.js` — the mobile
  app's boundary rules (§4) describe `src/`, and a Fastify route handler is not a `feature` or a
  `core/*` module by any definition those rules use. `npm run verify` at the root does not build,
  lint or test `backend/`; it has its own scripts, documented in `backend/README.md`.
- **`core/network` stops being an empty module.** It now holds the DTO schemas, the fetch client, the
  domain mappers, the error taxonomy, and a `RemoteRosterSource` implementing the `RosterSource` port
  from `core/common` — the pull half of §7's diagram. The push half (`POST /v1/roster/sync`, the
  `origin` transition, and wiring either into `arenaRepository`/`useRoster` through TanStack Query) is
  **not** part of this change; it is the remainder of Phase 5's deliverables and depends on product
  decisions this ADR does not make (when a push fires — on every write, on an interval, on demand from
  `/me` — and what the roster screen shows while one is in flight).
- **A device's API key has to live somewhere `core/prefs` already trusts** — MMKV, alongside
  `shortUnit`, the last sort and `viewerId` — rather than in a new store. That wiring is part of the
  remaining Phase 5 work above, not of this ADR.
- **The recovery code is shown exactly once.** If the owner wants "forgot my recovery code" to be
  recoverable later, that is a new decision (support tooling on the VPS, most likely a signed admin
  route), not a gap in this one — today, losing it before pairing a second device is final for that
  pairing, by design.

**Addendum, 2026-09-15 — the reverse proxy is Coolify's, not a `caddy` service.** Decision 1 as first
written put `caddy` in the compose file as the third container, reasoning from a bare VPS with nothing
else on it. The owner runs Coolify for every application on that VPS already, and Coolify supplies its
own Traefik instance and its own Let's Encrypt automation for the whole server — a second reverse
proxy inside this stack would compete with it for ports 80 and 443 rather than complement it. `caddy`
and `Caddyfile` are removed; `app` exposes its port for Coolify's proxy to reach instead, and Coolify's
own dashboard (or its "magic" `SERVICE_FQDN_*` environment variable) is what assigns the domain and
certificate, not a file in this repo. `backend/README.md`'s deployment section is Coolify-specific for
the same reason: the generic "any VPS with Docker" instructions this ADR first described are not how
this service is actually going to be run, and a doc that describes a path nobody takes drifts from the
one that matters. The design questions decision 1 actually answers — self-hosted vs. managed, the
account/API-key shape, the sync contract — are unaffected; only which process terminates TLS changed.

**Addendum, 2026-09-19 — `POST /v1/roster/sync` is idempotent, and decision 3 as first built was
not.** Decision 3 describes `clientId` as the key that lets `origin` flip `LOCAL` -> `REMOTE` "in one
round trip, rather than in a second request that could fail after the first succeeded". It was right
about the shape and silent about what happens when the _one_ round trip fails — specifically when it
fails after the server has committed. The client cannot distinguish a response lost in transit from a
request that never arrived; offline-first means it will retry; and `applyRosterSync` read each
`clientId` once, used it to build the response map, and discarded it. Nothing keyed the row, so the
retry inserted a second copy of every row in `newPlayers`. Reproduced against PostgreSQL 16: pushing
two players and replaying the identical request left four, under four different server ids, and the
client would have adopted the second pair and orphaned the first.

`players.client_id` now persists that key, with a unique index over `(account_id, client_id)`
(`0001_client_id.sql`). The merge reads the clientIds in a push before writing and answers an
already-accepted one with the id it was given the first time, consuming no rank; the index closes the
narrower race where two concurrent pushes both read nothing, and the loser is read back rather than
retried. The column is nullable because rows created before it have no such key, and Postgres treats
NULLs as distinct in a unique index, so any number of them coexist per account.

Nothing on the wire changed: `clientId` was already sent, already required, already the response's
key. What changed is that the contract can now _promise_ replay safety, which `openapi.yaml` states,
and that the promise is the reason the client may retry a failed push at all. The two other
directions already had this property and were left alone — an edit is keyed by a server id and
overwrites, a head-to-head row is upserted by its own key — which is why only `newPlayers` needed
fixing.

This also fixed a latent hole in the tooling: `migrations/meta/` held no `0000_snapshot.json`, so
`db:generate` had no baseline and re-emitted all four `CREATE TABLE`s as the next migration instead
of a diff. The snapshot was regenerated from the schema as of the baseline commit and checked against
the hand-written `0000_init.sql` statement for statement; `.prettierignore` gained
`backend/src/db/migrations/`, which had been covered for the client's generated migrations since
Phase 2 but never for these.

**Addendum, 2026-09-19 — what the client side of the sync actually had to grow.** Decision 3 says
the snapshot a push returns is applied "exactly as a pull would". Building it showed that is true of
the snapshot and not of the rows underneath it, in three ways worth writing down.

**`LOCAL` -> `REMOTE` is an id rewrite, not a flag.** A pushed row has one id here and a different
one upstream, so the snapshot that comes back describes it under an id `replaceRoster` has never
seen. Left alone, that function does exactly what ARCHITECTURE.md §7 asks of it — it keeps a local
row the snapshot does not claim — and the roster ends up holding the row twice, once local and once
remote. `replaceRoster` therefore takes the `clientId` -> server id map as a third argument: an
adopted id drops out of the kept set, and **every head-to-head end is read through the map before
the three preservation rules run**. That second half is what keeps 4.10.2's promise across a sync
that renames the rows: a swipe recorded against `local-m8f2…` is a swipe against whatever that row
became, and rule 1 discards a record whose ends did not survive. Nothing updates a primary key in
place — the ids move by way of the delete and re-insert already in that transaction, which is also
what keeps it correct under `PRAGMA foreign_keys` ON, as the Node project runs it and the device
does not.

**A record cannot be pushed in the same sync that creates its players.** Both ends are typed as
uuids on the wire, and a `LOCAL` row's id is not one — the server has no row to attach it to until
the very push that assigns it. So a record is pushed only once both ends are rows the server already
knows, which means a match swiped in against a hand-entered player reaches the server on the sync
_after_ the one that adopts them. It is not lost in the meantime; it is in SQLite, carried across by
the paragraph above. Making it one round trip would mean letting a record name its ends by
`clientId` and resolving them server-side after the inserts — a real contract change, deliberately
not made here.

**A first sync usually takes three round trips, because of the viewer.** `RosterSnapshot.viewerId`
is not optional, and a freshly created account has none until `PUT /v1/me/viewer` has run — so the
push comes back with no snapshot at all. When the device knows who the user is, it seats that row
upstream by the id the push just assigned it, then pulls. When it does not, there is nothing to seat
and nothing to apply: the rows are upstream, the local ones stay `LOCAL`, and the next sync re-sends
them. That re-send is safe only because of the idempotency addendum above — without it, "nobody has
chosen a viewer yet" would have quietly duplicated the ladder on every refresh.

**The API key lives in MMKV, next to `viewerId` and the sort.** That is storage, not a security
claim. MMKV is not an encrypted keystore, and an attacker with the device unlocked, a backup of it,
or root can read the key exactly as they can read the roster it protects. The key is worth what the
account is worth — one person's ladder, no email, no password, nothing reused anywhere else — and
ADR-0035's decision 2 is explicit that this is identification, not authentication. If that ever
stops being true, the move is `expo-secure-store` behind the same `ArenaPreferences` methods, which
is why the port names them rather than exposing a store. `EXPO_PUBLIC_API_URL` is the matching
build-time half: unset, no source is constructed and the app is the hand-filled ladder ADR-0021
describes; the setup flow is what guarantees a key exists before the roster is reachable.

**Addendum, 2026-09-21 — the setup gate, and why it does not close itself.** Decision 2 says an
account is minted by `POST /v1/accounts` and joined by `POST /v1/accounts/link`, and the addendum
above ends by saying "the setup flow is what guarantees a key exists before the roster is
reachable". This is that flow. Three things about building it are worth writing down.

**The gate latches at mount; it does not watch `needsAccount`.** The obvious shape — render setup
while no key is stored, render the app once one is — is wrong, and quietly so. The key is stored the
instant `POST /v1/accounts` answers, so `needsAccount` goes false **while the recovery code is still
on screen**. A gate reading it live swaps the roster in over the one and only time that code is ever
displayed, and the server keeps only its SHA-256 (`backend/src/auth/token.ts`), so nothing can show
it again: the account becomes unreachable from any second device, permanently, and the failure looks
exactly like a successful setup. So `ArenaGate` reads the condition once, at mount, and closes only
when the screen says the user has read the code. `AccountSetupScreen.test.tsx` asserts that pairing
— `needsAccount()` false, code still on screen, `onDone` not called — because it is the one
invariant here whose breach is silent and irreversible.

**The failure taxonomy the screen needs is not the wire's.** `NetworkError` has eight codes;
`AccountGateway` answers with three — `UNRECOGNISED`, `OFFLINE`, `FAILED` — because the screen has
only two remedies to offer (fix what you typed, or try again later) and a fourth code with no
distinct remedy behind it is a distinction the user cannot act on. `NOT_FOUND` maps to
`UNRECOGNISED` **only on `linkAccount`**: the same status from `createAccount` means the base URL is
wrong, and sending somebody off to check a recovery code they never typed is worse than saying
nothing. The port declares its own error type in `core/common` rather than importing the wire's,
which §4 forbids anyway — the boundary and the product agree here.

**One action, two labels.** The field is either filled in or it is not, and that is the whole
decision, so the button says `Create an account` or `Link this device` accordingly. Two buttons
would ask the user to choose again something they have already said by typing, and would have to
answer "what happens if I press Create with a code in the box?" — a question this shape cannot pose.
A code is trimmed before it decides the branch: a value pasted with the newline the clipboard
carried is a code, and creating a second account because of one is unrecoverable in exactly the way
this screen exists to prevent.

**Operationally, this is the commit that makes `0001_client_id.sql` urgent.** While no client called
the backend, an unapplied migration was harmless. The gate is what puts a real key on a real device,
and from the first sync after it `applyRosterSync` writes to a column that may not exist. See
HANDOFF.md's "Operational".

## ADR-0036 — Every device on an account may edit every player

**Date:** 2026-09-24 · **Status:** accepted · **Phase:** 5 · **Amends:** ADR-0020 Decision 2

**Context.** ADR-0020 let the user edit only a `LOCAL` row, because a synced row was overwritten by
the next refresh and an accepted edit would have vanished. Phase 5 turned that from a corner case
into the whole app: the first sync flips every row to `REMOTE`, and a device joined with the
recovery code receives nothing _but_ `REMOTE` rows. The owner reported exactly that — after linking,
nothing could be edited, on any device. The owner's requirement: every device holding the account
has the same power to edit.

The reason ADR-0020 gave no longer holds. The push half already carried `editedPlayers`, and
`applyRosterSync` already applies them with last-write-wins. Nothing on the client ever filled the
field.

**Decision 1 — any row can be edited.** `updatePlayerRow` (was `updateLocalPlayer`) accepts both
origins. The detail screen always offers Edit, the form opens for a synced player, and a screenshot
import that matches a synced player rewrites it.

**Decision 2 — a synced row carries `edited_at` until the server has the edit.** Migration
`0004_remote_edits.sql`. Non-null means pending: `collectPush` sends every such row as an edit, and
`replaceRoster` keeps its stats over the snapshot's. It is a timestamp, not a flag, because the push
remembers the stamp each edit left with (`pushedEdits`): a row whose stamp still matches when the
answer arrives was pushed, so the snapshot carries it and the stamp clears. A row saved again while
the request was in flight has a newer stamp and stays pending, so neither a slow sync nor a plain
pull can undo an edit.

**Decision 3 — removal stays `LOCAL`-only, and the form no longer offers it on a synced row.**
_Superseded by ADR-0039._ The
wire has no way to say a row is gone, so a removed synced player would be back after the next pull.
Deleting across devices needs a `deletedPlayers` field on `POST /v1/roster/sync` and a tombstone on
the device until it is pushed — a backend change, deliberately not made here.

**Consequences.**

- Two devices editing the same player between syncs: the sync that lands second wins, whole row, no
  per-field merge (ADR-0035, decision 3).
- An edit to a row the server does not hold answers 404 and fails the whole sync. Unreachable while
  the server has no delete; it becomes reachable the day it gets one.
- A backup does not carry `edited_at`. A restored synced row is clean, so an edit not yet pushed
  when the backup was taken is restored as a value the next pull may overwrite.

## ADR-0037 — Choosing "who am I" on a device is sent to the server

**Date:** 2026-09-24 · **Status:** accepted · **Phase:** 5

**Context.** The account has one viewer upstream (`PUT /v1/me/viewer`), and every sync that applies
a snapshot wrote the snapshot's `viewerId` into the preferences. `setViewerId` changed the
preference only. So picking a different player worked until the next pull-to-refresh, which put the
old viewer back. The owner hit exactly that. The only time the client ever seated a viewer upstream
was the bootstrap case: a fresh account with no viewer at all.

**Decision.** A viewer picked on the device is stored as `pendingViewerId` beside `viewerId`. The
next sync seats it with `setViewer` (by its adopted id if the push just assigned one), then pulls.
Until that succeeds, applying a snapshot keeps the pending choice over the snapshot's, the same rule
ADR-0036 gives a pending row edit. The flag clears only if it still names the viewer that was
seated, so a second pick made while the sync was in flight goes out on the next one. A pending
viewer whose row no longer exists is dropped, and the snapshot's is used.

**Consequences.**

- "Who am I" is per account, not per device. A pick on one device reaches the others on their next
  sync. A device that picked nothing follows the server.
- Two devices picking different viewers between syncs: the one that syncs last wins.
- Removing the viewer's row clears the pending choice together with the preference.

## ADR-0038 — The setup gate can be skipped, and the device paired later

**Date:** 2026-09-24 · **Status:** accepted · **Phase:** 5 · **Amends:** ADR-0035's fifth addendum

**Context.** With a backend configured, a first launch showed the setup screen and nothing else
until the device was paired. With no signal or with the server down, both actions fail, and the
user was stuck on that screen with no way into the app. The owner also wants the roster to be
usable offline only, by choice.

**Decision.** The setup screen has a second action, "Continue offline". It stores `setupSkipped` in
the preferences and closes the gate. `needsAccount` is now _backend, no key, and not skipped_, so
the gate does not come back on the next launch. A new `canLinkAccount` (_backend and no key_) is
what the "You" screen reads: while it is true, `/me` shows "Connect to server", which opens the same
setup screen at the `/account` route. Pairing there sends the hand-entered players up with the
first sync, as pairing always has.

While unpaired, `syncRoster` returns ok without a request. Every request would be refused as
unauthenticated, and the roster on screen is already everything there is. The same holds for the
periodic task.

Skipping is refused while a request is in flight. That request may be about to mint an account, and
closing the screen over it would lose the only view of its recovery code.

**Consequences.**

- The latch in `ArenaGate` is unchanged. Skipping calls `onDone` like the other two exits.
- While the recovery code is on screen, Android's back button is swallowed (`BackHandler`), on the
  gate and on `/account` alike, and `/account` has no swipe-back. On the gate, back would have
  closed the app over the code; on `/account` it would have popped the route. The key is already
  stored at that point, so nothing would ever bring the code back. "I have written it down" is the
  one way out.

**Amended 2026-11-28.** "Connect to server" moved with the settings (ADR-0033's amendment): while
`canLinkAccount` is true the "You" screen has an Account row, which opens `/account`. The sentence
that stood above the button is shortened to the row's summary. `/account`, the gate and
`canLinkAccount` are unchanged.

## ADR-0039 — Removing a synced player removes it on every device

**Date:** 2026-09-24 · **Status:** accepted · **Phase:** 5 · **Supersedes:** ADR-0036 decision 3

**Context.** After ADR-0036 every device could edit every player but remove only the ones it had
created, because `POST /v1/roster/sync` had no way to say a row was gone: a removed synced player
came back on the next pull.

**Decision 1 — the push carries `deletedPlayers`, a list of server ids.** The server removes each
one with its records and closes the rank gap behind it. The field defaults to empty, so a client
that predates it still parses. An id the account does not hold is skipped, which keeps a replay
idempotent and keeps one account from touching another's rows.

**Decision 2 — the account's viewer is never removed.** The server skips that id, and the device
refuses it first, with a sentence, and offers no Remove on that row. Removing it would leave the
account's `viewerId` pointing at nothing, and every other device's next sync would fail on it. A
_hand-entered_ viewer can still be removed as before (4.10.4): the server has never heard of it.

**Decision 3 — the device keeps a tombstone until the server has answered.** Table
`deleted_players` (migration `0005`). `deletePlayerRow` writes one for a `REMOTE` row, `collectPush`
sends them, and `replaceRoster` clears the ones the push carried and leaves out of any snapshot the
players still pending, closing the ranks behind them. It is the pattern ADR-0036 used for edits. A
tombstone the server declined, because that player had become the viewer elsewhere, is cleared
anyway, and the player comes back with the snapshot. The server's answer is the truth once the
push has been made. A restore clears every tombstone: the file says what the ladder is.

**Decision 4 — a missing row no longer fails a push.** An edit to a row another device removed, a
record naming one, and a repeated delete are all skipped. Before this, an edit to a missing row
answered 404 and failed that sync, and every sync after it, with nothing on screen able to fix it.
Records are also filtered to players the account holds, which closes a hole where a record naming
another account's player was accepted.

**Consequences.**

- **Deploy the backend before shipping the APK.** An old server's Zod schema strips unknown keys,
  so it would drop `deletedPlayers` without an error. The device would then clear its tombstones
  and the players would come back.
- Removing a player on one device while another edits it: the removal wins, and the edit is
  skipped.
- Picking a new viewer and removing the old one before a sync: the push runs before the viewer is
  seated, so the server still sees the old viewer, skips the removal, and the player comes back.
  Removing it again after that sync works.
- Verified against the real backend on PGlite (Postgres in WebAssembly), since there is no Postgres
  on the development machine: removal with records and rank closure, the viewer skipped, replay
  idempotence, an older client's body, an edit to a missing row, and an attempt from another
  account. The script lived outside the repository. The backend still has no test runner.

## ADR-0040 — `expo-background-task` is patched, and built from source

**Date:** 2026-09-27 · **Status:** accepted · **Phase:** 5

**Context.** The periodic sync was checked on the emulator by forcing its WorkManager job with
`adb shell cmd jobscheduler run -f`. A run in a process that already held the task worked. A run in
a process WorkManager had just started headless, which is the case the task exists for, cancelled
itself before the sync finished, and rescheduled the next run 60 minutes later. `lastSyncedAt`
confirmed it: that run wrote nothing.

The cause is in `expo-background-task` 57.0.16, and 57.0.20 still has it. Each run appends its
successor to one unique-work chain, so the chain can still hold the previous run as `SUCCEEDED` in
front of the live one. `BackgroundTaskScheduler.getWorkerInfo` reads `firstOrNull()`, finds the
finished run, and misses the one that is `RUNNING`. The guard against re-registration therefore
does not fire, and the `REPLACE` enqueue cancels the worker that is running. After a device's first
background run, every cold wake would do this until WorkManager prunes the finished entry.

**Decision 1 — patch the library with `patch-package`.** `patches/expo-background-task+57.0.16.patch`
makes `getWorkerInfo` return the first unfinished entry, or the last one if every entry is
finished. `postinstall` applies it, locally and on EAS.

**Decision 2 — build the module from source.** Expo ships the module as a precompiled AAR in
`local-maven-repo`, and Gradle links that AAR, not the patched source. A patch alone therefore
changes nothing in the APK. `package.json`'s `expo.autolinking.android.buildFromSource` lists
`expo-background-task` so the source is compiled. This was the first rebuild's mistake: the patch
was applied, the AAR was linked, and the bug reproduced unchanged.

**Consequences.**

- **Remove both when upstream fixes it.** When an `expo-background-task` upgrade changes
  `getWorkerInfo`, `patch-package` warns on install about the new version, and fails if the patch
  no longer applies. Delete the patch and the
  `buildFromSource` entry together.
- Verified on the `Galaxy_S22_Ultra` AVD with a debug build: a run after a successful one, in a
  process with no activity, logs "Worker is already scheduled, skipping cancel-and-replace", then
  "Task successfully finished", and stamps `lastSyncedAt`.
- A testing trap that is not this bug: `adb shell am kill` records the exit as `USER_REQUESTED`,
  which WorkManager treats as a force-stop. It reschedules every job on the next start, so a job
  forced into a killed process disappears ("Job didn't exist in JobStore"). Force the job **again**
  once the process is up: that second run is the cold headless case.

## ADR-0041 — The backend is tested with Vitest against PGlite

**Date:** 2026-09-27 · **Status:** accepted · **Phase:** 5

**Context.** `backend/` had no test runner, and the root `npm run verify` did not touch it. ADR-0039
was verified by a PGlite script kept outside the repository, so nothing stopped a later change from
undoing what that script checked. The development machine has no Postgres, and CI should not need
one either.

**Decision 1 — Vitest, not Jest.** The backend is native ESM with NodeNext `.js` specifiers and
top-level `await`. Vitest runs that as written. The root's Jest would need a second transform and
module-mapping setup for one package it shares nothing with (ADR-0035 keeps the two apart).

**Decision 2 — a real Postgres, in-process: PGlite.** Each test file replaces `src/db/client.ts`
with `test/support/pgliteClient.ts` (`vi.mock`). That module boots PGlite and applies the
**committed migrations**, not `schema.ts`, because the migrations are what production runs and
`0000_init.sql` is hand-written. The routes, auth and `applyRosterSync` run unchanged through
`fastify.inject`. Nothing in `src/` changed to allow it.

**Decision 3 — part of `verify`, and its own CI job.** `backend/`'s `npm run verify` runs the
typecheck (source and tests), `vitest run` and `tsc` build. The root `verify` now ends with
`verify:backend`, so **a machine needs `npm install` inside `backend/` once**. CI runs the same
command in a separate `backend` job with its own lockfile.

**Consequences.**

- 33 tests: accounts, linking, the bearer check, the viewer, and every rule in `rosterSync.ts`'s
  header (ranks, idempotent replay, edits, ADR-0039 removals, head-to-head scoping, a stat above
  `Int32.MAX`, a stat past `MAX_SAFE_INTEGER` refused).
- The suite was checked by breaking the code. Five mutations of `rosterSync.ts` each failed at
  least one test: replay idempotence, rank closure, the viewer skip, the held-players filter, and
  the account scope on edits.
- **What it cannot prove.** PGlite is one connection, so the concurrent-push race that the unique
  index on `(account_id, client_id)` handles is not exercised. The `pg` driver and its `int8`
  parser in `client.ts` are also replaced, so the big-stat test proves the column type and
  Drizzle's `mode: 'number'`, not that parser.
- Tests live in `backend/test/`, outside `tsconfig.json`'s `rootDir`, so `npm run build` and the
  Docker image never contain them. `tsconfig.test.json` typechecks them.

## ADR-0042 — A player is keyed by `name + game code`, and creating an existing key updates it

**Status:** accepted, 2026-09-27. Owner's request. Supersedes ADR-0031 decision 2.

**Context.** Two defects with one cause. The guard behind every save, `isNameTaken`, compared the
name alone. The synced ladder can hold two players with one name — the server has never enforced
it — so editing such a synced player was refused ("already on the ladder") however little the edit
changed. Meanwhile a hand-typed create of a player already on the ladder was refused rather than
updating them; only a screenshot import did that (ADR-0031).

**Decision.** The key is the pair `name + game code`, compared the way `findPlayerByIdentity`
already compared it: the name through `name_folded` (ADR-0032), the code through
`normaliseGameCode`.

- `isNameTaken` becomes `isIdentityTaken(db, name, gameCode, exceptId?)`. A namesake under a
  different code is a different player and no longer blocks anything.
- `createPlayer` updates the row its pair already names — either origin, as ADR-0036 allows — and
  inserts only when the pair is new. `importPlayer` is gone: typed and scanned creates are one path.
- The form's "Saving updates that player" notice and the UPDATE PLAYER label now show for any create
  whose pair matches, not only after a scan.
- An **edit** that moves a player onto another row's pair is refused, naming the pair. Which row to
  keep is not something a Save press can decide.
- A synced row's game code is normalised on arrival, like its name is folded, so a server value
  like `#A984` is still found by a typed `a984`.

**Consequences.** Two players with the same name and no code are one player. The key is enforced on
the device only; the backend still accepts duplicate pairs, and two rows that already share a pair
(e.g. created on two devices before a sync) stay two rows until one is removed.

## ADR-0043 — Release builds are minified with R8, and one class is kept by name

**Status:** accepted, 2026-09-30. ROADMAP.md Phase 6, "R8 verified against a release build".

**Context.** The Expo template leaves `android.enableMinifyInReleaseBuilds` off, so until now a
"release" build was unminified and the R8 question had never been asked. Turned on, a release
build of this app removed `expo.modules.adapters.react.apploader.RNHeadlessAppLoader`. Nothing in
the code graph points at it: it is named only as a meta-data string in `expo-modules-core`'s
manifest and instantiated by reflection when WorkManager wakes the app with no UI. Without it the
periodic sync (ADR-0040) cannot start on the one path it exists for, and nothing on screen says so
— `ClassNotFoundException` in logcat and no sync. It was found by listing the 89 classes the merged
manifest names against R8's `usage.txt`; it was the only one removed.

**Decision.** `app.config.ts` turns on `enableMinifyInReleaseBuilds` and
`enableShrinkResourcesInReleaseBuilds` through `withGradleProperties`, and appends
`-keep class expo.modules.adapters.react.apploader.RNHeadlessAppLoader { *; }` to
`android/app/proguard-rules.pro` through `withDangerousMod`. Both live in the config because
`android/` is generated and git-ignored; a setting written there would never reach an EAS build.

**Consequences.** Checked on an x86_64 release build with nothing passed on the command line: the
loader is in `mapping.txt` and not in `usage.txt`, the app starts on the synced ladder, and a
forced WorkManager job on a killed process logs `Executing task`, `Started headless task` and
`Finished task 'arena-roster-sync'`, after which the roster reads "Updated just now". **Whoever
adds a native module that is loaded by reflection or named only in a manifest repeats the
manifest-against-`usage.txt` check**; R8 fails silently for exactly that kind of class.
Not measured: an arm64 build, and a run on a physical device.

## ADR-0044 — The collection tracker: the chain is the truth, a manual tick is a claim

**Status:** proposed, 2026-10-01. Spike only: the sheet parser and the reconciliation rule exist in
`src/core/collection/`; there is no screen, no migration and no network call yet.

**Context.** The owner wants a section, parallel to the arena, that tracks the collection of the
player marked as "me" and lists what is missing to complete it. "Collection" is Nine Chronicles'
own feature: lib9c's `CollectionSheet.csv` has 942 collections, each a set of 1-6 items
(equipment or costumes, by id) that grants a permanent stat bonus once the avatar owns all of them.
716 need a single item, 123 need two. The sheet has ids and no names. The set of unlocked
collections is on-chain: raw state, account `0x…1f`, keyed by the avatar address, as a list of
ids (`docs/research/nc-cp/README.md`).

Two sources of "what do I own", and they will disagree: the node (complete, but needs the network
and an avatar address) and a tick by hand (works offline, but is only a memory).

**Decision.**

1. **The chain is the truth; a manual tick is a provisional claim.** `collectionStatus` returns one
   of four values: `UNLOCKED` (the chain says so, whatever was ticked), `CLAIMED` (ticked, and no
   chain read has ever been applied), `DISPUTED` (ticked, a complete chain read says it is not
   unlocked) and `MISSING`.
2. **A dispute is shown, never erased.** The node may be behind, or the tick may be a mistake;
   the code cannot tell which. The row stays, labelled as unconfirmed, with an action to drop the
   tick. A disputed collection counts as open in the missing list, so hiding it would hide the
   disagreement as well.
3. **A chain unlock needs no tick.** It updates silently and wins from then on.
4. **Only a complete, valid read is applied.** A failed, empty-because-it-failed or partial
   response is not an empty set: passing `∅` would turn every tick into a dispute. The caller
   passes `null` until a real read has landed. This is the same stance as the roster, where a
   failed sync must not blank the data (HANDOFF.md, decision 2).
5. **Offline shows the stored state with "updated N ago"**, using the indicator the roster
   already has.
6. **The sheet and the names ship in the bundle**, generated once, so the section works offline.
   The source and its commit are recorded next to the file, so a drift from the live sheets is
   visible.
7. **Whose collection: the player marked as "me".** The avatar address is stored with that
   choice, locally and then on the backend; it is **not** a field of `Player`, so the roster's
   sync rules (ADR-0035, ADR-0036) are untouched.

**Verified against Heimdall, 2026-10-01** (`Xyrerris`, avatar
`0x1023d8f22c6f5a8701e56a95e18fb2dbe436b41f`, with `heimdall-rpc-1.nine-chronicles.com` and
`heimdall6.9capi.com` answering identically):

- **The game code is the start of the avatar address.** `#1023` is `0x1023…`. It is a 4-hex
  prefix, so it narrows a search but is not a key.
- **The unlocked collections are readable from a plain node, with no key.** Root query
  `state(address: <avatar>, accountAddress: "0x…1f")` returns Bencodex as hex; decoded it is a
  list of integer ids (`lli1ei2e…ee`). It gave **442** ids for this avatar, every one present in
  the 942-row sheet — the same 442 as `docs/research/nc-cp/fixture.ts`. 500 collections are
  missing; 423 of them need a single item. An avatar with no state answers `null`, and that must
  be told apart from a failed request (decision 4).
- **From an agent address, its avatars are listed:** `stateQuery.agent(address).avatarStates
{ address name level }` returned three avatars, `Xyrerris` among them.
- **Mimir answers the same question as JSON.** `https://mimir.nine-chronicles.dev/heimdall/graphql/`
  (Odin beside it) is Planetarium's indexer: chain state in MongoDB behind GraphQL, no key.
  `collection(address) { ids }` returned the same **442** ids as the node's raw state, with no
  Bencodex to decode. It can lag the chain (`metadata(collectionName) { latestBlockIndex }` says
  by how much), so the node's raw state, read by `parseUnlockedCollectionIds`, stays as the
  fallback and as the cross-check.
- **There is still no way to go from a name to an address.** Neither Mimir (`avatar(address)`
  only; the CP rankings take `skip`/`take` and no filter, and give no total) nor the node nor
  9CAPI has such a query, and scanning a ranking page by page is not something a phone should do.
  Resolving by planet + name + code therefore needs a source that has not been found; until then
  **the address is entered by hand**, validated by reading `avatar(address).name` (Mimir or the
  node) and showing that name for confirmation. That check also catches a mistyped address and a
  wrong planet.
- **Mimir serves the game's sheets**: `sheet(sheetName) { csv }`, 118 sheets, among them
  `CollectionSheet`, `EquipmentItemSheet`, `MaterialItemSheet`, `CostumeItemSheet` and
  `ConsumableItemSheet`. The item sheets carry a `_name` column, which is where the names are, so
  the bundled copy of the sheet (decision 6) can be refreshed from the chain instead of from
  GitHub.
- **English item names: 242 of the 424 items.** The `_name` column is the on-chain value and is
  not always English: **110** of the 424 are Korean (49 equipment, 48 consumables, 11 costumes, 2
  materials) and **72** are in no item sheet at all (families 107, 106, 104, 103, 101, 800, 499,
  401…). `getcraftlist` adds nothing beyond the sheets. Item names for the client UI live in the
  game client's localisation files, whose path has not been found, so those 182 items still show
  family and id, or the Korean name marked as such, until it is. `800120`, the item the most open
  collections need, is among the unnamed.

**Built (2026-10-01): the avatar address beside "me".**

- **Backend:** `accounts.viewer_avatar_planet` and `viewer_avatar_address` (migration `0002`,
  additive, nullable); `PUT` and `GET /v1/me/avatar`. The address is `0x` and 40 hex digits and
  is stored lower-cased; the planet is `odin`, `heimdall` or `thor`. A `PUT` before the account
  has a viewer is a 404, and `PUT /v1/me/viewer` with a **different** player clears the avatar,
  because the address belongs to the previous viewer. It is on the account, not on `players`, so
  the roster's sync rules (ADR-0035, ADR-0036) did not change.
- **Client:** `ViewerAvatar` and `normaliseAvatarAddress` in `core/model`; a preference with a
  _pending_ flag, shaped like `pendingViewerId`; `RosterSink.setViewerAvatar`. The repository
  sends it **last in a sync**, once the viewer upstream is the one it belongs to; a refusal keeps
  it pending and fails the sync, and an address typed while the request was in flight is not
  marked as sent. It is dropped wherever the viewer changes: choosing someone else, a pull that
  shows another device chose differently (a local row adopted under a server id is still the same
  viewer), removing the viewer, and a restore.
- **Screen:** `features/viewerAvatar`, rendered by `/me` beside the backup; it shows nothing until
  somebody is "you". The route composes it, as it does the backup (ARCHITECTURE.md §4).
- **Not built yet:** a second device does not learn the avatar from the server (there is no pull
  of it), and there is no way to remove an avatar, only to replace it. (The address used to be
  checked for shape only; see "Built (2026-10-01): reading the chain" below.)

**Built (2026-10-01): reading the chain.**

- **Ports in `core/common`, implementations in `core/network`.** `CollectionSource.readUnlocked`
  and `AvatarSource.readAvatar`, each over Mimir and over a plain node, each behind a
  `Fallback…Source` that tries them in order (`firstUseful`). A read is complete or a failure; `ok(null)`
  is "the chain has nothing at this address". A failure falls through to the next source and so does
  `ok(null)` — Mimir can lag, so its "nothing" may only mean "newer than my index" — and `ok(null)`
  comes out only when **every** source said it. One said null and another failed is the failure.
- **A GraphQL failure is HTTP 200.** Observed on both services: a missing document, a bad address and a
  resolver exception all answer 200 with `errors`. Mimir's "nothing there" is `errors[0]` starting
  "Document not found" on `path: ["collection"]` (or `["avatar"]`); the node's is `avatar: null` plus a
  NULL_REFERENCE per selected field under `["stateQuery","avatar"]`. Both are matched on the path, so
  another failure is not read as "no such avatar".
- **Thor has no endpoint.** Mimir answers 404 on `/thor/` and `thor-rpc-1` answered 502, so a read on
  Thor is a `FAILED` and the address can still be saved unchecked.
- **The address is confirmed when it is saved.** The avatar block asks `AvatarSource` and shows
  "Xyrerris · level 494 — is this you?"; nothing is stored until the user says yes. No avatar there, or
  a lookup that did not happen, are different sentences, and only the second offers "save without
  checking". An answer that arrives after the address was edited is dropped.
- **The tracker's store** (`collection_ticks`, `collection_reads`, migration `0006`; `SCHEMA_VERSION` 7).
  Both are keyed by planet and avatar address, so choosing another avatar never has to clear anything.
  A read replaces the stored one whole, and a failed or "nothing there" answer leaves the last good one
  alone (decision 4). A stored read whose ids do not parse is no read at all.

**Built (2026-10-01): the screen, on placeholder data.**

- **Reconciliation is pure** (`core/collection/reconciliation.ts`): rows with what can be ticked or
  dropped, counts per state, `filterRows`, a stable `sortRows` by items needed, and the hunt grouped
  by item kind. A chain-unlocked id the sheet does not contain is **returned, not dropped**
  (`unknownUnlockedIds`) — it is how the screen tells the user their progress is a lower bound.
- **No inventory, so no "items left".** The app tracks collections, not what the user owns, so a
  row's size is how many distinct items it asks for. For the 716 one-item collections that is "one
  away"; for the others it is the size of the hunt, not what is left of it.
- **No sort by bonus value.** HP, ATK and DEF are different units, and `Add` and `Percentage` are
  different scales (a `Percentage` value is in percentage points — see "Built (2026-10-14): reward
  filter" — so `2` is 2 %, but it still does not rank against a flat amount), so a single
  ranking would be arbitrary. It is only meaningful within one stat, and waits for a design.
- **A route, `/collection`, beside the roster**, and an `Arena | Collection` switcher
  (`features/sectionTabs`) that both routes render. It uses `replace`, so flipping between the two
  builds no history. The roster takes it as an optional prop because a feature may not import
  another. This is a switcher on a Stack, **not** tab navigation: the app has no tab bar, and
  adding one would be a navigation change of its own.
- **The sheet is a prop.** The route parses `SAMPLE_SHEET_CSV` (six invented collections in lib9c's
  column layout) and passes `sampleData`, so the screen says "Sample data" until the real sheet is
  bundled. Swapping it changes `src/app/collection.tsx` and nothing under it.
- **Opening the tab reads the chain once**; a failure leaves the last read on screen with its age,
  and pull-to-refresh and RETRY read again. `ArenaData.collections` is optional and the screen
  throws without it, so a build that forgot to wire it fails loudly rather than showing a tracker
  that cannot save.
- **Not built yet:** the "hunting" and "ignore" marks (nowhere to store them), item names, collection
  names, and the real sheet.

**Correction to decision 6 — where the sheet comes from.** Mimir's `sheet("CollectionSheet")` is **not**
current. Measured against the avatar above on 2026-10-01 (444 unlocked ids):

| Sheet                                       | Rows | Unlocked ids it contains |
| ------------------------------------------- | ---- | ------------------------ |
| Mimir `sheet()`, Heimdall and Odin          | 822  | 420                      |
| The installed client (`resources.assets`)   | 882  | 440                      |
| lib9c, `Lib9c/TableCSV/CollectionSheet.csv` | 942  | 444                      |

Only lib9c's covers every unlocked collection. The bundle is therefore generated from lib9c, not from
Mimir, and the source and commit are recorded beside it as decision 6 already says. A collection the
chain unlocked and the bundle does not know is something the screen must not drop silently.

**Where item names are, and what is still open.** The Windows client carries its localisation under
`StreamingAssets/Localization/`: `item_name.csv` (`ITEM_NAME_<id>`, one column per language) and
`collection.csv` (`COLLECTION_NAME_<id>`, the collections' own names). Of the **424** items the 942
collections need: **210** have an English name there, **89** more have an English `_name` in the chain's
item sheets (developer-written, with typos such as "Saphire DUst"), **55** have only a Korean one and **70**
have none — mostly equipment 107xxxxx and 106xxxxx, and family 800, which includes `800120`. 772 of the 942
collections have every item named in English. **Open for the owner: licence.** lib9c is GPL-3.0 and the
client repository, where those CSVs live, is AGPL-3.0. Shipping either in a distributed app is a decision
about obligations, not a build step, so the bundle and the names are not generated until it is made.

**Built (2026-10-14): the missing equipment, by name, level, element and skill.** Asked for by the
owner: for an avatar, the list of equipment its open collections still need, each with a name, a
level (`+0`, `+4`…), an element and — "if it is easy" — how many collections it helps.

- **Where each field is.** `CollectionSheet` has the item id, `count`, `level` and `skill` (lib9c's
  `SkillContains`: the piece must carry a skill when TRUE, none when FALSE) and no name or element.
  The name, the element and the kind are columns of the chain's `EquipmentItemSheet` (`_name`,
  `elemental_type`, `item_sub_type`), and the element belongs to the **id** (`10111000` is the Fire
  Long Sword), so the join is id → equipment, plus the level and the flag from the collection.
- **A piece is `(id, level, skill)`**, not an id: a `Long Sword +0` and a `Long Sword +4` are different
  things to go and get, and so are one with a skill and one without. "Helps N" is the number of open
  collections that ask for exactly that piece (`missingEquipment`, `core/collection/equipmentCatalog.ts`).
  On 2026-10-14 the test avatar had 458 of 942 unlocked and 422 distinct pieces still open.
- **The sheets are fetched, not bundled.** `SheetSource` (a port in `core/common`) is implemented by
  `GameSheetSource`: the collection sheet as text from lib9c on GitHub (`Lib9c/TableCSV/CollectionSheet.csv`,
  `development`), the equipment sheet from Mimir. Both or a failure. `createSheetLibrary` in `core/data`
  keeps a success for the run and does not keep a failure, so the screen's retry asks again. The route
  no longer hands the screen a sheet: `CollectionScreen` loads it (`useGameSheets`), shows "loading" or a
  failure with a retry, then the tracker. A `sheet` prop still works and means "exactly this list, bare
  ids", which is what the screen tests use. Fetching at run time is not shipping a copy, so it does not
  settle the licence question above for a bundled one; it sidesteps it.
- **A blank level or skill is 0 and FALSE.** The real lib9c sheet has 433 requirements with a blank
  `level` (the first is a material, `201000`); lib9c's own parser reads it as 0, and so does ours now. Found
  by reading the live sheet, not by the tests, which had only the invented one — a reason to keep the
  live check in mind when the sheet changes.
- **Known gaps.** In memory only: a cold start offline has no sheet and says so. The `development` branch
  can be ahead of what the chain runs, so an id the chain unlocked and the sheet lacks is still returned,
  not dropped (`unknownUnlockedIds`), and the reverse — a collection in the sheet that is not live — is not
  detected. Twelve equipment names are Korean (the chain's `_name` is not always English).
  Equipment is the whole list: 217 requirement slots of the open collections are costumes and materials.

**Built (2026-10-14): reward filter, and `%` for a percentage bonus.**

- **Filter by the stats a collection rewards**, in both views. The choices are the stats found in the
  sheet (`rewardStats`, in the game's order HP, ATK, DEF, SPD, HIT, CDMG, CRI), so one lib9c adds appears
  without a change. Selected stats combine with **AND**: `ATK` + `HIT` keeps the collections that give
  both, and any others besides (`filterByRewardStats`). A flat and a percentage bonus of one stat are the
  same stat to the filter. It narrows the items view too, which then lists what the remaining
  collections still need; the progress numbers in the header stay those of the whole sheet. It
  composes with the status filter (OPEN, UNLOCKED…), which belongs to the collections view alone.
- **`%`, not "(percentage)".** lib9c's `StatModifier` applies a `Percentage` value as
  `value * Value / 100` and prints it with a `%` (`ToString`), so the value is in percentage points and
  `HP,Percentage,2` is `HP +2%`. The earlier wording existed only because the unit had not been
  checked. A percentage still cannot be ranked against a flat amount, so sorting by bonus stays open.

**Next: buying the missing pieces (2026-10-15). Step 1 built: the market source.** A button per
collection opens a sheet listing what is on sale for its pieces; a multi-item collection lets the
person choose the piece. Buying comes after, and not from this step.

- **The source is Planetarium's market service, not Mimir and not a backend of ours.** The route is
  `https://b.9capi.com/marketProvider{Odin,Heimdall}/Market/products/items/{itemSubType}?itemIds={id}`:
  the **sub type is the path and the item id is a filter**. An earlier probe of this decision
  (`api.9capi.com`, the id in the path) answered empty and was wrongly read as "9CAPI is down";
  it was the wrong route. Mimir's `products` was measured and rejected: no filter by item id, more
  than half of its pages of 100 failed with deserialization errors, and a full read of the market
  took minutes. NC-Market (a sibling project, not modified) had already found the route and its
  traps, and its README is the reference for them.
- **A scan is of one item, complete, with a running count** (`MarketSource.scanItem`,
  `MarketServiceSource`). Level and skill are not filters of the service, so they are decided on
  what comes back; a skill means `skillModels` is not empty, which is lib9c's `SkillContains`.
  Measured on Heimdall: 84 listings in 1 page (~1.6 s), 1,358 in 2 (~3 s), 4,646 in 5 (~8 s) for the
  commonest weapon. The service gives no total, so progress is a count, never a fraction.
- **Complete or failed, never partial.** A page that does not parse, a listing of _another_ item
  (the service ignored the filter: `itemIds[]=1` answers 200 with the whole sub type), a scan that
  ran out of pages, and a stopped scan are failures. Only 5xx and 429 are retried (three tries);
  an unreachable service is `OFFLINE` at once and left to the person's retry.
- **Order is `cp_desc`, with de-duplication by `productId`.** An order with many ties (`price`)
  shuffles between requests, so pages overlap and listings are skipped (502 repeats of 4,228 with
  `price`, 84 of 4,646 with `cp_desc`). Pages of 1,000; a pause of 250 ms between them.
- **What the market does not have.** Aura (sub type 19) and Grimoire (20) answered nothing for any
  item tried: the sheet will say "not sold on the market" for them rather than scan. Thor is not in
  the registry, so it has no market source and answers `FAILED`.
- **Step 2 built: matching and routing** (`core/collection/marketMatch.ts`). A listing satisfies a
  requirement when the item id, the level and the skill state agree (lib9c's `Requirement.Validate`;
  the element is part of the id), cheapest first with combat point and listing id as tie-breakers.
  `marketRouteFor` maps the catalog's sub type to the route number (Weapon 6, Armor 7, Belt 8,
  Necklace 9, Ring 10) and answers `not-sold` for Aura and Grimoire and `unknown` for what the
  catalog lacks. Of the sheet's 1,381 requirement slots on 2026-10-15: 704 have a route, 152 are
  `not-sold`, 525 are `unknown` (costumes and materials, the next step after this one). Checked
  against the live market: collection 1's Long Sword +0 with a skill has 368 matching listings among
  4,646, from 1 NCG.
- **Step 3 built: the cache** (`core/data/marketLibrary.ts`, `ArenaData.market`). A complete scan is
  kept for 60 s with when it was read; a failure and a stopped scan are not kept, so a retry asks
  again. Two askers of one item share one scan, and a late one is told how far it already is. Each
  asker leaves with its own `AbortSignal`; the last one leaving stops the scan, so a sheet closed
  halfway through eight seconds of pages stops reading them. In memory only, because a price kept
  for the night is wrong. Live: two simultaneous asks for the same 1,358-listing item made one scan
  (4.1 s) and a third ask answered from memory in 0 ms.
- **Step 4 built: the button and the sheet** (`features/collection`: `MarketSheet`,
  `useMarketPieces`, `marketUiState`). Every open collection that has at least one piece with a
  market gets a `FIND ON MARKET` button; one whose pieces are all Aura or Grimoire says "Not sold on
  the market" instead; an unlocked one, or one on a sheet without names, gets neither. The button
  opens a bottom sheet: the collection's pieces as chips (when there are several) with how many
  listings each has, then the chosen piece's cheapest offers — price in NCG, combat point, a short
  seller — capped at 50 with the total said. The first piece is read at once and the others one
  after another in the background, so a public service is never asked for six scans together;
  choosing a piece that has not had its turn starts it now. Progress is a count ("1,000 listings
  read"), never a bar; a failure has a retry; the sheet says the prices are what is **asked** and
  how long ago they were read. Closing the sheet stops the scans nobody else waits for. Costumes
  and materials in a collection are counted ("cannot be searched yet"), not hidden. No dimming
  scrim, because the design system has no overlay colour and a raw one is not allowed outside it.
  Nothing buys yet.
- **A hole found while testing it: `.test.ts` files under `features/` never ran.** The node project's
  `testMatch` listed `src/core` alone, against its own comment that the extension is the split, so
  `collectionUiState.test.ts` (and the first tests of this sheet) matched no project. It had a stale
  expectation, `Updated 10m ago` against the `10 min ago` that `timeSince` writes, which nobody saw
  fail because nothing ran it. The project now matches `core`, `features` and `app`;
  `scripts/check-test-projects.mjs` has a probe for each, and the probe was mutation-checked: with
  the old pattern the `features` and `app` rows fail with "matched no project and never ran".
- **Still open:** buying (see the signing note below); costumes and materials in the sheet, which
  is the next-step note further down; a market for Thor, which the planet registry does not list.
  The listing already carries what a purchase needs to find it again
  (`productId`, sub type, item id, seller), because the service has no lookup by product. Signing
  a purchase needs a key held by the process, which NC-Market does in a server-side bot; whether a
  phone app does it, hands off to something that does, or only lists, is decided separately.

**Built (2026-10-21): buying a selection — the cart, step 2b.** The offers view's bar has BUY THE SELECTION,
which opens a sheet that lists exactly what will be bought and runs it. The decisions that matter:

- **A batch is N purchases, not one bigger one.** Each piece is its own transaction through the same
  `runPurchase` and `awaitPurchase` as a single purchase, so every guarantee of step D holds per piece: the
  rules, the record written first, the signature, "doubt keeps the offer blocked". One transaction with
  several products was considered and rejected: one piece sold meanwhile would very likely fail them all,
  and the lib9c behaviour for that is not verified. N transactions cost more Mead and are slower, and are
  predictable.
- **One at a time, each settled before the next.** The next piece is not begun until the chain has decided
  the one before (so the node's next nonce is right, and the balance handed to each piece is what the earlier
  ones left). In a dry run there is nothing to wait for.
- **It stops at doubt.** A piece sold meanwhile, whose price moved, already in the record, the buyer's own or
  over the per-purchase limit moves no money and is skipped. Anything else — a chain failure, a send with no
  verdict, a node that said no, a signature that failed, a balance or account problem — ends the batch there
  and the pieces after it are **not attempted** (`core/common/purchaseBatch`, `continuesAfter`).
- **A ceiling on the whole batch, and none means no batch.** A new setting, apart from the limit per
  purchase (`pref.purchaseBatchLimit`, set on the You tab). `checkBatch` refuses before anything is written
  if there is no ceiling, the total is above it, the balance is unknown or below the total, an offer is
  twice in it, or a piece is not single equipment.
- **Only single equipment, for now.** _(Superseded by ADR-0053: food, costumes and titles too.)_ `toPurchaseOffer` covers the five equipment sub types with quantity 1.
  Costumes, materials and food are lots/fungibles whose `buy_product3` layout has never been checked against
  the chain, and the real purchase made on 2026-10-20 was a piece of equipment. Offers that are not single
  equipment are left out of the batch, whole, and the sheet says how many.
- **The key is held for the length of the batch** (it signs every piece) and cleared in a `finally`; the
  passphrase is typed once, at the confirmation, and never stored. The balance is read when the batch starts,
  not taken from the bar.
- **Purchases not settled are visible and clearable** on the You tab. A live purchase whose end is not known
  blocks its offer; before this there was no way out from the app. Clearing one marks it `failed` with a note
  saying it was cleared by hand after checking the inventory and the balance — the person's word, which the
  app cannot verify — and it only touches an unsettled live purchase.
- **Tested with the flag off.** `LIVE_SENDING_BUILT` is still `false` and the suites run that way: the live
  sheet is exercised in `BatchSheet.live.test.tsx` the way `PurchaseCard.live.test.tsx` does, by replacing
  `resolveMode` in that file, with a fake sender. **The batch has never been run live against the real
  chain.** The first one should be two cheap pieces, a low batch limit, by the owner.

**Built (2026-10-20): an Offers view with a total, and the first real purchase is done.**

- **The real purchase was made (owner, 2026-10-20).** One piece was bought through the app with the send
  switched on, on the owner's machine: the item arrived and the NCG deducted was the price shown. That settles
  what the entry below left open — the chain accepts this signature (DER, low-S) and this `buy_product3`
  layout. It does **not** change what the repository ships: `LIVE_SENDING_BUILT` is still `false` in the
  committed code, and the tests keep running with it `false` (the build with the switch on was local and was
  not committed). Turning it on in a release remains a one-line, deliberate change of the owner's. Still not
  seen: the shape of a `FAILURE` for an offer sold meanwhile, and a lot of several units.
- **Food has a market route.** Sub type 0 answered with real listings (checked live); `marketItemsUrl` refused
  it (`<= 0`), so every food piece read as "the market could not be read". The guard is now `< 0`.
- **Offers view** (`OFFERS`, third tab of the collections screen). For the open collections the filters leave,
  the pieces still missing (`missingPieces`: what the open collections ask for in all, less what the bag holds,
  one copy per collection) and, for each, the cheapest offer (`bestOffers`, `core/collection`). Order: total
  price, then the **requirement's** level descending (a collection accepts one exact level, so a listing of
  another level is never an offer — "highest level" can only mean the required one), then combat point.
  **It reads only when asked** (FIND OFFERS), three scans at a time: measured on 2026-10-20, 273 distinct
  items across the 942 collections of the sheet, and three in parallel were four to five times faster than
  one after another with no failure. The buyer's own listings are left out.
- **Counted pieces are priced.** The 2026-10-15 entry declined to price "N units" from several lots because a
  greedy answer would be wrong without showing it. `cheapestLots` is the exact answer instead: a knapsack in
  whole hundredths over the 40 cheapest lots by unit price and the 40 cheapest by total price, which may
  overshoot the count when that is cheaper. Each lot is still its own purchase, reviewed on its own card.
- **Selection and total (step 2a of the cart).** Each offer has a SELECT toggle; the bar under the list adds the
  asking prices in whole hundredths and sets them against the account's NCG (`useNcgBalance`, shared with the
  purchase card). A balance that cannot be read is never "short". The selection is held in memory only —
  prices age in a minute — and **nothing is bought from the bar**: an offer is still bought on its own card,
  which re-reads it. Buying a selection (2b) waits on: a cap on the total, one passphrase for the batch, a
  record per purchase, and a way to see and clear the purchase record.

**Built (2026-10-16): the send, step D of buying — switched off.** A signed purchase can now be staged
(`TransactionSender`, `runPurchase`'s live branch) and watched to its end (`awaitPurchase`); the card has a
confirmation that names the price, and the wallet block a switch with its own confirmation. The decisions that
matter: the sender is a **separate port** from the one that cannot send; the record is written **before** the
key is touched and moves `sent` → `confirmed`/`failed`; **doubt never frees an offer** (no answer to the send, an id
the node stops knowing, a wait that times out all stay `sent`, because freeing one on a guess is how a piece is
bought twice); a refusal by the node, or a failure the chain reports, does. Everything is verified with fakes; the
real `stageTransaction` was never called. **`LIVE_SENDING_BUILT` stays `false`** — the one switch to real
sending is the owner's, by hand (the assistant's attempt to flip it was refused by the permission layer, and was not
retried). See HANDOFF-market.md, step D. _Update 2026-10-20: the owner has since made a real purchase with it on
(see the entry above); the committed value stays `false`._

**Built (2026-10-16): a purchase up to the signature, step C of buying.** `dryRunPurchase` builds the
`buy_product3` action, has a public node assemble the transaction, verifies it field by field before signing,
signs, and stops. It was run against Heimdall with a throwaway key; the node's unsigned transaction passed every
check and Node's own crypto verified the signature. The port it uses (`TransactionSource`) has **no method that
sends**, so a dry run cannot send by mistake. Not proven: that the chain accepts the signature and the action
layout (the node has no validate call; only a send tests that), which is why step D is the owner's, with a few
NCG. New code: `core/common/{bencodex,transaction,transactionSource,purchaseDryRun}.ts`,
`core/network/nodeTransactionSource.ts`. See HANDOFF-market.md, step C.

**Built (2026-10-16): the keystore, step B of buying.** The owner can paste a Nine Chronicles keystore on
`/me`, test its passphrase and see whether the key inside is the account of the avatar they play. Nothing
signs or sends. The module is `core/common/keystore.ts` (Web3 Secret Storage v3 over `@noble/*`, verified against
the spec's own vectors), the storage is the MMKV preferences, the screen is `features/keystore`. The passphrase
is never stored and the key is cleared as soon as its address is read. Open: `allowBackup` is on, a file picker
and secure storage are the upgrades, and the KDF has not been timed on a device. See HANDOFF-market.md, step B.

**Built (2026-10-15): costumes and materials in the market sheet.** The owner ran the equipment sheet
on a device and asked for this next ("point 3"). Probed against Heimdall before any code:

- Costumes (`FullCostume`) answer at route 1, titles at 18, food at 0, equipment material at 11, hourglass
  at 15 and AP stone at 16. `FoodMaterial` and `NormalMaterial` answered on no route tried, so they stay
  `unknown` and are counted, not called "not sold" on one probe. `fungibleAssetValueProducts` was empty on
  every call; nothing reads it.
- A material or food listing is a **lot**: `quantity` and `unitPrice` come with `price` (the whole lot, what a
  buyer pays). Equipment and costumes are single (`quantity` 1). So `MarketListing` gained both, required, and
  lots are ordered and shown by **unit price**, with the lot's total in the detail line. The sheet shows
  "needs N" for a counted piece.
- The sheet's `skill` flag is FALSE for every non-equipment slot, and the `level` blank, so the existing
  match (same id, level and skill state) needs no special case. Counts run from 1 to 100,000 (e.g. 20,
  100, 1,000): the sheet does not try to price "N units" from several lots, because the cheapest way to
  reach a count from lots is a packing problem and a greedy answer would be wrong in a way nothing shows.
- The three extra sheets come in the **same** Mimir request as the equipment one (aliased), and the read is
  all four or none. `CostumeItemSheet` has `_item_sub_type,…` rows that describe columns; they have no numeric
  id and are skipped. A material's `_name` can be Korean; it is shown as it is.
- Done in `core/collection/otherItems.ts` (a separate catalog, so "is this equipment" in `requirementUi` keeps
  its meaning) and `marketRouteFor(requirement, catalog, others)`.
- **Still open:** the items view still lists equipment only (a costume or material there is the
  "N slots not in this list" count); a name for the ~70 ids in no sheet; pricing a count across lots.

**Consequences.** `core/collection` is a new element in `eslint.config.js` that depends on
`core-common` only, with two probes in `scripts/check-boundaries.mjs`. `core/network` may now read it
too — the node's state is Bencodex hex and the decoder is already there — with a probe each way. The parser throws on a row
it cannot read instead of skipping it, because a shorter list reads as more progress than there
is. A backend change (an address column and its migration) will deploy on push to the backend
branch (HANDOFF.md, Operational) and is deliberately left out of the spike.

## ADR-0045 — Chain nodes come in ordered lists, and the app falls over between them

**Status:** built, 2026-10-21 (`feat/node-failover`). Part 1 is the ordered lists with fallback; part 2
reads the list at start-up (see "Built: part 2" at the end, which settles the open questions of
"Next step").

**Context.** Every plain-node read and the transaction sender went to one URL per planet,
`heimdall-rpc-1.nine-chronicles.com`. On 2026-10-21 it timed out and then answered `502 Bad Gateway`
while the official client worked: the collection screen showed "Your inventory could not be read
right now" (a non-2xx is `FAILED`, not `OFFLINE`). The client does not have one node. Its log
(`%APPDATA%\Nine Chronicles\logs\main.log`) shows it reading the **planet registry**
(`https://planets.nine-chronicles.com/planets/`), picking a node by round-trip time among 18 clients,
and landing on `heimdall6.9capi.com` (170 ms). Measured the same day with the inventory query for
the owner's avatar: `heimdall6.9capi.com` 200 in 0.4 s (296 kB), `heimdall-rpc-1` timeout, then 502.
The registry lists, per planet, `headless.gql` (nodes), `mimir.gql`, `market.rest`, `arena.gql` and
more. For Heimdall `headless.gql` is `heimdall6.9capi.com` alone; for Odin it is `odin-rpc-1`,
`odin5.9capi.com`, `odin6.9capi.com`.

**Decision (part 1, built).**

1. `NODE_ENDPOINTS` is `Partial<Record<Planet, string | readonly string[]>>` (`NodeEndpoints`): a
   planet has a node or **an ordered list** of them. The default is the registry's `headless.gql`
   order as read on 2026-10-21. `heimdall-rpc-1` is no longer in it.
2. `postGraphql` takes one URL or a list and tries them **in order**. Only a **transport** failure
   moves on: unreachable, out of time, a non-2xx, a body that is not GraphQL. A GraphQL `errors`
   array is the query's own answer and is returned as it is — another node would say the same.
   When every node fails, the **last** failure is returned.
3. With more than one node each attempt has a **10 s** deadline (`FAILOVER_TIMEOUT_MS`) instead of
   20 s, so a dead node costs seconds. A single endpoint keeps the 20 s.
4. Every source behind `NODE_ENDPOINTS` gets this — avatar, inventory, balance, collection,
   transaction reads and the sender. For the sender a retry on the next node re-posts the **same
   signed transaction**, whose hash is its identity, so it cannot buy twice.
5. Thor still has no entry: the registry gives it nothing this app has verified.
6. No ordering by speed yet. The client measures round-trip time; here the order is the registry's.

**Next step (part 2, as designed before it was built): read the registry at start-up.** The list above is a snapshot, so a
change on Planetarium's side (a node retired, one added) still needs a release. To remove that:

- **A `PlanetRegistrySource` in `core/network`**: `GET https://planets.nine-chronicles.com/planets/`
  through `HttpClient`, parsed with Zod (`name`, `rpcEndpoints['headless.gql']`; the other keys are
  ignored). A planet whose list is missing, empty or not `https://` URLs is **dropped**, not
  half-used. The result is a `NodeEndpoints`. Planets are matched by `name` (`odin`, `heimdall`),
  never by position.
- **A cache in `core/prefs`** (MMKV): the last good registry answer and when it was read. The
  boundaries decide the split: `core/network` may not import `core/prefs`, and only `core/data`
  knows both, so **`core/data` owns the refresh and the cache** and hands the sources a provider.
- **The sources read a provider, not a constant.** They already read `this.endpoints[planet]` on every
  call, so the change is the constructor taking `() => NodeEndpoints` (tests keep passing a plain
  object through a one-line adapter). Resolution order per call: fresh registry answer, else cached
  answer, else the static `NODE_ENDPOINTS`. **The static list stays**: it is what a cold start with
  no network, and a registry that is down, fall back to.
- **When:** one non-blocking refresh at start-up, not awaited by any screen. A cached answer younger
  than a day is not refetched. Nothing waits on it: the first read of the session uses whatever
  the provider has at that moment.
- **Merge, don't replace:** the registry's nodes first, in its order, then any node of the static list
  that it did not mention, so a registry that shrinks to one dead node does not leave the app with
  nothing.
- **Open, for the owner:** (a) whether to order by measured round-trip time as the client does (a
  probe per start-up, and a place to keep the winner) or keep the registry order; (b) whether the
  Mimir endpoint (`mimir.gql`) and the market (`market.rest`) should come from the same answer —
  the market URL already equals the registry's, Mimir's differs (`mimir.nine-chronicles.dev` here,
  `heimdall-mimir.9c.gg` in the client, 0.7 s against 2.2 s); (c) whether Thor is added once the
  registry names a node for it that has been probed.
- **Tests to write with it:** a registry answer that is malformed, empty for one planet, or has an
  unknown planet; the cache used when the fetch fails; the static list used when both are missing;
  a probe in `scripts/check-boundaries.mjs` if `core/network` ever needs to reach prefs (it should
  not).

**Built: part 2 (2026-10-21).** The owner decided the three open questions: order by **measured latency**
as the client does; take **Mimir and the market from the registry** too; **no Thor** for now.

- `core/network/planetRegistry.ts`: `PlanetRegistrySource` (GET, 8 s) and `parsePlanetRegistry`. It reads
  `headless.gql`, `mimir.gql` and `market.rest` of **`odin` and `heimdall` only** (`SERVED_PLANETS`: Thor is
  left out even if the registry grows an entry for it — add it there once it has been probed). A URL must be
  `https` (the registry lists an `http` world-boss service). An entry that does not parse, or a planet with no
  node, is dropped on its own. The cache (`encodeRegistryCache`/`decodeRegistryCache`) is
  `{ version: 1, readAt, registry }`; any other shape is a miss.
- `core/network/nodeRanking.ts`: `rankByLatency` probes every candidate **together** with `{ __typename }`
  (4 s deadline each) and orders them fastest first. A node that does not answer is **kept, last**, in its
  given order. The ranking is **not** cached: latency is a fact about this network now.
- `core/network/endpointBook.ts`: `EndpointBook` holds the built-in lists, the registry layer and the
  ranking, and hands the sources `nodes`, `mimir` and `market` tables whose entries are **read live** (getters),
  so no source changed shape and none is rebuilt when a list changes. Candidates are the registry's, in its
  order, then the built-in ones it did not mention. The market is the first candidate only: a scan is paged
  against one host, and the registry gives one.
- `core/data/endpointRefresh.ts`: `loadCached()` applies the cached registry synchronously at module load;
  `refresh()` (called once from `_layout` after boot, never awaited) reads the registry if the cache is more
  than a day old, absent or dated in the future, keeps it in preferences (`pref.endpointRegistry`), then ranks
  nodes and Mimir for each planet. It cannot throw: a failure leaves the list as it was. Outcome: `FETCHED`,
  `CACHED` or `BUILT_IN`.
- Every source behind a table now takes `GraphqlEndpoints` (Mimir sources and the item-sheet source included),
  so Mimir fails over too. `NODE_ENDPOINTS`, `MIMIR_ENDPOINTS` and `MARKET_SERVICE_ENDPOINTS` stay as the
  built-in lists — what a cold start with no network and no cache uses.
- Checked live the same day: the registry parses to the two planets above; for Heimdall the ranking puts
  `heimdall6.9capi.com` first and `heimdall-mimir.9c.gg` before `mimir.nine-chronicles.dev` (0.7 s against
  2.2 s earlier).
- **Not done:** the built-in market and Mimir URLs are still the old ones, used only behind the registry's;
  the background task (`backgroundSync`) loads the cache but never refreshes it; there is no UI that says
  which node answered. None of those blocked anything.

**Consequences.** One dead node no longer takes the inventory, the balance, the avatar lookup and
the sender down together. The default list is data that goes stale; part 2 exists to stop
that being a release.

## ADR-0046 — Offers can be raised: a few levels under the target, judged against the standard price

**Status.** Accepted (2026-10-27).

**Context.** A collection accepts one exact level, so a Legend +9 piece was only ever an offer
when something was listed at +9. A +8 at a good price, raised for the NCG the game charges, is
often cheaper, and nothing told the owner whether a listed +9 was fair.

**Decision.**

- **The cost is lib9c's.** `EnhancementCostSheetV3.csv` gives a cumulative `cost` in NCG per slot,
  grade and level; the step from +A to +B is `cost[B] - cost[A]` (the amount `ItemEnhancement`
  charges). Legend (grade 5): +4 20, +5 40, +9 640, +10 1280, doubling after. Grades 1-4 are
  half of that; grades 6-8 use a much lower scale up to +30/+40 (grade 6 differs by slot). It is
  **fetched** with the collection sheet (`GameSheetSource`), never bundled (GPL, as ADR-0044), and
  its failure does not fail the read: without it the offers view is what it was.
- **Raisable offers.** With the costs, a single piece (quantity 1) of the same item and skill
  state, any levels under the requirement (ADR-0049 removed the gap of 3), is an offer priced at the listing
  plus the upgrade and sorted by that total. `Offer.price` stays what the purchase pays; the
  upgrade is `upgradeNcg`, the sum `total`, so the batch ceiling and the balance check never count
  NCG that is spent later in the game.
- **Verdict.** Every offer is set against the standard price of its level (the cumulative cost
  from +0): `good` at or under it, `fair` up to 130%, `dear` beyond. Where the standard price is 0
  (+1 to +3) there is no verdict. `dear` offers leave `offers` for `overpriced`; the view says how
  many there are and shows them at the end on request.

**Not priced.** The materials an upgrade takes (hammers or equipment, by the sheet's `exp`) are not
in the total, the standard price ignores the +0 piece's own value, and the exp of the materials
must land on the target level exactly. The reference is a ceiling for the NCG, not a quote.

**Consequences.** The 130% line is judgement, not measured: it is a constant
(`FAIR_RATIO`) to move once real listings have been looked at. The purchase card
still buys the listing as listed; raising it afterwards is done in the game.

**Amended by ADR-0047:** the costs are read from a node first; lib9c is the fallback.
**Amended by ADR-0049:** the gap of 3 is gone; a piece at any level under the target is an offer.

---

## ADR-0047 — The equipment and enhancement sheets are read from a node, lib9c is the fallback

**Status.** Accepted (2026-10-28). Amends the source in ADR-0044 (equipment sheet from Mimir) and
ADR-0046 (enhancement sheet from lib9c).

**Context.** The Upgrade section (docs/PLAN-upgrade-materials.md) prices equipment as enhancement
material, which needs each item's base experience and each level's. Measured on Heimdall on
2026-10-27:

- lib9c `development` has **no Ultimate (grade 9) Weapon, Armor, Belt, Necklace or Ring** in
  `EquipmentItemSheet` or `EnhancementCostSheetV3` — only Aura and Grimoire reach grade 9 — although
  the market already lists them (ids `1019x000` and so on, +0, 99 NCG and up).
- lib9c's base experience is **behind the chain**: grade 8 is 0.8 G there and 1.2 G on chain, grade 9
  is 9.6 G, Aura grade 9 is 6.24 M against 4.16 M. The level curve is identical in the 1,411 rows both
  have; the chain has 150 more.
- Mimir's copy stopped at grade 7.
- A node does have all of it, as raw state: `state(address, accountAddress)` with the address
  `TableSheet.Derive(name)` in the legacy account `0x1000…0000`. `cachedSheet` answers null.

**Decision.**

- `EquipmentItemSheet` and `EnhancementCostSheetV3` are read **together** from a node
  (`nodeSheets.ts`, the planet's nodes in order, Heimdall's for a planet with none). Both or neither:
  half a pair is a pair from two different days.
- When the node cannot give them, the read is what it was — the equipment sheet from Mimir and the
  enhancement sheet from lib9c, the latter optional — and `GameSheets.onChain` is false, so a screen
  can say the newest grade and today's experience are missing. lib9c's enhancement sheet is not
  fetched at all when the node answered.
- `Derive` is an HMAC-SHA1 with **the name as the key and the address as the message**. The
  addresses `0x2b31…0682` (`EquipmentItemSheet`) and `0x1596…d70e` (`EnhancementCostSheetV3`) are
  in the tests as the regression for it.
- The experience is parsed in `core/collection/upgradeExp.ts`, not in a new module: a new `core/*`
  module is a change to the boundary rules in `eslint.config.js`, which needs its own probe, and
  this has no reason to be one.

**Consequences.** One more request at the start of a sheet read (the node's), in parallel with the
others. The costs ADR-0046 uses now come from the chain, so the standard price and the upgrade cost
of grade 8 and 9 pieces exist where they did not. Mimir's `EquipmentItemSheet` is still asked for as
the fallback and for nothing else.

---

## ADR-0048 — The cart moves to `core/purchase`, so two features can buy through it

**Status.** Accepted (2026-10-28).

**Context.** The batch sheet that buys a selection (ADR-0044, the cart) lived in `features/collection`.
The Upgrade section buys through the same sheet, and a feature may not import another. Copying the
sheet would mean every correction to a purchase, which is where mistakes cost NCG, made twice.

**Decision.**

- A new `core/purchase` module holds what both buy through: `BatchSheet`, `useBatchPurchase`,
  `useNcgBalance` and `readNcgBalance`, the state of an attempt (`purchaseAttemptState`), the batch
  wording (`batchState`, `purchaseStrings`), `BalanceState` and `formatNcg`. What goes _into_ a batch
  stays with the feature (`batchPlan` in the collection builds a `BatchPlan` from offers).
- It may reach `core/model`, `core/common`, `core/design-system` and `core/data` (it reads the arena
  context), and no more: never `core/db`, `core/network`, `core/collection` or a feature. Features
  and the route layer may reach it. Probes in `scripts/check-boundaries.mjs` write the violations.
- The barrel exports only what plain Node can load. The sheet and the hooks are imported by file
  (`@/core/purchase/BatchSheet`), so a `.test.ts` can still import the rest. The three React files are
  out of the Node coverage, like the hooks of `core/data`.
- The single-offer `PurchaseCard` stays in the collection: nothing else buys that way.

**Consequences.** `features/collection` keeps its offers view and its single card and imports the
cart. The `batch*` words are in `purchaseStrings`, not in the collection's strings. No behaviour
changed: the same tests, moved with the code, pass unmodified apart from their imports.

---

## ADR-0049 — No gap limit on raisable offers; held pieces are set aside only if they cover every level

**Status.** Accepted (2026-11-18). Amends ADR-0046.

**Context.** The +0 and +2 pieces of most items are already found; the +4 and above are rare on
the market. The gap of 3 levels (`MAX_UPGRADE_GAP`) left a +0 listing out of the offers for a +9,
although raising it is just a matter of NCG.

**Decision.**

- **No gap.** `MAX_UPGRADE_GAP` is removed. A single piece of the same item and skill state at any
  level under the requirement is an offer, priced at the listing plus the upgrade. The rule of ADR-0046
  stays: one listing serves one piece, and at the same total the cheaper purchase wins.
- **Held pieces, all or nothing.** `missingAfterRaising` sets the spare pieces of an item aside only
  when they cover **every** missing level of that item. With +0 and +2 held and +4/+7/+9 asked, none
  is set aside and the market is searched for all three: which piece goes where is the owner's call.
  With +0 and +2 held and +4/+9 asked, both are set aside and nothing is searched.
- **Cheaper than the raise.** A piece that is covered by raising a held one is still read on the
  market (`OfferTarget.raisedFrom`, only when the cost sheet is available). A listing is offered when
  `price + its own upgrade` is **strictly under** the NCG the nearest held piece would cost to raise
  to the target; the offer carries `saves`, the difference. A listing of any level counts (a +7 at 40
  is 40 plus the +7 to +9 step). With nothing cheaper the piece is not reported as lacking an offer.
  The slot and grade of a held piece are taken from the listings of the same item, since the
  inventory does not carry them.
- **The price label** reads `<price> NCG (+<upgrade> NCG to +<level>)`, `free raise` when the
  upgrade costs nothing, so the purchase price is no longer hidden inside a total. The detail line
  says `bought as +N`, and `N NCG less than raising the piece you hold` where `saves` is set.

**Not priced.** As in ADR-0046, materials are left out, on both sides of the comparison.

**Consequences.** Far-off listings add rows (a +0 for a +9 is a valid offer), and the verdict against
the standard price still sets aside what is `dear`. Covered pieces add one market read each when the
cost sheet is there, so a scan is longer for an owner who holds many spare pieces.

## ADR-0050 — Offers can be sorted by saving and limited to what is under the standard price

**Status.** Accepted (2026-11-19). Builds on ADR-0046.

**Decision.** `Offer.standard` exposes the standard price the verdict already compared `total` with.
`saving = standard − total`, in NCG and whole hundredths; null when there is no standard (+0..+3, or
costs not read). The offers view gains a SAVING sort (biggest first, no-standard last, ties in the
price order) and an UNDER STANDARD filter that keeps `verdict === 'good'`; rows with a positive
saving say so. The default price order is unchanged, and the ranking and lot assignment are untouched.

**Not priced.** As in ADR-0046, `standard` excludes the price of the +0 piece and the materials, so
the saving is an absolute NCG figure against raising from +0, not a percentage.

## ADR-0051 — The light scheme ships: `userInterfaceStyle` is `automatic`

**Status.** Accepted (2026-12-14, the owner's go-ahead for CHECKPOINT_8, step 19). Supersedes the "dark-only"
reading in ADR-0034's dependency audit and in ARCHITECTURE.md §2.

**Decision.** `app.config.ts` sets `userInterfaceStyle: 'automatic'` and `LIGHT_SCHEME_ENABLED` is `true`, so
`useTheme()` follows the OS between the two schemes of `themes.ts`; the status bar follows the scheme. The
static `color` alias, which was the reason to wait, is gone (step 18) and a lint rule keeps it out.

**What it needs.** `userInterfaceStyle` is native configuration, applied to `styles.xml` /`strings.xml` by
`expo-system-ui` (a declared dependency, as the audit required): an installed dev client or build keeps its old
value until it is rebuilt. `uiMode` is in the main activity's `configChanges`, so a theme change does not
recreate the activity (the setup gate's recovery code stays on screen).

**Left dark on purpose.** The splash screen and the adaptive-icon background stay `#07100d` in both modes: the
splash image is not drawn for a light background. Revisit with a light variant of the image.

**Tests.** jest-expo reports the OS as light, so the native project pins `Appearance.getColorScheme` to dark in
`jest.setup.native.js`; a test that means light forces it (`ThemeOverrideProvider`, or a `useColorScheme` mock).

## ADR-0052 — The inventory is read from the raw state, the collection sheet from a node

**Status.** Accepted (2026-12-22). Amends ADR-0044 (inventory, collection sheet) and extends ADR-0047.

**Context.** Two reads went wrong on the owner's avatar. The node's `stateQuery` types `exp` as a 32-bit
`Int`: any piece above 2 147 483 647 (2.1 Gexp) overflows and the whole `avatar` comes back `null`, which the
app showed as "no avatar at this address" (19 of 3494 pieces; reproduced on Heimdall and Odin). And lib9c's
`CollectionSheet` had 942 collections against the chain's 1016, while Mimir's item sheets lacked 61 items
the newer collections ask for.

**Decision.** `NodeInventorySource` reads the raw state of account `0x…1c` and decodes it
(`parseInventoryState`). `GameSheetSource` reads all six sheets from the node in one request (collection,
equipment, enhancement, costume, material, consumable); lib9c and Mimir are the fallback, all or none. No inventory state means "no avatar" only if the node has none there;
every other gap is a failure.

**Cost.** The decoder depends on lib9c's list layout (item version 2, `exp` at position 22) and refuses any
other. A full bag is about 2 MB of hex per read, against 0.55 MB before.

**Not used.** Mimir's `inventory` has `exp` as `Long`, but for a test avatar it held 255 pieces against the
node's 7571.

## ADR-0053 — Food, costumes and titles can be bought

**Status.** Accepted (2026-12-23). Amends ADR-0044 ("Only single equipment, for now").

**Context.** The app listed food, costumes and titles but refused to buy them: `toPurchaseOffer` allowed only
the five equipment sub types, because the layout had never been checked for the rest and they were believed
to be lots. They are not.

**Evidence (2026-12-23).**

- lib9c's `BuyProduct` treats a `Costume` (titles included) and an `ItemUsable` (equipment and food) as one
  item each; only the sub type's name changes in the action.
- **Costumes and titles:** other players' purchases with status `SUCCESS` on Heimdall and Odin are written
  exactly so (`NonFungible`, not legacy, `FullCostume` / `Title`). Two of them are rebuilt byte for byte in
  `transaction.test.ts` (`7ca893c4…`, `6282f0de…`).
- **Food:** no purchase was found in the blocks scanned, so there is no accepted transaction to compare with.
  It rests on lib9c's source, on the product state on chain (40 of 40 on each planet are `NonFungible` with the
  market's `tradableId`), and on all 18,241 food listings on Heimdall having quantity 1.

**Decision.** `BUYABLE_TYPES` adds `Food` (0), `FullCostume` (1) and `Title` (18), for single purchases and
batches. The list stays explicit and the quantity must still be 1. The refusal is now `NOT_BUYABLE`.

**Not covered.** Materials (11, 15, 16) are `Fungible` lots and stay refused. No food, costume or title has been
bought through the app yet: the first real one of each is the owner's, and food should be a cheap one.

## ADR-0054 — A Runes section, read only for now; Upgrade is called "Equip"

**Status.** Accepted (2026-12-23, owner). Amends the three-section bar of the redesign (Checkpoint 4, Option 1).

**Context.** The owner wants to follow the runes, and later buy their stones and enhance them from the app. That is
more than a view of Collection, so it is a section: Arena, Collection, Runes, Equip.

**Decision.**

- **Phase 1 only reads.** Level, stats and CP now and at the next level, stones, crystal and NCG needed, what can be
  enhanced now, the rune bonus. Market prices, enhancement and stone purchases are later phases and have no code.
- **Sources, all from a node.** Five sheets (`RuneSheet`, `RuneListSheet`, `RuneOptionSheet`, `RuneCostSheet`,
  `RuneLevelBonusSheet`, about 1 MB) in a library of their own, so Collection and Equip neither wait for them nor fall
  back because of them. Levels: raw state of account `0x…22` under the avatar's address. Stones: balances of the
  **avatar**; crystal and NCG: balances of the **account**.
- **A reading is complete or a failure.** No rune state on an avatar that exists is its own message, never "56 missing". A row or a state in an unknown layout throws.
- **Figures are without the bonus,** and the screen says so. The bonus is lib9c's `CalculateRuneLevelBonus` in whole
  numbers. No total CP is shown.
- **Rename:** only what is seen. The route `/upgrade`, `features/upgrade` and "Plan an upgrade" keep their names.
- **The section bar's labels stop growing at 1.7×:** with four sections on 360 dp "Collection" broke inside the word.

**Checked (2026-12-23).** Both planets' full sheets parse, with a cost for every level. For the owner's avatar on
Heimdall: 53 of 56 runes, 75,477 points, +769.441 %. Seen on the throwaway emulator: light at 1× and at 360 dp / 200 %
(Runes, Equip), dark at 1× with the filters open. **Not seen:** the row of a skill rune, any failure state, Arena and
Collection at 360 dp / 200 %. The later phases: [PLAN-runes.md](PLAN-runes.md).

**Not covered.** `BoostScheduleSheet` (cost discounts, null on chain today) is not read: if it is used, the costs shown
would be too high. Skills have no name, only chance, cooldown and the sheet's raw value.

## ADR-0055 — What a rune level costs on the market, and which one is worth most

**Status.** Accepted (2026-12-23, owner asked for phase 2). Extends ADR-0054; still read only.

**Context.** Stones are the scarce part of an enhancement. The question is which level gives most for its NCG.

**Decision.**

- **The market is read only when asked,** for the stones of every rune below its highest level: 56 stones in about
  6 seconds, three at a time. Nothing is kept beyond the screen. A stone that failed is said and can be read again alone.
- **Cost = the missing stones in whole lots + the NCG of the level.** Lots cannot be split, so the surplus is paid for.
  The account's own lots are left out, since a purchase refuses them. Crystal has no price in NCG: a level the crystal
  does not reach shows its price but is not ranked.
- **The lots are chosen by a heuristic,** `stonePurchase`. Against the exact optimum on 3,374 real cases (levels asking for up to 3,000 stones) it was the
  same in 98.5 %, and at worst 12 NCG instead of 11. The exact search is too slow for 1,200 lots and 48,000 stones.
- **CP is the rune's own, with the rune bonus** (lib9c's `CPHelper.TotalCP`): `total_cp` plus the CP of what the bonus
  adds to its stats, at the bonus of the next level. It counts only where the rune is equipped, and the screen says so.
  What a higher bonus adds to the other equipped runes is not in it: the rise of the bonus is shown and can be sorted by.
- **Order:** levels with nothing to pay first, by gain; then by CP (or bonus) per NCG; then what has no known cost.
- **"Stones to buy"** (2026-12-24, owner) shows only the runes with stones to buy at a known price: what costs nothing
  comes first, so without it the prices were many rows down and hard to find.

**Checked (2026-12-23).** The whole chain, from the node and the market to the rows, on the owner's avatar on Heimdall.
Seen on
the throwaway emulator: dark at 1× (reading, stopped, read, priced rows, a skill rune) and light at 360 dp / 200 %.
**Not seen:** a stone that failed to be read, and the list reordering while it is being scrolled.

**Not covered.** Which runes are equipped, collection percentages over rune stats, and more than one level at a time.

## ADR-0056 — Enhancing a rune from its row

**Status.** Accepted (2026-12-24, owner asked for phase 3). Extends ADR-0054, ADR-0055; the sending rules are ADR-0044's.

**Context.** `runeEnhancement2` says "climb `t` levels from wherever the rune is when this executes". It names no level and
no cost, so a second one, sent by mistake, climbs again and pays again. A purchase has the product id to stop that; here
nothing does.

**Decision.**

- **One level per transaction.** The button is only on a rune whose next level can be paid now and is certain to succeed.
- **A level is never climbed twice.** The record is written before the key is touched, in the purchases' log, under
  `rune/<avatar>/<rune>/<from level>`. A live record that did not fail blocks that level; one with no known end blocks
  the whole rune, and is cleared by hand on the wallet page, as a purchase is.
- **Read again just before signing.** Level, stones, crystal, NCG and account; a level that is not the one shown is refused.
- **The rest is the purchases':** the same mode (dry run unless the build and the owner say otherwise), passphrase typed
  each time, node's transaction checked field by field (`signAction`), send and wait (`carryOut`, `awaitPurchase`).
- **The NCG limit per purchase counts** when the level costs NCG. Stones and crystal have no limit, and the sheet says so.
- **The cost shown is the sheet's:** a boost could only make it lower.

**Checked (2026-12-24).** The action is byte for byte that of two enhancements Heimdall executed. A real Heimdall node
built the transaction for a test key, and every check up to the signature passed; nothing was sent. Seen on the throwaway
emulator: the button and the sheet, dark at 1× without a keystore, light at 360 dp / 200 % with the passphrase field.

**Not covered.** No enhancement has been sent for real: the first is the owner's, on a cheap level. The live sheet and the
outcome messages were tested, not seen on a device. Buying the missing stones came with ADR-0057, several levels at once with ADR-0058. Clearing an
enhancement by hand while its transaction is still on its way lets a second one through, and both would climb.

## ADR-0057 — Buying the stones a level is missing

**Status.** Accepted (2026-12-24, owner asked for phase 4). Extends ADR-0055 and ADR-0056; the sending rules are ADR-0044's.
What is offered, and when, is replaced by ADR-0060.

**Context.** `buy_product3` names a lot of stones by product id, price and seller. It says **neither which stone nor how
many**, and the chain does not compare them: a wrong row in the market service would be signed unseen.

**Decision.**

- **What is paid for is read from the chain,** just before signing: each lot's own state (`stoneOffer.ts`). Stone,
  quantity and price must be the ones shown, the currency the planet's NCG. Sellers are taken from the chain. A product
  never changes under its id, so what was read is what is bought, or the purchase fails.
- **One payment for all the lots, or none.** The chain takes 20 products at most; a level that needs more says how many are
  left, and they are bought after.
- **Offered only when stones are all that is missing** and the account covers the stones and the level's own NCG.
- **Limits:** each lot under the limit per purchase; several lots, also under the batch limit. Said before the passphrase.
- **Not twice:** a record per lot, by product id, in the purchases' log. While anything sent for a rune has no known end,
  nothing is bought for it, since other lots of the same stone would do as well. Held stones and level are read again, and
  must be as shown.
- **A lot that is sold or different** stops the purchase and leaves the list, and the level is priced again without it.
- **Buying and enhancing stay two payments,** each with its passphrase. After the first, the sheet leads to the second.
- `useSpend` and `SpendSheet` hold what the two have in common.

**Checked (2026-12-24).** The action is byte for byte that of two purchases executed on Heimdall and Odin. 263 lots of three
stones on both planets: market service and chain agree on all. Both planets' nodes built a payment of 20 real lots for a test key
and every check up to the signature passed; nothing was sent. Seen on the throwaway emulator with the owner's avatar: rows
and sheet with one lot, dark at 1× and light at 360 dp / 200 %.

**Not covered.** No stones have been bought for real: the first is the owner's, on a cheap lot. The live sheet, the outcomes
and a list of several lots were tested, not seen on a device.

After a confirmed purchase, only the new reading of the stones held stops a second one for the same level: a node that
answers from before that block would let it through, and the surplus stones would be kept. Confirmed records are never
trimmed from the log, and a payment writes up to 20 of them.

## ADR-0058 — Enhancing several levels in one payment

**Status.** Accepted (2026-12-25, owner's request). Replaces the first point of ADR-0056, "one level per transaction".

**Decision.**

- **The row says the highest level that can be reached now,** and the sheet opens on it. There the number of levels is
  chosen, from one to that, and cost, what is left and gain follow at once. Past ten levels it also moves by ten.
- **The most is what the chain would take** (`runeClimbs`): the costs of every level added up, against the stones, crystal and
  NCG held. It stops before a level that could be missed, which the chain would charge without climbing it.
- **One transaction, one passphrase, all or nothing:** the chain sums the costs and refuses the whole if one balance is short.
- **The record keeps the level it starts from,** as in ADR-0056: one climb from a level blocks any other from it, of any
  length. It also says from which level to which, to judge one with no known end. The limit per purchase counts on the NCG of all the levels, and is now said before the passphrase.
- **The choice is locked once something is sent,** and changing it forgets what the last dry run or refusal said.

**Checked (2026-12-25).** lib9c's `RuneEnhancement` read again: target level, sum, final balance. The bytes for eight levels are
those of a transaction Heimdall executed (ADR-0056). Seen on the throwaway emulator with the owner's avatar, no keystore:
rows, and the sheet with two levels, dark at 1× and light at 360 dp / 200 %.

**Not covered.** No enhancement sent for real. The steps of ten and the live sheet were tested, not seen on a device. Buying
stones still looked at the next level only, until ADR-0060.

## ADR-0059 — A rune is held until its payment can be read

**Status.** Accepted (2026-12-28, owner: after an enhancement the list still showed the old level). Extends ADR-0056 to ADR-0058.

**Context.** A node answers `SUCCESS` for a transaction of block N, but its state has the result only **from block N + 1**.
Seen on three enhancements on Heimdall (81 to 82, 174 to 182, 12 to 20): at N the old level, at N + 1 the new one. The
screen read once, on the confirmation, so it read the old state and kept it. The same held for bought stones, where nothing
else stopped a second purchase of other lots (the gap noted in ADR-0057).

**Decision.**

- **From the send, the row offers nothing** and says it is updating. The figures stay the old ones until read.
- **After the confirmation the runes are read again every three seconds** until the reading has what was paid for: the level
  reached, or the stones held before plus the bought ones. After 90 seconds a reading is believed as it is.
- **Refused or of unknown end:** the row is freed, and the record in the log guards it, as before.
- **It is kept outside the screen** (`settling.ts`), so leaving the section and coming back does not lose it. Closing the app
  does; for an enhancement the log still refuses the level already climbed.

## ADR-0060 — Choosing which lots of stones to buy

**Status.** Accepted (2026-12-28, owner's request). Replaces, in ADR-0057, "offered only when stones are all that is missing"
and the fixed set of lots. What is checked, recorded and signed is unchanged.

**Context.** The app chose the lots itself, for the next level only. There was no way to buy more of a cheap stone, and the
price per stone, which is what tells a good lot, was nowhere.

**Decision.**

- **The sheet lists the lots on sale, cheapest per stone first,** ten at a time, each with stones, price and NCG per stone.
  Tapping one adds it or leaves it out, up to the 20 a payment holds.
- **It opens on the lots found for the lowest level that lacks stones,** and the level can be raised as far as the stones on
  sale go. Each level is counted from the one the rune is at. If not even the next level can be filled, nothing is chosen.
- **`stonePurchase` finds a cheap set, not surely the cheapest** (ADR-0055), so the sheet says "found".
- **Total, price per stone, NCG left and level reached follow the choice.** The level is told twice when it differs: what the
  stones are enough for, and what crystal and the NCG left can also pay.
- **Buy stones shows on any rune with a certain level left and stones on sale,** also with enough stones already or with too
  little crystal: stocking up is the owner's choice. An empty choice, or one above the balance, is stopped before the passphrase.
- **A lot found sold or different leaves the choice in the open sheet.** The rest can be tried again, with the new total and
  the passphrase typed again; nothing is put in its place unasked.
- **The lots come last in the sheet,** under the passphrase and the outcome, which a long list would push off the screen.
- **Prices per stone have three significant digits:** at two decimals every lot of a common stone would read the same.

**Checked (2026-12-28).** Seen on the throwaway emulator with the owner's avatar and real lots, no keystore: rows, a suggestion
of one lot and of 20 with 8 left for later, a lot tapped out, a lot over the limit; dark at 1× and light at 200 %.

**Not covered.** No stones bought for real yet. The live sheet, a lot sold in the meantime and the locked list after a send were
tested, not seen on a device.

## ADR-0061 — Finding the stones of one rune

**Status.** Accepted (2026-12-29, owner's request). Extends ADR-0055 and ADR-0060.

**Context.** The market was read for every rune or for none: about fifty requests to buy the stones of one.

**Decision.**

- **A rune whose stones were not read has Find stones.** It asks about that stone alone, then opens the sheet Buy stones opens;
  from then on the row has its prices and Buy stones. The others say nothing of prices until they are asked about.
- **One search at a time,** and none while all are being read. If another sheet was opened meanwhile, or something was paid for
  the rune, no sheet opens by itself.
- **A failure or an empty market is said in the row,** with no sheet; after a failure the button stays.
- **Ranking and its filter still need the reading of all,** which starts afresh.

**Checked (2026-12-29).** Seen on the throwaway emulator with the owner's avatar: one search, its sheet with real lots, and the
row after it. A failed search, an empty market and a sheet opened meanwhile were tested, not seen on a device.
