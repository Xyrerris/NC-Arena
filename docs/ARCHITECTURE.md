# Arena Scout — React Native Infrastructure Proposal

**Status:** accepted and implemented. §2, §5, §6 and §7 are code as of Phase 2; §8 as of
Phases 3–4 (both screens); §3, §4 and §10 as of Phase 0. Deviations are recorded in
[DECISIONS.md](DECISIONS.md).
**Source of truth for UI:** `design/Arena Scout.dc.html` (Claude Design prototype, imported 2026-08-13).
**Companion doc:** [ROADMAP.md](ROADMAP.md).

**Supersedes** the Kotlin/Compose proposal. Everything below is the React Native equivalent; the
product decisions (§2, §5, §6) survived the platform change almost unchanged, the platform
decisions (§3, §4, §10, §11) did not.

---

## 1. What the prototype actually specifies

Unchanged by the platform decision. The prototype is a two-screen app; everything outside those
two screens in the imported files is scaffolding and must **not** be ported.

| Screen                         | Contents                                                                                                                                                                                                                                        |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Roster** (`isList`)          | Title "Arena" + season label, registered-player count, "your avatar" hero card (name, CP, rank, score, record), search field, 3 sort chips (Rank / CP / My wins), scrolling list of player rows (rank badge, name, exact CP, W·L record, score) |
| **Player detail** (`isDetail`) | Back affordance, rank, name, CP exact + short, segmented control with two tabs                                                                                                                                                                  |
| → **Stats** tab (`isStats`)    | 5 rows — ATK, DEF, CRIT, HIT, SPD — each showing the **exact** value (mono, small) and the **rounded** value (large)                                                                                                                            |
| → **Vs You** tab (`isVs`)      | Head-to-head card (record + note), 5 comparison rows with paired YOU/THEM bars, % delta, both exact values, and a verdict line                                                                                                                  |

**Not part of the app.** `design/ios-frame.jsx` is a prototype device frame — iOS status bar,
dynamic island, home indicator, liquid-glass nav pills, on-screen keyboard. It exists only to
photograph the design in a phone shell. None of it gets reimplemented, and that stays true now
that the target framework is also React: the file is Claude Design prototype chrome, not a
component library. `design/support.js` is the generated Claude Design runtime (a React interpreter
for the `<x-dc>` template dialect) and is likewise not a dependency.

The equivalents of that frame are the platform's own: edge-to-edge content with
`react-native-safe-area-context`, the system status/navigation bars, and Android predictive back.

---

## 2. Constraints the data imposes (verified, not assumed)

These drive real decisions, so they were checked against the prototype's seed data rather than
eyeballed. **This section changed most in the port** — the risks did not disappear, they moved.

### 2.1 Stat values overflow 32-bit integers — but not JavaScript numbers

```
Int32 max               : 2,147,483,647
Number.MAX_SAFE_INTEGER : 9,007,199,254,740,991   (2^53 - 1)
max atk                 : 2,418,904,113   -> overflows Int32, safe in JS
max hit                 : 2,210,884,019   -> overflows Int32, safe in JS
atk over Int32          : 2 of 14 players
hit over Int32          : 1 of 14 players
```

The Kotlin proposal's single most likely shipped-and-wrong bug — `Int` silently truncating
`2,418,904,113` — **does not exist in JavaScript.** Every observed value is an exact IEEE-754
double. Stats are plain `number`.

That is not the end of the problem, only its relocation. Three things replace it:

- **The ceiling is 2^53, not 2^63.** Above `Number.MAX_SAFE_INTEGER`, `JSON.parse` loses precision
  _silently and irreversibly_ — verified: `JSON.parse('{"v":9007199254740993}').v` yields
  `9007199254740992`. The API contract must state a maximum stat magnitude. Today's data has ~22
  bits of headroom; a future stat-inflation patch in the game does not.
- **The runtime guard is `Number.isSafeInteger`, not the type system.** TypeScript's `number`
  cannot express "integral and below 2^53", so the check has to be executable. The Zod schema for
  every stat field carries `.int().refine(Number.isSafeInteger)` — the boundary where a bad server
  value is rejected loudly instead of rendering as a plausible wrong number.
- **The escape hatch is documented up front:** if the contract ever needs values above 2^53, they
  transport as JSON **strings** and the domain switches to `bigint`. Deciding this later means
  touching every layer; deciding it now costs one sentence in the API contract.

SQLite `INTEGER` is 64-bit and stores these fine; the precision loss would occur on the way back
into JS, which the same 2^53 rule covers.

### 2.2 "Exact" values must not round-trip through binary floating point

The design's own footer promises _"exact value left · rounded value right"_. CRIT is a
four-decimal percentage (`58.4127`). **In JavaScript there is no `Double`-vs-`BigDecimal` choice
to make — every number is a double**, so this constraint is stricter here than it was in Kotlin,
not looser.

