# Checkpoint 10 — Final review

Opened 2026-12-17, branch `feature/application-design-restyle`, app code at `fe2971a`. Master prompt §14–§16. This
checkpoint reviews and reports; it changes no code. The map is [HANDOFF.md](HANDOFF.md).

## The deliverables (§14)

| #   | Deliverable                 | Where                                                                                          |
| --- | --------------------------- | ---------------------------------------------------------------------------------------------- |
| 1   | Audit                       | [CHECKPOINT_1.md](CHECKPOINT_1.md), [CHECKPOINT_2_AUDIT.md](CHECKPOINT_2_AUDIT.md)             |
| 2   | Screen inventory            | CHECKPOINT_1.md                                                                                |
| 3   | UX analysis                 | CHECKPOINT_2_AUDIT.md                                                                          |
| 4   | Three style proposals       | [CHECKPOINT_3.md](CHECKPOINT_3.md), `mockups/directions.html`                                  |
| 5   | Recommended direction       | CHECKPOINT_3.md, [CHECKPOINT_4.md](CHECKPOINT_4.md)                                            |
| 6   | Design system               | [CHECKPOINT_5.md](CHECKPOINT_5.md)                                                             |
| 7   | React Native specifications | CHECKPOINT_5.md §6, [CHECKPOINT_8.md](CHECKPOINT_8.md)                                         |
| 8   | Component library           | `src/core/design-system`, shown in the Catalogue                                               |
| 9   | Mockups                     | `mockups/screens.html`, [CHECKPOINT_6.md](CHECKPOINT_6.md), [CHECKPOINT_7.md](CHECKPOINT_7.md) |
| 10  | Before / after              | [CHECKPOINT_9.md](CHECKPOINT_9.md), a table (owner: no images)                                 |
| 11  | Implementation              | CHECKPOINT_8.md. **Two approved items are not in the app: R1 and R2 below**                    |
| 12  | Files modified              | [CHECKPOINT_10_FILES.md](CHECKPOINT_10_FILES.md)                                               |
| 13  | Components created          | Below                                                                                          |
| 14  | Test report                 | CHECKPOINT_9.md, "Test report"                                                                 |
| 15  | Regression report           | CHECKPOINT_9.md, "Regression report"                                                           |
| 16  | Fable's final evaluation    | Below, "Parere di Fable (advisor)": **the model that answered is not Fable**                   |

### Components created (deliverable 13)

- **Design system (32):** `AppBar`, `BootFailure`, `BottomBar`, `CompareLine`, `CountStepper`, `Dialog`, `FilterChip`,
  `Icon`, `IconButton`, `InsetGroup`, `KeyboardInset`, `ListRow`, `Meter`, `NavRow`, `Notice`, `PageSection`,
  `PinnedBar`, `PushedScreen`, `RecordText`, `SearchInput`, `SelectToggle`, `SelectableRow`, `SelectedBlock`,
  `SelectionBar`, `Sheet`, `StatLine`, `StateViews` (`EmptyState`, `ErrorState`, `LoadingState`), `StatusLine`,
  `ThemedButton`, `ThemedField`, `Toast`, `UnderlineTabs`; 16 icons under `icons/`. `ThemedText` is a rename.
- **Features (7):** `YouAccountRow`, `YouWalletRows`, `YouPlayerRow`, `YouAvatarRow`, `YouBackupRow`, `ViewerRow`,
  `ListingRow`.
- **Routes (4):** `src/app/you/index.tsx`, `avatar.tsx`, `wallet.tsx`, `backup.tsx`.
- **Built and used only by the Catalogue:** `Toast` (R1) and `InsetGroup`.

## What was looked at for this review

Fresh captures on the throwaway emulator (`nc_throwaway`, never paired; debug build on Metro, code at `fe2971a`), not
committed. The Maestro screenshots were not used: they predate the last two fixes.

- **1×, dark and light:** roster, Collection, Upgrade (before a read), You and its avatar, wallet and backup pages, the
  new player form.
- **1×:** player detail (Stats in both schemes, "Vs you" in light), the Market sheet with nothing on sale (light),
  Offers before a search (both), the end of the Items list (light).
- **360 dp / 200 %, dark:** roster, Collection, Upgrade, You, the wallet page, the form with the keyboard.
- **Not captured now** (seen in Checkpoint 9 or earlier, or never): filled Upgrade and Offers results and their bars,
  the planner, the purchase cards, the gate, boot failure, `/account`, Not found, the picker.

## The review (§16 and the approved decisions)

**What holds.** One app bar, one tab style, hairline lists and one button family across every captured screen. No
captured screen shows more than one filled action. Dark and light are equal in structure and both readable. At 200 %
nothing captured is clipped horizontally. The roster, the detail and the You hub read as designed from nothing: the
principle of §16 is met there.

**What does not.** Listed by weight.

