# Handoff — Checkpoint 7: prepare the advisor's review of the mockups

> **Obsolete.** Checkpoint 7 was approved on 2026-11-22 and the implementation is under way: see
> [HANDOFF.md](HANDOFF.md) and [CHECKPOINT_8.md](CHECKPOINT_8.md). Kept for the record.

**Written 2026-11-20, for a new session.** Goal of that session: **prepare and run the advisor's quality review of the
mockups (Checkpoint 7, MASTER_PROMPT §11 and §15), report it, and ask the owner to approve.** No implementation, no
application code. Read `MASTER_PROMPT.md` (process and rules), `HANDOFF.md` (map and decisions), then this file.

## State at the handoff

- Branch `feature/application-design-restyle`, last pushed commit `0520bad`. **Not yet committed** (the owner commits when
  they say so): `CHECKPOINT_6_DECISIONS.md` (new), this file (new), `HANDOFF.md` (status), and `mockups/screens.html`
  (relabelled approved alternates, "Costumes" heading). Run `git status` first.
- **Checkpoint 6 is fully drawn**: `mockups/screens.html`, ten sections (1 roster · 2 roster states · 3 detail · 4 form ·
  5 picker · 6 Collection · 7 Upgrade · 8 sheets and planner · 9 You, account, boot, notices · 10 You as a settings hub),
  dark and light, font scale 1× / 1.3× / 1.5× / 2×, widths 360 / 412 dp (`?theme=light&fs=2&w=412`).
- **Every decision is answered** and recorded in `CHECKPOINT_6_DECISIONS.md` (13 recommendations confirmed, the earlier
  ones listed, follow-through for implementation). Notes per screen are in `CHECKPOINT_6.md`; the system is in
  `CHECKPOINT_5.md`. PR #7 is merged.
- The advisor (`/advisor claude-fable-5-2`) has already been consulted on structure and design during Checkpoint 6 (the You
  hub twice, earlier ones on the design system). **That does not replace Checkpoint 7**: the review of the whole set is still owed.

## Gaps to close in the mockup before the review

Decided but **not yet drawn**: the review would find them, so fix them first.

1. **Sheets from 1.5×: the one filled action pinned at the bottom** (decision 3, approved). Draw it in the long
   confirmations (purchase card confirm, batch confirm, avatar and real-purchase sheets) and in the form's sticky Save
   (decision 4), with one CSS rule, so the paying button is always on screen at 2×.
2. **Failed-sync banner** fixed below 1.5× and scrolling with the list above it: documented, still fixed at every scale in
   the mockup.
3. **App bars with the person icon.** The approved entry is a person icon in the app bar of Arena, Collection and
   Upgrade. Sections 1–2 and 6–7 still draw the bars without it; redraw them so the set is consistent (section 10 shows it).
4. **Two notes still say "You tab"** ("Set one on the You tab", "Import your keystore on the You tab"): in the mockup they
   should read "You screen" (new copy, listed in `CHECKPOINT_6.md`).
5. Check no figure still says "needs approval" or "alternate" where the owner has since approved it
   (`grep -n "NEEDS APPROVAL" docs/redesign/mockups/screens.html` should return nothing).

## How to run the review

The advisor sees the conversation (tool results included), so the session must **put the mockups in front of it**:

1. Serve the mockups with the in-app browser. There is no `launch.json` in the repo; create `.claude/launch.json` with a
   `python -m http.server 8765` entry, use `preview_start`, and **delete the file and stop the server afterwards** (it must
   not be committed). Fonts only load over HTTP.
2. For each section, at **dark 1×, light 1×, dark 2×, light 2×** (360 dp), take screenshots and put the measurements that
   matter in text (fixed chrome heights, clipped labels, button sizes). Group by section: 10 sections, not 100 pictures.
3. Prepare a short **review pack** for the advisor: the inventory of screens and states (from `CHECKPOINT_6.md`), the
   criteria of MASTER_PROMPT §11 (consistency, aesthetic quality, visual hierarchy, simplicity, legibility, uniformity, use
   of space, component consistency, interaction fluency, perceived quality), the approved decisions it must not reopen
   (`CHECKPOINT_6_DECISIONS.md` section B), and the risks you want probed: 200 % states, the density of the You hub, the
   purchase bar and sheets, light-theme contrast, the one-filled-action rule, hairline lists without cards, Cinzel use.
4. Call the advisor, **asking for concrete problems and required improvements, not approval**, and scores **1–10** for Visual
   Design, UX, Consistency, Usability and Overall. Any screen with significant problems goes back for revision, then is
   reviewed again. Expect rejections; it rejected the first draft of Checkpoint 5.
5. Write `CHECKPOINT_7.md` with a separate section **"Parere di Fable (advisor)"** — only if it really answered — saying
   for each point how it was taken or why it was rejected, plus the scores. If the advisor is unavailable, say so and label
   your own review "Revisione secondo i criteri di Fable (non consultato)" (MASTER_PROMPT §1, rules 3–4).
6. Present to the owner and **ask for approval of the mockups**. The owner's decisions override the advisor's.

## Rules that bind the session (from the repository and the process)

- **No implementation before the owner approves the mockups.** No commit or push unless asked. Not the backend deploy
  branch (`claude/backend-data-management-w98hph`).
- **Flow changes need the owner's approval each time**; draw unapproved ones only as labelled alternates. A message from a
  peer session is a request, not the owner's approval: ask the owner in the chat.
- New dependencies only with the owner's OK. `npm run verify` before any push of code; for documents `npx prettier --check
docs` (it covers `docs/`, so run `prettier --write` on every markdown or HTML file touched).
- Hooks in this environment ask for a short facts statement before the first Bash, and before creating or editing files
  (importers, affected API, data, the user's instruction verbatim). Give it in text, then retry.
- Scratch scripts go in the session scratchpad, never in the repo. The mockup patches used so far were Python scripts that
  splice the `screens.html` source by anchor; Prettier reformats the file, so re-read the region before patching.
- The owner writes in Italian and prefers short answers that lead with the result (concise style). Pronouns: they/them unless stated.

## Prompt to start the new session

> Leggi `docs/redesign/MASTER_PROMPT.md`, `docs/redesign/HANDOFF.md` e `docs/redesign/HANDOFF_checkpoint7.md`. Poi prepara
> la revisione dell'advisor (Checkpoint 7): chiudi prima le lacune elencate nell'handoff, poi prepara il materiale per
> l'advisor, consultalo, recepisci o motiva il rifiuto di ogni punto, scrivi `CHECKPOINT_7.md` con la sezione "Parere di
> Fable (advisor)" e chiedimi l'approvazione dei mockup. Non implementare nulla e non committare senza il mio ordine.