**Decision:** CRIT is stored as scaled integer basis points — `critBp: number`, percent × 10 000
(`58.4127%` → `584127`). Display divides at the formatting boundary and nowhere else.

**Decision:** `toFixed` is banned in the formatting layer. It is not a rounding specification —
verified in V8, and Hermes inherits the same IEEE-754 behaviour:

```
(9.995).toFixed(2)   -> "9.99"    expected half-up "10.00"
(1.005).toFixed(2)   -> "1.00"    expected half-up "1.01"
(99.95).toFixed(1)   -> "100.0"   correct here, by luck of representation
```

The first line is exactly the `9.995 B` boundary the formatting contract in §6 is tested at, so
this is not a theoretical objection. Rounding goes through a half-up helper implemented in integer
arithmetic, unit-tested at every documented boundary. No `decimal.js` — the surface is four
functions, and a dependency here buys less than the tests do.

### 2.3 Wins/losses are a _relationship_, not a player attribute

Unchanged. In the prototype, `p.wins` / `p.losses` are read as **your** record against that player —
`h2hNote` renders `'you won ' + p.wins + ' of ' + (p.wins + p.losses) + ' matches'`. Modelling them
as columns on `Player` will break the moment the app supports more than one viewer, or compares two
arbitrary players.

**Decision:** a separate `HeadToHead` table keyed by `(viewerId, opponentId)`.

### 2.4 Several design-token opacities fail WCAG AA

Unchanged — the measurements are of the design, not of the framework. Contrast of
`rgba(232,239,236,α)` on the `#08120f` surface:

| α used in design                         | Ratio      | AA (4.5:1) |
| ---------------------------------------- | ---------- | ---------- |
| 0.30 (footnotes, exact values in Vs You) | 2.44:1     | ✗          |
| 0.34 (row score)                         | 2.81:1     | ✗          |
| 0.35 (rank label, bar labels)            | 2.90:1     | ✗          |
| 0.38                                     | 3.21:1     | ✗          |
| 0.40 (player count, CP label)            | 3.43:1     | ✗          |
| 0.42 (row CP, stat labels)               | 3.67:1     | ✗          |
| **0.50**                                 | **4.72:1** | ✓          |
| 0.55                                     | 5.48:1     | ✓          |
| 0.60                                     | 6.33:1     | ✓          |

**Decision:** the design system exposes a floor. Any token intended for text clamps at α ≥ 0.50;
below that is decorative only (hairlines, bar tracks). This changes the visual result slightly
versus the prototype and needs design sign-off — see [ROADMAP.md](ROADMAP.md) open decisions.

Two further accessibility items from the same pass: the sort chips are ~30 dp tall (below the
48 dp touch minimum — `minHeight: 48` plus `hitSlop` in RN), and the Vs You comparison encodes
"ahead/behind" by colour alone.

### 2.5 New: text scaling is opt-out in React Native

Not a data constraint, but it belongs at the same level of severity. RN `<Text>` scales with the
OS font setting by default, and the product's core promise is a long number rendered in full. At
200 % scale a 13-character exact value will wrap or clip unless every numeric row is built for it.
`maxFontSizeMultiplier` is a per-component decision that must be made deliberately and documented,
not discovered in QA — capping it is an accessibility regression, so the default is _no cap_ and a
layout that survives.

---

## 3. Proposed stack

