# Ticket T1: Tier list core

Model: OpenCode (free model) or Sonnet. One session; stop only for owner decisions, the Denshi check and the end report.
Read first: the brief (`docs/brief.md`), the S1 report, and `ranking-handoff.md` (Part 3: Board view, Unranked pile, Spread scoring, Import).
Live check: throwaway account dronebat (ID 8407567) only, in the test Seanime instance on `127.0.0.1:43311`.

## Why

S1 proved a plugin can show a tier page and change one score safely. T1 turns that test into the start of the real tier list: the owner can import their scores, see them as tiers, and place or move a title by dragging, with that title's new score written to AniList safely.

## Outcome

A Tier list page in Seanime that:

1. Imports the account's Completed and Dropped anime from their current AniList scores. Scored titles go into the default tiers in score order (equal scores: most recent finish first). Unscored titles go to Unranked. Import keeps every AniList score exactly as it is and writes nothing. A snapshot of the previous state is kept in storage first (no History screen yet).
2. Shows the Board: one row per tier with its letter, range and count, and a wrapping grid of posters best first. Each poster shows cover, title, rank and score, plus a Dropped label where relevant. On the right, the Unranked column, newest finish first, with the count.
3. Drag and drop: drop on a poster to go just before it, on a tier row to go to its end, on the Unranked column to un-rank. Dropping only rearranges; nothing is saved mid-drag.
4. Spread scoring: after a drop, scores in the affected tiers are recomputed (spaced evenly across the tier's range, best first, rounded to 0.1; one title sits mid-range).
5. The moved title's score is written straight away, following the sync rules: fresh read first; if the read fails or the score on AniList differs from what the page showed, nothing is written and the page says so. Success shows a toast naming the change, with Undo (about 8 seconds). Undo is a write too and follows the same rules. Un-ranking writes nothing.
6. Neighbour shifts stay pending. Titles whose spread score now differs from AniList show the old score crossed out and the new one (or "new"). The header shows "N changes waiting" (or "Scores match AniList"). They are not written in T1.
7. Keeps up with AniList on open: newly Completed or Dropped titles land in Unranked; titles no longer Completed or Dropped leave the board (their place is kept in storage in case they come back). If a title's score changed on AniList outside the plugin, it is flagged ("Changed on AniList") and its AniList score is never overwritten or counted as pending until the owner moves it.
8. Slow AniList is visible: if a read or write takes more than a couple of seconds, the page says it's waiting for AniList instead of looking frozen. A write that finally fails says so.
9. Survives restarts: the arrangement is in plugin storage and reloads after a Seanime restart.

Looks: plain, readable, dark, sitting comfortably inside Seanime. No design work; a design chat comes after this ticket, on real data.

## Shared code (for both plugins)

A shared folder with the helpers the brief's S1 rules describe: fresh read of one or many entries (cache-defeating), single-field score write, plain-JSON conversion, refresh after write, and the account guard. The tier list uses them; the sequels plugin will too.

Write by list entry `id`, not `mediaId`. With `mediaId`, `SaveMediaListEntry` creates a new entry if the title was removed from the list between read and write. With `id` it fails instead. Confirm this on dronebat (remove an entry, then try to write its score) and report what happens.

## Repo

S1 worked in `E:\Softwares\seanime-plugins\` and did not create the repo the S1 ticket proposed (`kessa-plugins`). Before anything else, ask the owner: make `seanime-plugins` the repo, or start a fresh folder. (Answered: `seanime-plugins`.) Either way:

* `git init` locally; stop before any push (the owner creates the GitHub repo and gives the address).
* `.test-data` (holds the throwaway sign-in) and any tokens are git-ignored, checked before the first commit.
* Layout: `tiers/`, `shared/`, later `sequels/`; `docs/` holds the brief, the S1 report, tickets and reports.
* A short `CLAUDE.md`: what the repo is, the throwaway-account rule, how to start the test Seanime (`restart-test-seanime.ps1`) and load a plugin in development mode.
* No UI library from a CDN at runtime. Native drag and drop worked in S1; if a library is still wanted, bundle it with the plugin.

## Checks

1. Denshi first. Before building past drag and drop, the owner checks by hand in Seanime Denshi (pointed at the test server, or however the session proposes; ask) that the page fills the window and a real mouse drag works. Stop and report if it doesn't.
2. On dronebat, read back from AniList after each step: a drop between two titles writes only the moved title's score (all other fields unchanged); Undo restores it; a score changed on the AniList website before saving blocks the write; a title removed from the list blocks the write (see Shared code); AniList unreachable leaves everything unchanged.
3. Seanime's own entry page shows the new score without a restart.
4. Automated tests with mocked AniList for spread scoring, Import ordering, the conflict and failed-read cases, and Undo.
5. Timing with about 180 titles: page open to board shown, and one drop to write confirmed.
6. Screenshots of the Board at 2560×1440 and 1280×800, the toast, a pending shift and a flagged title.

## Out of scope

Applying pending shifts, History screen, Tier Setup, List and Place views, manga, the sequels plugin, styling beyond readable, any write to the owner's real account.

## Owner decisions (stop and ask)

* Which folder becomes the repo.
* How to run the Denshi check against the test server.
* Anything that would write to the real account, or turning the account guard off.

## Report

`docs/t1-report.md`: what was built, the checks with results, timings, screenshots, anything in Seanime that behaved differently from the docs, and anything that changes the plan for T2 (especially how long writing a whole tier's shifts would take).
