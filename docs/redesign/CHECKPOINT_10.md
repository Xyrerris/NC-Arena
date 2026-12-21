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
| 11  | Implementation              | CHECKPOINT_8.md. R1 (toasts) and R2 (costumes) are placed since                                |
| 12  | Files modified              | [CHECKPOINT_10_FILES.md](CHECKPOINT_10_FILES.md)                                               |
| 13  | Components created          | Below                                                                                          |
| 14  | Test report                 | CHECKPOINT_9.md, "Test report"                                                                 |
| 15  | Regression report           | CHECKPOINT_9.md, "Regression report"                                                           |
| 16  | Fable's final evaluation    | Below, "Parere di Fable 5.2", three passes, the last on the dry runs, single and batch         |

### Components created (deliverable 13)

- **Design system (32):** `AppBar`, `BootFailure`, `BottomBar`, `CompareLine`, `CountStepper`, `Dialog`, `FilterChip`,
  `Icon`, `IconButton`, `InsetGroup`, `KeyboardInset`, `ListRow`, `Meter`, `NavRow`, `Notice`, `PageSection`,
  `PinnedBar`, `PushedScreen`, `RecordText`, `SearchInput`, `SelectToggle`, `SelectableRow`, `SelectedBlock`,
  `SelectionBar`, `Sheet`, `StatLine`, `StateViews` (`EmptyState`, `ErrorState`, `LoadingState`), `StatusLine`,
  `ThemedButton`, `ThemedField`, `Toast`, `UnderlineTabs`; 16 icons under `icons/`. `ThemedText` is a rename.
- **Features (7):** `YouAccountRow`, `YouWalletRows`, `YouPlayerRow`, `YouAvatarRow`, `YouBackupRow`, `ViewerRow`,
  `ListingRow`.
- **Routes (4):** `src/app/you/index.tsx`, `avatar.tsx`, `wallet.tsx`, `backup.tsx`.
- **Built and used only by the Catalogue:** `InsetGroup` (`Toast` was too until R1 was placed, in the two market reads).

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
- **R2 — The "Costumes" heading was decided and has almost nowhere to appear.** `CHECKPOINT_6_DECISIONS.md` decision 8.
  With the game data read, the Items view groups equipment by kind ("Grimoire", seen on screen) and counts costume and
  material slots in a note, "not in this list yet". The `Items 1xx…` heading (`toItemLines`) is the fallback for an
  empty equipment catalog, not reproduced. The mockup drew a "Costumes" group of bare ids under the equipment; listing
  costumes there would be new behaviour. An earlier version of this review said every family heading was an id prefix:
  that was wrong.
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
weakest screen (R3–R5). R3 and R4 were drawn that way in the approved mockups (`screens.html`, the header notices and
the Offers figure), so they are choices to reopen, not build errors. R1 is placed for the two market reads (see "Fixed after that: R1"). It has not run on a physical phone.

## Open items, all of them

Nothing here was fixed by this checkpoint itself; N19, N20 and N24 were fixed afterwards (below).

### Needs the owner's decision

None left: every row has been decided or done (below).

ADR-0033 and ADR-0038 are amended and ADR-0051 is written: that part of the "ADR notes owed" item is done.

### Known, not fixed

- W3 tabs scroll away with the header at 200 % (an observation: no decision asks for fixed tabs there); W6 a text size
  changed while the app is open leaves text clipped until a relaunch (cause not traced, a lead is in "Closing"; `src`
  has no module-scope read of the font scale or the window, so it is not a size computed once).
- Cinzel's accented capitals clipped at large sizes: only the player's name on the detail screen carries user text in
  Cinzel, and there is no accented name on the paired emulator to see it with, so `displayName`'s leading is not retuned
  blind.
- Light skeletons are faint: they use `fill` (ink at 7 %), which the approved palette gives to every decorative
  placeholder, chips included; not retuned.

### Fixed after that, from "Known, not fixed" (2026-12-18)