| Concern          | Choice                                                                               | Why                                                                                                                                                                                                                                                                                                      |
| ---------------- | ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Framework        | **React Native, New Architecture (Fabric + TurboModules), Hermes**                   | Default in current RN; several picks below require it                                                                                                                                                                                                                                                    |
| Toolchain        | **Expo** (managed workflow + `expo-dev-client`, native dirs generated by `prebuild`) | The recommended RN entry point; gives EAS Build/Update/Submit and config plugins. Generated native dirs mean dropping to bare later is not a rewrite                                                                                                                                                     |
| SDK / RN version | Current Expo SDK at project start                                                    | _Pin in Phase 0 and record it in an ADR. An Expo SDK is a coordinated RN + libraries release; mixing versions across it is the most common source of unexplained native build failures_                                                                                                                  |
| Language         | TypeScript, `strict: true`, `noUncheckedIndexedAccess`                               |                                                                                                                                                                                                                                                                                                          |
| Navigation       | **Expo Router** (file-based, typed routes)                                           | Two routes — `index` and `player/[id]`. Sits on React Navigation native-stack, so deep links and Android predictive back come from the platform                                                                                                                                                          |
| Lists            | **FlashList**                                                                        | The roster is the one perf-sensitive surface; see the 1 000-row check in the roadmap                                                                                                                                                                                                                     |
| Styling          | **`StyleSheet` + a typed token module**, no styling framework                        | The design is bespoke, dark-only, and two screens. NativeWind/Tamagui/Unistyles each pay a setup and build-integration cost for theming and variants this app does not need. Revisit if a light theme lands (§9)                                                                                         |
| Local store      | **SQLite (`expo-sqlite`) + Drizzle ORM**                                             | Single source of truth. `drizzle-orm/expo-sqlite`'s `useLiveQuery` gives the reactive-query behaviour Room's `Flow` DAOs provided; `drizzle-kit` gives versioned migrations                                                                                                                              |
| Sort/filter      | **SQL**, via the Drizzle query builder                                               | Not in the render path — see §7                                                                                                                                                                                                                                                                          |
| Server state     | **TanStack Query** for the _fetch and sync_, never as the UI's data source           | Query owns retry, backoff and in-flight state for the network call; SQLite owns what the UI reads                                                                                                                                                                                                        |
| Preferences      | **`react-native-mmkv`**                                                              | `shortUnit`, active sort, viewer identity. Synchronous reads, so there is no flash of unsorted content on cold start                                                                                                                                                                                     |
| Validation       | **Zod** at the network boundary                                                      | Carries the §2.1 safe-integer refinement; DTO → domain mapping is the parse step                                                                                                                                                                                                                         |
| Network          | `fetch` + Zod                                                                        | _Provisional — see §9 open decisions._ No Axios; RN's `fetch` covers this app                                                                                                                                                                                                                            |
| Background sync  | **`expo-background-task`**                                                           | Periodic roster refresh (WorkManager on Android, BGTaskScheduler on iOS). Best-effort and OS-throttled by design — never the only refresh path                                                                                                                                                           |
| Backup           | **`expo-sharing`** + `expo-file-system`                                              | The roster's only copy leaves through the system share sheet and comes back through `File.pickFileAsync` (ADR-0033). No `expo-document-picker`: the picker is already in `expo-file-system`. `expo-sharing`'s config plugin is **not** declared — it is for receiving shares, which this app does not do |
| Fonts            | **`expo-font`** + `expo-splash-screen`                                               | Cinzel / Barlow / JetBrains Mono bundled, loaded before first paint                                                                                                                                                                                                                                      |
| Animation        | **Reanimated**                                                                       | Only the Vs You comparison bars need it; not a general-purpose reach                                                                                                                                                                                                                                     |
| Crash/analytics  | **Sentry** (`@sentry/react-native`) behind an in-house `Analytics` interface         | Sourcemap upload integrates with EAS, and JS stack traces are what actually needs symbolicating here. The interface keeps the vendor swappable and keeps feature code free of it                                                                                                                         |

**Deliberately excluded for now:** Redux/Zustand/Jotai (there is no cross-screen client state that
SQLite and route params do not already hold), a styling framework, `react-native-firebase` (a
native dependency for analytics this product has not specified), an image library (the design has
zero avatars or remote imagery), pagination, and feature flags. Pagination is the one most likely
to become necessary — see §9.

**Why Expo rather than the RN CLI.** The costed difference lands in Phases 0 and 7: EAS Build
removes the Xcode/Android-SDK CI setup, EAS Submit removes the store-upload plumbing, and EAS
Update makes a JS-only hotfix a minutes-long operation instead of a store review. The cost is a
dependency on a build service and an SDK upgrade cadence set by someone else. For a two-screen app
with one engineer that trade is plainly right; a large native-module surface would change the
answer.

**Platform target.** React Native makes iOS reachable, and the roadmap's estimates still assume
**Android ships first and alone**. iOS is a scoped, costed option, not an assumption — see §9.6.

---

## 4. Project structure

A single Expo app with enforced internal boundaries, not a monorepo. The Gradle module graph
existed to buy incremental-build speed _and_ a compile-time boundary; Metro has no equivalent
per-module cache to win, so a workspace here would cost tooling complexity and return only the
boundary — which ESLint enforces directly.