- **R1 — Toasts were approved and never placed.** `CHECKPOINT_5.md` §7 decision 10 ("Toast replacing today's inline
  status text after an action"). `Toast` exists and only the Catalogue draws it. `CHECKPOINT_8.md` (step 3) left
  "placing the `Toast`" for the screens that use it; none did. `mockups/screens.html` never mentions a toast, so the
  approved mockups do not say where one goes.
- **R2 — The "Costumes" heading was decided and is not in the code.** `CHECKPOINT_6_DECISIONS.md` decision 8. The
  family heading is `Items ${first three digits of the item id}…` and no "Costumes" string exists in `src`. Read from
  the code; the costume group was not seen on screen. A heading made of an id prefix is weak for every family.
- **R3 — A caveat is drawn as an error.** "The chain lists 18 unlocked collections that this list does not include" is
  red with the alert icon, on all three Collection tabs, and is the loudest thing on the screen. Checkpoint 5 gives
  `warning` to "stale data, soft failures"; no screen uses that tone. The red dates from before the redesign.
- **R4 — Accent on prose.** The Offers line "68 pieces you hold are under a target…" is accent green. Checkpoint 5
  keeps accent for the filled action, the selected tab, links and the focus ring, and §5 says "no persistent green
  state"; this line is both.
- **R5 — Collection is still a long head before the list.** Title, tabs, meter, three notes, filters, sort and legend:
  the first collection starts past half the screen at 1× and none is visible at 200 %. The owner chose to keep the
  prose inline (decision 6), so this is the cost of that choice, not a defect.
- **R6 — Lower-case fragments** beside sentence-case labels: "Filters any", "never fought", "you lead". "Filters Open"
  reads as the state of the panel rather than the filter in use.
- **R7 — "you lead" on 0 against 0** in "Vs you". Intended since `f801c8c`; still reads wrong.
- **R8 — Two buttons with one name.** On the wallet page both limits have a button labelled "Save limit" (and "Remove
  limit" when set) with no `accessibilityLabel`: out of their place on screen, as in a list of controls, they cannot
  be told apart. Read from `KeystoreSection.tsx` (same on `origin/main`, so it predates the redesign); not tried with TalkBack.

**Verdict.** The redesign meets its aim on the shell, the roster, the detail, the form and the hub; Collection is the
weakest screen (R3–R5). It should not be called complete while R1 and R2 are open: each needs either the work or the
owner's decision to drop it. It has not run on a physical phone.

## Open items, all of them

Nothing here is fixed by this checkpoint.

### Needs the owner's decision

| Item                                                                      | From        |
| ------------------------------------------------------------------------- | ----------- |
| R1 toasts: place them, or drop decision 10                                | This review |
| R2 "Costumes" heading: add it, or drop decision 8                         | This review |
| R3, R4 tones: `warning` for the caveat, neutral for the Offers line       | This review |
| Picker failure has no "Try again" (new behaviour and a string)            | CP8 step 11 |
| "Record vs you" heading of the record error: not in the approved copy     | CP8 step 9  |
| What is pinned after an unknown purchase outcome ("Buy for real" returns) | HANDOFF     |
| R8 distinct spoken names for the two limit buttons (new strings)          | This review |
| Close the HANDOFF item "Upgrade alternate"? It looks done (see below)     | This review |
| `expo-sqlite` built from source (needed for `x86_64` only)                | CP9         |
| ADR-0018: the CP8 step 5 log says it needs an amendment; none is written  | CP8 step 5  |

ADR-0033 and ADR-0038 are amended and ADR-0051 is written: that part of the "ADR notes owed" item is done.

### Known, not fixed

- W3 tabs scroll away with the header at 200 %; W6 a text size changed while the app is open leaves text clipped; W8 the
  "↑ Top" pill covers a button at 2× (accepted as built); W11 one offer under a Korean name.
- Roster at 360 dp and 1.45×: the viewer card breaks the name inside the word.
- Cinzel's accented capitals clipped at large sizes; light skeletons faint.
- `useUpgradeMarket.ts` has the fresh fallback object that crashed Offers; not reproduced there.

### Never checked

iOS (cannot be built here); an arm64 or EAS build; the owner's phone; a floating keyboard; a sheet's passphrase field;
a cutout or landscape; live loading on a slow network; the gate's secrets screen; TalkBack beyond the six surfaces of
CP9 step 5.

On the Upgrade alternate: the captured screen has "Ceilings and bargains · default" and "Changing grade 7 clears what
has been read". The parts that show only after a read were not seen today.

## Parere di Fable (advisor) — Checkpoint 10

**The model that answered is Opus 5.5, not `claude-fable-5-2`**: it is the advisor the owner set for this session. It
was consulted before the review and on the draft.

| Its point                                                                       | Handling                                  |
| ------------------------------------------------------------------------------- | ----------------------------------------- |
| The checkpoint reviews and reports; no code, no commit without the owner's word | Accepted                                  |
| Index the deliverables; take the file and component lists from git              | Accepted                                  |
| One ledger of open items, split by state                                        | Accepted                                  |
| Judge the app, not the logs; the old screenshots are stale                      | Accepted: fresh captures on the throwaway |
| Keep the required section title and say which model answered                    | Accepted                                  |
| Check R1 before it heads the review (deferred at step 3? drawn in the mockups?) | Accepted: R1 now says both                |
| R4 rests better on "no persistent green state" than on "reads as a link"        | Accepted                                  |
| Check whether the two "Save limit" buttons have distinct spoken names           | Accepted: they do not; added as R8        |
| The stale Upgrade item is a decision, not a note                                | Accepted: moved to the table              |
| Ask the owner whether to run the final evaluation again with Fable              | Left to the owner                         |

It did not give a judgement of its own on the design beyond these points; the review and verdict above are Sonnet's.