- **`useUpgradeMarket.ts`:** the read that grade 7 interrupted stayed "running" until Stop when the grade was switched
  back (the hook's cleanup aborted the read and left the phase). It now ends the read as STOP does, and the empty
  outcomes are one shared object, as in Offers. A test interrupts a read that never answers and fails without the fix.
- **Roster at about 360 dp and 1.45×:** a list row now stacks its trailing block under the text from 1.3× on a window
  of 380 dp or less (`stacksAt`), not only from 1.5×; the viewer's name was broken inside the word because the hero
  figure took the width. Seen on the emulator at 640 dpi and 1.45×: "Xyrerris" whole, the figure under it.
- **W11** (a Korean offer name) is item data, not a defect: the game's `CostumeItemSheet`, `MaterialItemSheet` and
  `ConsumableItemSheet` carry an English or a Korean `_name` (ADR-0044, "Where item names are"; `otherItems.ts`), the
  app shows what the sheet says, and the approved mockup draws the same Korean name. Closed.
- **Scope of the row change:** `stacksAt` is read only inside `ListRow`; its callers (the roster rows, the viewer
  row, the picker's rows, the catalogue) hand it content and place nothing by a threshold of their own. The other
  components that read `STACK_FONT_SCALE` (bars, sheets, `SelectableRow`, `AppBar`) are separate and keep 1.5×. This
  departs from Checkpoint 5 §2 (stack at 1.5×) for list rows on narrow windows only.

### Never checked

iOS (cannot be built here); an arm64 or EAS build; the owner's phone; a floating keyboard; a sheet's passphrase field under a soft keyboard;
a cutout or landscape; live loading on a slow network; the gate's secrets screen; TalkBack beyond the six surfaces of
CP9 step 5.

On the Upgrade alternate: the captured screen has "Ceilings and bargains · default" and "Changing grade 7 clears what
has been read". The parts that show after a read were seen later (see "Decided by the owner").

## Parere dell'advisor, primo giro (Opus 5.5)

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

## Parere di Fable 5.2 (advisor) — Checkpoint 10

Run again on 2026-12-17 at the owner's request. The model is `claude-fable-5-2` **according to the owner's `/advisor`
setting**; the advisor said it cannot verify this itself.

**Evidence it had:** this report, `CHECKPOINT_5.md` §4–§7, the decisions of checkpoints 5–6, master prompt §11 and §16,
14 captures in the first pass and 13 more in the second (filled Offers and Upgrade results, the planner, the purchase
bars and sheets). The second pass is below; the scores are for both.

| §11 score     | /10 | Why                                                                                  |
| ------------- | --- | ------------------------------------------------------------------------------------ |
| Visual design | 7   | Clear identity, both schemes equal; Collection and the colour meanings pull it down  |
| UX            | 6   | Prose and status before the action, statements repeated, the approved toasts missing |
| Coherence     | 6   | The shell is uniform; the content inside it is not                                   |
| Usability     | 7   | Targets, contrast and 200 % hold; at 200 % Collection and Upgrade open on no content |
| Overall       | 7   | Reads as designed from scratch on four screens, not on Collection                    |

- **Pass:** roster, detail (Stats), You hub, new player form, Market sheet.
- **Pass with notes:** "Vs you", Upgrade before a read, wallet page.
- **Weak:** Collection, all three tabs. It first returned them to Sonnet (§11), then withdrew that: what is weak there is
  as approved, so it is the owner's to reopen.

It agreed with R1–R8 (R2 as corrected above) and added these. "Drawn" means the approved mockups show it the same way.

| #   | Finding | Against the mockups |
| --- | ------- | ------------------- |

N3's second button is a logged deviation (`CHECKPOINT_8.md`, "Every row keeps its action button").

**It also noted:** "one app bar" above is overstated. Pushed screens have three header patterns: a bar title (You),
"Cancel" over a large title (form), and no title (detail).

**Withdrawn by the advisor after checks:** the sheet's missing drag handle (the mockup has none, `Sheet.tsx`); CP in "M"
beside stats in "B" (`combatPowerShort` is millions by contract); the header repeating on Offers (the mockup shares it);
accent on rank numerals and kind headings (drawn).

### Second pass: the money flow

Run the same day on the throwaway emulator (`nc_throwaway`), code at `fe2971a`. The searches read the live market;
nothing was saved or bought, and no keystore or limit was set. **So the passphrase field, the confirmation and the
result of a purchase were not seen here** (`CHECKPOINT_8.md` logs what was seen of them when they were built).

The scores hold: 7 / 6 / 6 / 7, overall 7.

- **Pass:** Offers results, the selected state, the purchase bar at 1× and 200 %.
- **Pass with notes:** Upgrade after a read, the batch sheet, the ceilings panel.
- **Weak:** the planner (both states) and the "Before buying" card.

| #   | Finding | Against the mockups or the log |
| --- | ------- | ------------------------------ |

Also: **W8 happens at 1×**, not only at 2×: "↑ Top" covers a row's "Select" in Offers. The over-the-ceiling count is not
grouped ("8522 offers").

**N19 (this review, not the advisor's):** two Upgrade rows read identically ("Valkyrie Armor +3 · Normal · 1 NCG", same
figures, no seller), so nothing tells them apart before selecting one.

### Third pass: past the keystore gate (dry runs)

Same emulator, same code, afterwards. The owner pasted the keystore and typed the passphrase; per-purchase and batch
limits were both 20 NCG. Real purchases are off in this build. **Seen: a single dry run and a batch dry run (4 pieces,
6 NCG), end to end; the selection survives the batch.** Not seen on screen: the live path, a refusal (read in code
only), a wrong passphrase, a sold piece and the group split.

Fable: the flow past the gate is honest and legible; the weak spots are feedback and identity, not safety. Scores
unchanged, overall 7 (UX 6).

| #   | Finding                                                                                                      | By          |
| --- | ------------------------------------------------------------------------------------------------------------ | ----------- |
| N20 | Over a limit, nothing warns: a 55 NCG card and a 26 NCG batch still offer the button, the limit line is grey | This review |
| N24 | Near-twin offers reach the confirmation: the card shows no CP or free raise, batch rows show no seller       | Fable       |

N20 is not a hole: both limits are enforced (`purchasePolicy.ts`, `checkBatch`). The batch refusal comes only after the
passphrase has been typed and has opened the keystore (`useBatchPurchase.ts`).

Also seen once, not investigated: the Offers results were gone after a visit to Upgrade, and the search had to be run
again.

### Fixed after the passes: N19, N20, N24

- **N20:** over a limit (or with none set on the card) the reason is said and no passphrase field or button is offered,
  in the card and in the batch sheet. The sentences are the ones the rules already used; no new copy. In the batch, a
  piece over the per-purchase limit is marked on its own row before anything is typed (and with no per-purchase limit
  the sheet says so and offers nothing), instead of being skipped silently when it runs.
- **N24:** the card and every batch row show "CP … · seller …". A raised offer's card also says what the level it
  is sold at means (the same sentence the offer sheet already used).
- **N19:** Upgrade rows show the same line, and it is in the spoken "Select" label.

Checked: `npm run verify`. On the emulator at 1× the Upgrade rows and both over-limit states; at 200 % the card of a
raised offer over a limit of 10 NCG (note, CP and seller, the refusal and only Back) and, before, the Upgrade rows and
the batch sheet under its limit. Not seen on the emulator: the per-piece mark inside the batch sheet and the batch over
its limit at 200 % (the market had nothing under the ceilings by then); both are covered by the Jest tests.

### Fixed after that: N11, N13, N14

- **N14:** where a limit or the keystore is missing, the card (no limit per purchase, no keystore) and the batch
  sheet (no limit of either kind, no keystore) have "Open You", beside Back. It closes the sheet and opens the wallet
  page under You ("Keystore and purchases", where the limits and the keystore are set); Back there returns to the
  list with the results and the selection as they were. The label is the existing "Open You". Over a limit it offers
  nothing: that is a refusal, not something missing. The sheets' owners do the navigation; `core/purchase` takes a
  callback and imports no router.
- **N13:** the purchase card names the item once, as a title, and no longer says "This would buy … for … NCG"
  (the price, the lot line and the count note say it, and the confirmation says it again when paying). Back and the
  header Close both still dismiss in the default mode: Back is drawn, and a counted piece with several lots needs it.
- **N11:** the planner's total is a title line, like the price on the card and the batch total.

Checked: `npm run verify`; on the emulator at 1× the batch sheet with no keystore (the piece over the limit marked,
the note, "Open You", the wallet page, and Back to the same list and selection) and the card over a limit (name as a
title, no sentence, no "Open You"). Not seen on the emulator: the card without a keystore or without a limit, the
planner total, 200 %.

### Fixed after that: N15, N16, N17

- **N15:** Upgrade's filters (grade, slot, Only raised) are folded to one "Filters" line that says what narrows the
  list ("any" when nothing does), the same fold as the Collection's, so the offers start higher after a read. "Read 78
  of 78 items." is still there: moving it is R1 (toasts), which is the owner's decision.
- **N16:** an Offers row shows a chevron after its price: the body opens the purchase, "Select" selects. Upgrade rows
  have none, because there the body selects. "(free raise to +2)" still sits in the price line.
- **N17:** "Ceilings and bargains" has "Edit" and the chevron in both states (it showed the word closed and the chevron
  open), the same chevron as the Collection's filters. A threshold's default is said once, in the hint under the field
  ("Now 6. Leave empty for the default."), no longer again as the empty field's placeholder.

Checked: `npm run verify`; on the emulator at 1× Upgrade after a read (the filters line, the two folds opened) and the
Offers rows with their chevron. Not seen: Upgrade's rows with the folded filters at 200 % and a filter chosen from the
opened fold (the market had nothing under the ceilings), and the Offers rows at 200 %.

### Fixed after that: N10, N18

- **N10:** a skill is said in words as "with skill" wherever it is typed: the planner's "★ skill" and the market
  sheet's "· skill" now read "· with skill", as in Items. The Collection keeps its drawn diamond, which has its legend
  ("Marks a piece that needs a skill") and is not text. Two notations are left, the diamond and the words, down from
  four; they need different places (a mark on a dense line, a phrase in a sentence).
- **N18:** the Offers selection bar says "pieces selected" and "Review and buy the selected pieces", as the batch sheet
  and Upgrade do. "bargain" under an Upgrade row is "Bargain". The batch sheet's line about selected _offers_ left out
  stays: it is about offers with several lots, which the batch cannot buy.

Checked: `npm run verify`. Text only; not looked at on the emulator.

### Fixed after that: N12, N21

- **N12:** a planner row has the piece's name on its first line and, under it, the experience, the skill and "worn" in
  smaller type, instead of five facts on one dotted line. The chosen piece is shown the same way.
- **N21:** in a dry run a batch row says "checking and signing…" while it works; "checking, signing, waiting for the
  chain…" is kept for a real purchase, the only one that waits for the chain. Rows of one group still work together,
  because a group is one payment. Not covered by a test: the working state lasts too briefly to hold in one.

Checked: `npm run verify`; on the emulator at 1× the planner's list and its chosen piece (two lines each), where the
total from N11 is also seen as a title line. Not seen: the batch row while it works, and 200 %.

### Fixed after that: N22, N23

- **N22:** in a dry run each batch row says only "Checked and signed."; the group's one transaction id is said once,
  on the closing line: "2 pieces checked and signed. Nothing was sent (0x…)." The repeated "nothing sent" and the same id
  on every row are gone. The single card is unchanged: it has one id.
- **N23:** once a dry run has finished, the single card drops the passphrase field and the "Try" button, as the batch
  sheet already did; only the way back is left. A wrong passphrase or a problem keeps both, to try again. Titles are
  unchanged: "Before buying" and the batch title are fixed copy and were not touched.

Checked: `npm run verify`. Not looked at on the emulator.

### Fixed after that: N8, N9

- **N8:** the Collection header no longer ends "· mimir" and "· node": it says "Updated just now" and "Inventory read just
  now" (the source was the implementation word the finding meant). Also "the node" is "the network" in the four sentences a person can read (a missing network at purchase, the
  network refusing a purchase in the card and in the batch, the Upgrade sheets and the planner's bag read). "Mimir" was
  only ever in code comments. New wording, not in the approved list.
- **N9:** the alert glyph in a status line, the person glyph and the other icons, and the skill diamond in a Collection
  row now grow with the text up to 1.5× (`glyphScale`), then stop: a 22 dp icon stays inside its 44 dp target. At 1× nothing
  changes.

Checked: `npm run verify`. Not looked at on the emulator.

### Fixed after that: N1, N3, N4, N5, N7 (the owner reopened the mockups)

- **N7:** in "Vs you" the opponent's bar is neutral grey, not red, and the delta is plain text when they lead and accent
  when you do; "who leads" is still said in words. Red is kept for errors.
- **N5:** a missing limit is said once, by the line above the field ("No limit set: nothing can be bought."); the hints
  no longer repeat it.
- **N4:** before any read, Upgrade says "Nothing is in range yet. Find material to read the market." (it named a button
  that does not exist and a ceiling that has nothing to do with an unread list).
- **N1:** an item name is regular weight everywhere: the collection row (no longer mono) and the Market sheet (no longer
  bold) match the Items list.
- **N3:** a collection row has fewer text styles: the status, the owned summary and each item's state are all small
  body text, so "Missing" no longer outweighs the figures. The second button is the logged deviation and is kept.

Not changed at that point, and why (both were taken up afterwards, below): **N2** (caveat tones) is a rule, not a defect: red is for what is wrong and blocks, green for done,
muted for information; N7 removed the one red that broke it, and no other line was found to break it. **N6** (rounded CP
large in the roster, exact large in the detail) is the pair CHECKPOINT_7 Q1 chose, with the legend to explain it.

Checked: `npm run verify`; on the emulator at 1× the Collection tab (row, header) and the wallet page. Not seen: "Vs you",
the Upgrade idle text, the glyphs at 200 %.

### Fixed after that: R8, W8

- **R8:** the two limit buttons keep the label "Save limit" / "Remove limit" on screen, but each is spoken with its
  limit: "Save the limit per purchase", "Save the limit for a whole batch", and the two "Remove" ones likewise. New
  strings, spoken only. Not tried with TalkBack; a test reads the labels.
- **W8:** "↑ Top" is no longer laid over the list: it has its own row under it, in Offers and in Upgrade, so it cannot cover a
  row's "Select" at any text size. The list is one row shorter while the pill shows (it shows once the list is scrolled far
  down). Seen at the bottom of Offers at 1×; Upgrade has the same change but its list was empty at the time (nothing under
  the ceilings), so it was not seen there.

Checked: `npm run verify`.

### Fixed after that: R1

- **R1:** the `Toast` is placed. `useToast` (design system) gives a screen a `show(message)` and a `host` to render once,
  pinned to the bottom of the screen's content, above the tab bar, for four seconds. It is used where a result followed an
  action and a green line stayed behind (decision 10, "no persistent green state"): the end of an Upgrade read ("Read 78
  of 78 items.", also N15's complaint) and the end of an Offers read ("129 offers found, …"). While a read runs, or after
  it was stopped, the line stays, because that is state and not an event.
- **Not placed:** the wallet's "saved" and "removed" notes stay as lines beside their buttons: that page scrolls, a toast
  would have to leave it or sit under the fold, and the line is next to the action that caused it. Say if you want them
  moved too.

Checked: `npm run verify`; on the emulator at 1× the Upgrade read ends in the toast ("Read 78 of 78 items.", check glyph,
above the tab bar) and no green line stays on the page. Not seen: the Offers toast, the toast over a selection bar, 200 %.

### Fixed after that: R2

- **R2:** the Items view lists the costumes still to find, under the "Costumes" heading of decision 8, after all the
  equipment: the name from the costume sheet, or the bare id where the sheet has none, and "helps N collections". Costumes
  have no level or skill, so there is no "you have" count. Most-asked-for first. `missingEquipment` takes the other-items
  catalog and returns `costumes` apart from `unlistedSlots`.
- **Changed copy:** the note above the list read "N costume and material slots are not in this list yet." It now reads
  "N other slots are not in this list yet." because costumes are listed; what it still counts is materials, food and ids
  that are in no sheet. Heading "Costumes" is the decided word.

Checked: `npm run verify`; on the emulator at 1× the "Costumes" heading after the last equipment line, then the costumes
by name. Not seen: a costume shown by its id, the note's new wording, 200 %.

### Fixed after that: R3, R4 (the owner reopened the mockup)

- **R3:** the caveat "The chain lists 18 unlocked collections that this list does not include…" is drawn in `warning`
  (ochre), with the alert glyph, on the three Collection tabs; it is no longer the red of a failure. `Notice` now
  carries the glyph for `warning` as well as for `negative`, so a caveat is not colour alone either. Failures stay red.
- **R4:** the Offers line "68 pieces you hold are under a target…" is neutral grey, like the lines around it; green is
  left to the filled action, the selected tab and links.

The approved mockups (`screens.html`) still draw both the old way; the app now differs from them on these two lines on
purpose.

Checked: `npm run verify`; on the emulator at 1× the ochre caveat on the Collections and Offers tabs and the grey line.
Not seen: the dark theme, 200 %.

### Decided by the owner, 2026-12-18

- **After an unknown purchase outcome** ("the send got no clear answer"), the card pins only Close: "Buy for real" is
  not offered again until the person has looked at the inventory and the balance, as the message says. New behaviour,
  no new string. A test stops the wait in fake time and checks that neither the buy nor the confirm button is there.
  The batch sheet already offers nothing once it has finished.
- **The picker's failure has "Try again"**, as the mockup draws it. It reads the ladder again (a new subscription key).
  The string is the words the ladder's own failure uses ("Try again"). A test fails the first read and checks that the
  retry shows the list.
- **"Record vs you"** is not added (decided by me, as the owner asked me to weigh it). The mockup's figure carries that
  heading because it is a standalone figure; in the app the error sits under the "Head to head" heading, which already
  names the record above the stepper, so a second heading would say the same thing twice.
- **`expo-sqlite` stays built from source** (the `x86_64` emulator needs it; EAS arm64 builds do not).
- **The HANDOFF item "Upgrade alternate" is closed**: "Ceilings and bargains", the grade-change note and the parts that
  show after a read have all been seen on the emulator in this checkpoint.
- **ADR-0018 is amended** (DECISIONS.md): the header is the list's own `ListHeaderComponent`, no longer a sibling above
  the list; the decision it protects stands.

Not seen on the emulator: the unknown outcome (a real send that gets no answer cannot be produced on purpose) and the
picker's failure (it needs a failing read). Both are covered by tests.

### Fixed after that: N2, N6 (the owner reopened both)

- **N2, the tone rule**, written in `Notice.tsx` and `StatusLine.tsx` and applied: **negative** (red, alert glyph) is what
  went wrong, what blocks, or what cannot be undone (real money, a secret shown once); **warning** (ochre, same
  glyph) is a caveat or a partial result that still stands (not validated on `raised` surfaces, Checkpoint 5);
  **accent** (green, the `success` tone) is what went right, once; **muted** is the rest, information and progress
  included. `info` (blue) stays unused, a departure from Checkpoint 5 (which gives it to neutral notices): a neutral notice is muted. `StatusLine` gained the `warning` kind, with a test.
- **Applied, line by line** (every `Notice`, `StatusLine` and direct tone in `src`, read without a cut):
  - read too, and already in line: the tones chosen in code (`purchaseAttemptState.ts`, `batchState.ts`,
    `plannerUiState.ts`, `collectionUiState.ts`): the single card's working and waiting lines were already grey, a
    done thing green, a refusal, a failure and an unknown outcome red, the planner's shortfall red.
  - now `warning`: the sample-data note (was green), "Your inventory is not read…" (was red), and the two "N pieces
    could not be read" lines of Offers and Upgrade, which keep the rest of the read.
  - now muted, **beyond the caveat lines**: every progress or information line that was green. Collection refresh, the
    inventory "reading", Offers and Upgrade read status, the market sheet's and the planner's "reading", the purchase
    card's "checking", a batch row while it works, the roster's "syncing", Upgrade's "left out at +0" and the
    market sheet's "needs N". Eleven lines in all went from green to grey, so a running read now looks like static
    text.
  - kept: red for real failures, blocks and the irreversible (the secrets warning, real purchases on, the two confirm
    warnings, limits, wrong passphrase); green for a done thing (keystore saved, a scan applied, the backup note, the
    avatar note) and for selection and links.
- **N6, one figure, one hierarchy:** the detail screen's combat power is the rounded value large and the exact value
  small beside it (under it when it does not fit), as on the ladder's viewer row. This is the "B" option of
  Checkpoint 7 Q1, instead of the drawn "A", and it **reverses that decision** (the note is added in
  `CHECKPOINT_7.md` and `CHECKPOINT_8.md`). The exact value wraps, so the cap (`HERO_MAX_SCALE`) is gone. The cost, as
  Q1 said: the hero is a rounded number, and it now reads rounded then exact, directly above the legend of the stat
  rows ("exact value left · rounded value right"), which describe the rows below, not the hero.

Checked: `npm run verify`; on the emulator the detail screen at 1× and at 360 dp / 2×, for Valkros (3,08 M) and for the
widest value on this device, Xyrerris (12.345,68 M over 12.345.678.901): both whole, the exact one under the rounded.
Not seen: the tone changes on
screen, except the ochre caveat seen earlier. Found on the way: the stat label "CRIT" broken into "CRI" and "T".

### Fixed after that: the "CRIT" label

Not reproduced: on a fresh start the label was one line at 1×, 1,3×, 1,4×, 1,45× and 2× (360 dp), measured before the
change. The likely cause is W6: after a change of text size with the app open, the layout keeps the old scale while the
text is drawn at the new one. A name column sized at a small scale is then too narrow for the four-letter label only,
which fits the sighting. (The widths measured, 192 to 279 px, are the fixed column itself, not the text, so they say
nothing about the margin.) `StatLine` now gives the name a minimum width that never shrinks, instead of a fixed width,
so a name can no longer wrap; the columns still line up. A test pins the style. The fix is **consistent with the
sighting, not reproduced**, and the changed row has not been seen on a screen.

Checked: `npm run verify`.

## Closing (2026-12-20)

**Closed with carried items**, not all green. The owner asked for a last review by the advisor (Fable 5.2 according to
the `/advisor` setting) and to close on its OK; it gave it after the corrections to this report. That review read the
report and the session, not the app. **The score of record is 7/10, of 2026-12-17**, given before nearly all the fixes;
no new score was asked for.

**Carried, with the owner:**

- Merge or pull request of `feature/application-design-restyle` to `main`, and a run on a physical phone.

**Fixed after closing, with the owner's wording:**

- **R6:** the folded filter bar reads "Filters: any" / "Filters: Open" (Collection and Upgrade); "Never fought" where it
  stands alone; "you lead" unchanged.
- **R7:** a row of "Vs you" with equal values says "even". The count above ("you lead in N of M stats") still takes a
  tie as yours (ADR-0019), so it can exceed the rows that say "you lead"; the delta keeps its accent tone.

**Carried, known and not fixed:** W3, W6 (below), Cinzel's accented capitals, the faint light skeletons.

**Closed without a change:** R5 is the cost of decision 6 (the prose stays inline).

**W6, a lead not followed:** the CRIT evidence above (layout at the old scale, text at the new one). `ListRow`'s
`leadingWidth` is a fixed `width` computed from the same scale, so the rank column is open to the same clipping.

**Never seen on a screen** (tests only, or not at all):

- The per-piece mark in the batch sheet at 200 % and a batch over its limit at 200 % (N20).
- The card without a keystore or a limit, and the planner's total at 200 % (N11, N14); 200 % for N12, N15 and N16.
- The text changes of N10 and N18; the batch row while it works (N21); N22 and N23; N8's sentences about the network.
- "Vs you" in grey (N7), Upgrade's idle text (N4), the larger glyphs (N9).
- The spoken limit buttons with TalkBack (R8); "↑ Top" in Upgrade (W8); the Offers toast and a toast over a selection
  bar (R1); the Items view's costume shown by id and the new note (R2).
- The tone changes of N2, except the ochre caveat; R3 and R4 in the dark theme and at 200 %.
- The card after an unknown outcome, the picker's "Try again", an interrupted Upgrade read.
- The `StatLine` change.
- The R6 and R7 wording.
- A real purchase, the refusals, a wrong passphrase and a piece already sold.

The app of this redesign has never run on a physical phone.