```
src/
  app/                      Expo Router routes — thin. Screens live in features/
    _layout.tsx             Providers: theme, QueryClient, SQLite + migrations, fonts
    index.tsx               -> features/roster
    me.tsx                  -> features/playerForm
    you/index.tsx           -> a row from five features
    player/[id].tsx         -> features/player
    +not-found.tsx          Unmatched deep links

  core/model/               Pure TS. Player, PlayerId, StatKey, HeadToHead, RosterSort.
                            No React, no SQLite, no fetch — testable in plain Node.
  core/common/              statFormatter, half-up rounding, Result type.
  core/design-system/       tokens (colour/type/spacing/radii), ArenaText, StatRow,
                            CompareBar, SortChip, RecordBadge, ScreenScaffold.
  core/db/                  Drizzle schema, migrations, queries, the single writer.
  core/data/                Repositories, sync orchestration. The only place that knows
                            both the database and the network exist. Also the backup
                            document and its reader (ADR-0033), behind a BackupFile port
                            whose device adapter is the share sheet and the file picker.
  core/network/             DTOs (Zod), API client, DTO->domain mappers.
  core/prefs/               MMKV-backed preferences.
  core/ocr/                 Reads a player's stats off a game screenshot (ADR-0024), and
                            deletes it afterwards (ADR-0026). Pure parser + two ports
                            (the photo library, text recognition) + their device
                            adapters. May not reach core/data: a scan is a suggestion the
                            user still has to accept.
  core/purchase/            The cart shared by the features that buy (ADR-0048): the batch
                            sheet, its words, the balance, the state of an attempt. Reads
                            the arena context; never core/db or core/network.
  core/testing/             Fakes, in-memory db factory, render helpers.

  features/roster/          RosterScreen, useRoster, roster UI types.
  features/player/          PlayerDetailScreen (Stats + Vs You), usePlayerDetail.
  features/playerForm/      PlayerFormScreen, usePlayerForm — add and edit a player.
  features/rosterBackup/    RosterBackupControls, useRosterBackup — the roster off this
                            device and back (ADR-0033). Rendered by /me, which composes
                            it with playerForm because a feature may not import another.

assets/fonts/               Cinzel, Barlow, JetBrains Mono (OFL) + licences
```

**Dependency rule, enforced in CI** by `eslint-plugin-boundaries` (or
`import/no-restricted-paths`), failing the lint job exactly as the Gradle task failed the build:
`features/*` may import from `core/model`, `core/common`, `core/design-system`, `core/data`,
`core/ocr`, `core/collection`, `core/purchase`. A feature may **never** import `core/db`, `core/network`, or another feature.
`core/model` imports nothing, and `core/ocr` imports only `core/model` and `core/common`.

This is the same boundary as the Kotlin proposal and it exists for the same reason: it is what
stops formatting logic and database row types leaking into components — the exact leak that makes
the "show every stat twice" rule impossible to test. The enforcement is genuinely weaker than
Gradle's, because it is lint-time rather than compile-time and can be silenced with a disable
comment. So the CI job is non-optional, the rule is `error`, and a disable comment on it is a
review conversation.

---

## 5. Domain model

```ts
// src/core/model — no React, no Drizzle, no Zod

export type PlayerId = string & { readonly __brand: 'PlayerId' };

export type StatKey = 'HP' | 'ATK' | 'DEF' | 'CRIT' | 'HIT' | 'SPD';

export interface Player {
  id: PlayerId; // stable server id — NOT the display name
  name: string;
  level: number; // the game's Lv. — identity, never a stat (ADR-0023)
  gameCode: string; // the game's #a984, stored without the sigil. NOT an identity
  rank: number; // absolute season rank, 1-based
  combatPower: number; // safe integer, < 2^53 (see §2.1)
  score: number; // the one field no screenshot supplies (ADR-0024)
  hp: number;
  atk: number;
  def: number;
  critBp: number; // percent x 10_000. 58.4127% -> 584127
  hit: number;
  spd: number;
}

export interface HeadToHead {
  viewerId: PlayerId;
  opponentId: PlayerId;
  wins: number;
  losses: number;
}

export const played = (h: HeadToHead): number => h.wins + h.losses;

export type RosterSort = 'RANK' | 'COMBAT_POWER' | 'MY_WINS';
```

Three notes.

`level` and `gameCode` are **not** stats and not identities (ADR-0023). Nothing sorts or compares
by them, and `PlayerId` stays server-issued: adopting a code read off a screenshot as a key would
make a mis-scan indistinguishable from a merge.

`PlayerId` is a **branded string** — the closest TypeScript gets to Kotlin's `value class`. It is
erased at runtime and costs nothing, but it stops a raw `string` (a name, a route param) being
passed where an id is required. Route params arrive from Expo Router as `string`, so
`app/player/[id].tsx` is the one place that brands them, after confirming the row exists.

`id` deserves the same note it did before. The prototype identifies players by name —
`DB.findIndex(x => x.name === p.name)` — and then indexes a _sorted_ array with that index. Two
players called "Skarn" break navigation, and any change to sort ordering breaks it silently. This
model uses a server-issued stable id from day one, and it is what the route is keyed on.

---

## 6. Formatting contract

"Every huge stat shown twice" is the product's core idea, so formatting is a tested module in
`core/common`, not template interpolation inside a component.

```ts
export type ShortUnit = 'BILLIONS' | 'MILLIONS' | 'SCIENTIFIC'; // "B" | "M" | "e9"

export interface StatFormatter {
  exact(value: number): string; // 2.418.904.113
  short(value: number, unit: ShortUnit): string;
  combatPowerShort(cp: number): string; // "3,08 M"
  critExact(bp: number): string; // "71,2043 %"
  critShort(bp: number): string; // "71,2%"
  deltaPercent(mine: number, theirs: number): string; // "+31,2%"
}
```

Behaviour ported verbatim from the prototype's `full()` / `short()`:

- `BILLIONS` — `v / 1e9`, then **2** decimals below 10, **1** decimal from 10 to <100, **0** at
  ≥100, suffix `" B"`.
- `MILLIONS` — `round(v / 1e6)`, grouped, suffix `" M"`.
- `SCIENTIFIC` — `v / 1e9` at 3 decimals, suffix `"e9"`.
- `combatPowerShort` — always `v / 1e6` at 2 decimals + `" M"`.

Three things this platform must decide explicitly:

- **Rounding.** Half-up, implemented in `core/common`, **not** `toFixed` — see §2.2 for the
  verified counterexample at the `9.995 B` boundary. Asserted by unit test at every boundary
  (`9.995 B`, `99.95 B`, `100 B`).
- **Separators.** Thousands are separated by a **dot** and decimals by a **comma**, matching the
  game's own screens (ADR-0025). Both characters are _stated_ — `createStatFormatter` takes them —
  rather than derived from a locale name: Hermes ships an `Intl` implementation but **coverage
  differs by platform and by ICU availability in the build**, and a build missing the requested
  locale formats under a default one instead of throwing. `Intl` is used only when its own grouping
  character matches the one the app chose; otherwise the hand-rolled grouper takes over. The locale
  argument survives because it still decides _where_ the groups fall, which is what `Intl` knows and
  the fallback does not.
- **Digit alignment.** The exact column is monospaced for visual alignment. JetBrains Mono handles
  it, and every numeric `<Text>` additionally sets `fontVariant: ['tabular-nums']` so a fallback
  font cannot make the column jitter mid-scroll.

`ShortUnit` is a user preference in MMKV (it is a design-time prop in the prototype), so the detail
screen needs a way to change it — currently there is no UI for that. See §9.

---

## 7. Data layer — offline-first

```
Remote API ──► sync task ──► SQLite (single source of truth) ──► useLiveQuery ──► UI
  (Phase 5)                   ▲
                   the add-player form (today, ADR-0021)
```

SQLite is the only thing the UI reads from. **The network never reaches a component — and neither
does TanStack Query's cache.** `useQuery`/`useMutation` own the sync call's lifecycle (retry,
backoff, "is a refresh in flight"); success writes rows. Screens subscribe to Drizzle's
`useLiveQuery`. Offline, cold-start and post-sync then take the same code path, and there is no
"is this stale?" branching in the UI.

This is the one architectural rule most likely to be violated by habit, because the standard React
Native reflex is to render `data` straight out of `useQuery`. Doing so here reintroduces exactly
the branching the offline-first design exists to delete, so it is called out in review and guarded
by the §4 boundary (a feature cannot import `core/network` at all).

**Live since Phase 5.** There is one mutation in the app — `syncMutation` in `core/data`, one key
and one scope — fired by two callers: `useRoster` on pull-to-refresh, and the periodic task in
`core/data/backgroundSync.ts`. Both run it on the one `QueryClient`, which lives beside the
repository in `core/data/arenaRepository.ts` because the task has no layout to reach it through.
There is no `useQuery` anywhere, and the mutation's `mutationFn` returns `void` — so there is no
cached data for a component to read even by mistake, which is this rule stated as a fact about the
wiring rather than as a convention to remember. `retry` is each caller's to set: 0 on the pull,
because somebody is watching it; 2 on the task, because nobody is, and `POST /v1/roster/sync`'s
idempotency is what makes that safe. The shared scope runs them one after another, never together.

```ts
export interface RosterRepository {
  observeRoster(sort: RosterSort, query: string): LiveQuery<RosterEntry[]>;
  observePlayer(id: PlayerId): LiveQuery<PlayerDetail | null>;
  observeViewer(): LiveQuery<Player | null>;
  /** Pull only. Still the background-safe path, and what syncRoster falls back to. */
  refresh(): Promise<Result<void>>;
  /** Push then pull, as one operation. This is what pull-to-refresh calls (ADR-0035). */
  syncRoster(): Promise<Result<void>>;

  // ADR-0020. The app writes players offline; an online database takes over later.
  createPlayer(draft: PlayerDraft): Result<Player>;
  updatePlayer(id: PlayerId, draft: PlayerDraft): Result<Player>;
  deletePlayer(id: PlayerId): Result<void>;

  // ADR-0033. The roster's only copy can leave the device, and come back.
  exportSnapshot(): RosterBackup;
  importSnapshot(text: string): Result<RosterBackupSummary>;
}
```

**Writes are local, and the sync knows it (ADR-0020).** Every `players` row carries an
`origin` of `REMOTE` or `LOCAL`. A refresh replaces the remote ladder wholesale, exactly as
above, and then re-seats the local rows underneath it — so a player entered by hand survives
a sync, and `rank` stays one contiguous 1..N list either way. Only `LOCAL` rows may be edited
or removed: a synced row would be overwritten by the next refresh, so accepting an edit to
one would be a promise the app cannot keep.

**The record survives a sync on the same terms as the row.** A `head_to_head` row is written
back whenever both of its ends still exist after the replace and the snapshot does not name
that pairing itself. Last-write-wins from server decides a pairing the snapshot _does_ name;
it does not decide the ones it is silent about, because there is no upload path (open
decision 1) and a match swiped in on this device exists nowhere else.

**The roster can leave the device (ADR-0033).** Everything above writes to one app-private SQLite
file on one phone, so an uninstall or a "clear data" tap is total loss. `exportSnapshot` reads the
whole ladder into a schema-versioned JSON document and the share sheet takes it; `importSnapshot`
reads one back, and it **replaces** rather than merging — the counterpart to `replaceRoster`, and
deliberately not the same function, because a sync is a partial view and a restore is not. The
document carries each row's `origin`, which is the one thing `RosterSnapshot` cannot say: a snapshot
comes from a server that has no opinion about which rows this device typed in, so restoring through
one would hand back a roster nobody may edit. Every refusal happens in `parseRosterBackup`, before
the writer opens its transaction, because that transaction's first statement deletes the ladder.

`PlayerDraft` carries neither an id nor a rank. Both belong to whoever stores the row — the
repository today, the server later — and letting a form supply either is how the rank
inconsistency at the end of this section gets reinvented.

Sorting and filtering belong in **SQL**, not in JS over an in-memory array. The prototype sorts a
14-element array in the render path; that stops being acceptable the moment the roster is a real
season ladder. Indices on `rank`, `combat_power`, and the h2h `wins` column; name search via
`LIKE` initially, FTS5 if the roster grows.

Migrations run once in the root `_layout.tsx` via `useMigrations`, gating first paint behind the
splash screen. `drizzle-kit`-generated SQL is committed, so schema drift is reviewable in a diff.

One product bug to resolve at this layer: the prototype's viewer has `rank: 12` while the roster
independently ranks 14 players 1–14, and reports `count = DB.length + 1 = 15`. The viewer and the
roster must come from **one** ranked list, with the viewer flagged rather than stored separately.

**Where the rows come from, today.** Nowhere but the user (ADR-0021). A new install opens on an
empty roster and is filled in by hand; there is no seed file and no `RosterSource`
implementation at all, so `refresh()` is a no-op rather than a fetch.

This replaces the Phase 2 bootstrap, which read a committed `assets/seed.json` through a
`localSeedRosterSource`. That existed to unblock UI work before a backend, and it did — Phases
1–4 were built against it. It outlived its purpose the moment the app could write its own rows,
and it was actively in the way: seeded rows are `REMOTE`, so the user could neither edit nor
delete the 15 players sitting above the ones they added.

The `RosterSource` port stays in `core/common`, unimplemented. It is the seam Phase 5 fills, and
the repository still takes it — optionally — so that phase adds an argument rather than a
concept.

---

## 8. Presentation

Unidirectional data flow. The Kotlin proposal's ViewModel is a **hook** here; the contract it has
to honour is identical, and stating it as a contract matters more than the mechanism.

```ts
type RosterUiState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string; canRetry: boolean }
  | { kind: 'empty'; query: string } // search matched nothing
  | {
      kind: 'ready';
      viewer: ViewerCardUi;
      rows: RosterRowUi[];
      sort: RosterSort;
      query: string;
      isRefreshing: boolean;
    };
```

Rules:

- A screen consumes exactly one `useRoster()` returning `{ state, onEvent }`. The state is a
  discriminated union, so an impossible combination (`error` _and_ `rows`) cannot be represented —
  this is what the Kotlin `sealed interface` bought, and it ports directly.
- UI state holds **pre-formatted strings**. A component never calls the formatter. This is what
  makes formatting testable without rendering, and it is what the §4 boundary protects.
- No SQLite row types and no Zod DTOs above `core/data`; the hook maps to `*Ui` types.
- Search input is local component state, debounced (~250 ms) into the query that drives SQL.
  Keystroke latency must never wait on a query round-trip.
- The row component is memoised; the screen is not. Roster rows re-render on every list update
  otherwise, and the roster is the surface where that shows.
- **The `empty` state carries the header.** The union above is the shape as first sketched; the
  implemented one gives `ready` and `empty` a shared `header` (the viewer card, the registered
  count, the season label and the active sort), because the header stays whatever the rows do: since
  the redesign it scrolls as the list's header, above the rows or the empty message. A search that matches nothing must not take the search field down with it —
  that is defect 5 again, one level up. See ADR-0018.

The prototype has no loading, empty, or error state — searching for a non-existent player yields a
blank screen. Those three states are new work, not porting work, and are budgeted as such.

---

## 9. Open decisions — these need answers

Ordered by how much rework a late answer causes. **Items 1–5, 7–9 are unchanged from the Kotlin
proposal** — they are product questions, and the framework has no opinion on them.

1. **Is there a backend, and what is it?** Everything in §7 assumes a REST roster endpoint. If the
   data comes from a game client, a scraped source, or manual entry, the network module changes
   shape entirely. _Phases 1–4 were built against a local seed so this could be answered late
   without stalling; that seed has since been removed and the app is filled by hand
   (ADR-0021), which stalls nothing either._ **New sub-question:**
   the contract must state the maximum stat magnitude (§2.1), and whether values above 2^53 will
   ever be sent — if so they transport as strings.
   **Answered in part, 2026-08-24: the source is manual entry, for now.** The app is populated
   by hand (ADR-0020) and an online database takes over later. So `LOCAL` rows are the content
   rather than a workaround, and Phase 5 needs a **push** direction it is not currently
   budgeted for. What the remote contract looks like is still open; what fills the app today is
   not.
   **Answered, 2026-09-15 (ADR-0035): a self-hosted REST service.** A Fastify + PostgreSQL
   service, deployed as three Docker containers (`app`, `db`, `caddy`) on the owner's own VPS,
   with the contract written down first in `backend/openapi.yaml`. An account identifies a
   roster owner — not a login; ADR-0022's local `viewerId` is unchanged — via an API key and a
   one-time recovery code for pairing a second device. `GET /v1/roster` returns the
   `RosterSnapshot` shape §7 already promises; `POST /v1/roster/sync` is the push direction this
   decision was waiting on, keyed by a client-generated id so a new `LOCAL` row's `origin` can
   flip to `REMOTE` in one round trip. `core/network` now holds the client half (DTOs, mappers,
   error taxonomy, `RemoteRosterSource`); wiring the push half into `arenaRepository` and
   `useRoster` is the Phase 5 work that remains.
2. **How large is a real roster?** 14 rows needs nothing. 10 000 rows needs cursor pagination,
   FTS5, and a different sort strategy. This decision changes Phase 3 materially.
3. **How is "your avatar" identified?** Login? A locally chosen player? A device-bound profile?
   This determines whether there is an auth story at all — currently none is budgeted.
   _Both screens now degrade rather than break without an answer: the roster renders with no
   hero card, and the detail screen renders the full stat book with a Vs You tab that says it
   has nothing to compare against (ADR-0018, ADR-0019)._
   **Its shape was decided on 2026-08-24:** the viewer is chosen on a screen of
   its own, laid out like the add-player form but **edit-only** — no create, no delete. You edit
   who you are; you do not invent or remove yourself. The consequence for work in flight was a
   prohibition: the add-player form must not grow a "this is me" control, because that would
   settle this decision as a side effect of an unrelated feature.
   **Answered for the offline app (ADR-0022): a locally chosen player.** That screen exists at
   `/me`. It lists the roster and asks which row is you, stores the answer in `core/prefs`, and
   then edits that player's stats — so `setViewerId` now has two callers, the sync and the user.
   There is still **no auth story and none is budgeted**: this answers "which row is you on this
   device", not "who are you to a server". A backend that issues identities supersedes the
   preference; the seam is one function, not a screen.
4. **Where does head-to-head data come from?** It cannot be derived from roster stats; something
   must record match outcomes.
5. **AA contrast fix — approve or waive?** §2.4 requires either raising the faint tiers to α ≥ 0.50
   (a visible change from the prototype) or an explicit, documented waiver.
6. **iOS: in or out?** _New, and the reason this decision exists at all._ React Native makes iOS
   reachable, but it is not free: an Apple Developer account, a second store listing and review
   cycle, iOS-specific insets and back-gesture behaviour, `Intl`/ICU verification on a second
   engine, and a second device matrix in QA and CI. Estimated **+6 to +8 days** on top of the
   roadmap, almost all of it in Phases 6 and 7 rather than in feature work. The architecture stays
   iOS-capable either way — no platform forks in feature code, `Platform.select` confined to
   `core/design-system` — so this can be answered as late as Phase 6, but not later.
7. **Does `shortUnit` become a user-facing setting?** It is a design-time knob today. If yes, a
   third screen (Settings) enters scope.
8. **Season semantics.** _Half-answered in Phase 3 (ADR-0018)._ The label is no longer hardcoded:
   the season travels on `RosterSnapshot` from the source, and the roster header renders nothing
   at all before the first sync. What is still open is **history** — today one season replaces the
   last, and nothing records that a previous one existed.
9. **Localisation scope.** English-only ships faster; the number formatting above is built to
   handle locales either way, but the copy is not.
10. **OTA update policy.** _New._ EAS Update can ship JS-only fixes outside store review. That is a
    real operational benefit and a real governance question: who may publish, to which channel, and
    what the rollback procedure is. Needs an answer before the first external build, not after.

Fonts are _not_ an open question: Cinzel, Barlow, and JetBrains Mono are all SIL Open Font License,
so they can be bundled in `assets/fonts` and loaded via `expo-font` offline, without a licence
purchase or a runtime font-service dependency.

---

## 10. Testing strategy

| Layer                | Tool                                     | What it protects                                                                                                                                      |
| -------------------- | ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Formatting & domain  | Jest, plain Node (no RN preset)          | The safe-integer and `critBp` correctness from §2 — including explicit regression tests at `Int32.MAX + 1` and at `Number.MAX_SAFE_INTEGER`           |
| Contract             | Zod schema tests                         | That an unsafe integer, or a float in an integer field, is **rejected** rather than coerced                                                           |
| Queries              | Drizzle against `better-sqlite3` in Node | Sort and search correctness at the SQL layer, with no emulator and no device                                                                          |
| Repository           | Fakes from `core/testing`                | Offline behaviour, refresh failure handling                                                                                                           |
| Hooks                | React Testing Library `renderHook`       | State transitions, incl. the empty/error states the prototype lacks                                                                                   |
| Components & screens | React Native Testing Library             | Rendering, navigation, search, sort, tab switching — queried by accessibility role and label, so the Phase 6 a11y work is exercised by the same tests |
| Visual               | **Maestro on-device screenshots**        | That the exact + rounded pair both render unclipped, at 200 % font scale                                                                              |
| Flows                | Maestro                                  | Roster → detail → Vs You → back                                                                                                                       |

**The visual layer is a genuine regression from the Kotlin plan, and is called out rather than
buried.** Roborazzi rendered Compose components to PNGs on the JVM — no emulator, seconds per run,
cheap enough to gate every PR. React Native has no equivalent: the component tree becomes pixels
only on a device or simulator. The options, and why the pick:

- **Jest snapshot tests are not a substitute.** They serialise the element tree, so a clipped or
  ellipsised number produces an identical snapshot. Given the product's promise is "the number is
  visible in full", snapshots would give false confidence precisely where it matters most. Used
  only for cheap structural regressions, never as the visual gate.
- **`react-native-web` + Playwright** would restore JVM-like speed, but it tests a different
  renderer than production ships, and text layout — the exact failure mode in question — is where
  web and native diverge most.
- **Maestro screenshots on a CI emulator** are slower (minutes, not seconds) and need a device
  image, but they measure the real thing.

Decision: Maestro, on a fixed emulator profile, at default and 200 % font scale, against a
player the flow enters by hand with the widest values the product can hold. It runs on PR; if it proves too slow it moves to a merge-queue or
nightly gate — but it does not get replaced by snapshots.

---

## 11. Quality gates and CI

- **Static analysis:** ESLint (`eslint-config-expo` + `@typescript-eslint`), Prettier, and
  `tsc --noEmit` under `strict`. `toFixed` is banned inside `core/common` by a
  `no-restricted-syntax` rule whose message names §2.2.
- **Boundary check:** `eslint-plugin-boundaries` at `error`, failing CI if a `features/*` file
  imports `core/db` or `core/network` (§4).
- **Dependency hygiene:** `expo-doctor` in CI — it catches the version-mismatch class of failure
  that SDK upgrades produce, which is otherwise diagnosed by hand at native build time.
- **CI (GitHub Actions):** on every PR — typecheck, lint, boundary check, unit + query + component
  tests, `expo-doctor`, and an EAS Build of the development profile. Maestro flows and screenshots
  on an emulator.
- **Release:** EAS Build (production profile), Hermes bytecode, R8 for the Android native shell,
  App Bundle output, Sentry sourcemap upload wired into the build, EAS Submit to the Play internal
  track, and EAS Update channels for JS-only fixes under the §9.10 policy.
- **Performance budget:** roster scroll with no dropped frames, asserted against a 1 000-row seed
  rather than checked by hand. **Cold start: < 2.0 s** on a mid-tier device, to first meaningful
  paint. This is a deliberate loosening of the Kotlin plan's 1.5 s: RN additionally pays for Hermes
  bytecode load, JS bundle evaluation, and runtime init before the first render. Setting 1.5 s here
  would be a budget the framework fails by construction, and a budget that is routinely missed
  stops being a gate. Font preloading and migration-on-boot both land inside this window, so both
  are measured rather than assumed.
