Ticket T2 · One-push sync and History

**DRAFT for the owner's review. Do not build until approved.**

Model: OpenCode (free model) or Sonnet. One session; stop only for owner decisions, the Denshi check and the end report.
Read first: `docs/brief.md` (S1 rules, sync rules), `docs/t1-report.md`, and `docs/ranking-handoff.md` (Part 2: review and Apply; Part 3: Review step, History).
Live check: throwaway account dronebat (ID 8407567) only, in the test Seanime instance on `127.0.0.1:43311`.

## Why

T1 writes the dragged title's score at once and leaves the neighbour shifts waiting, with no way to send them. A single placement can leave about 60 changes waiting, and AniList allows about 30 writes a minute. The owner keeps Spread scoring but wants to arrange freely and then send everything in one push. T2 adds that push, and a History to go back to.

## Outcome

1. **Drops only change the board.** No drop writes to AniList, the dragged title included. This replaces T1's immediate write and its AniList Undo. The arrangement is saved in plugin storage after each drop, as before. A drop works while AniList is unreachable.
2. **Pending is easy to see.** Every title whose score differs from AniList shows the old score crossed out and the new one (or "new"). The header's primary button is "Sync N changes"; with none it says "Scores match AniList". A title dragged back so that its score matches again is no longer pending.
3. **Review, then one confirm.** The button opens a list of every change, old → new, grouped by tier. Nothing is sent until "Apply N scores to AniList". "Keep editing" goes back and sends nothing.
4. **Fresh read first.** On confirm, all affected entries are read fresh. If that read fails, nothing is written and the page says so. A title whose AniList score differs from what the review showed is not written: it is flagged "Changed on AniList" and listed. A title no longer on the list is skipped, never recreated. Each batch is read again right before it is written.
5. **Within AniList's limit.** The push writes only scores, by list entry `id`, and stays within about 30 writes a minute (each score counts as one, even many in one request). It shows progress ("40 of 120 saved"), says when it is waiting for AniList, and does not look frozen.
6. **Safe stop and partial results.** "Stop" ends the push after the batch in progress. A failed batch stops the push; the entries in it are read back so the page knows what was saved. The result says how many were saved, skipped and still waiting. Anything not saved stays pending, and pressing Sync again carries on. Closing the page or restarting Seanime mid-push loses nothing: on reopen, the board matches what AniList holds.
7. **Undo the push.** After a push, Undo restores the previous scores, with the same rules (fresh read, progress, stop). It is offered until the next change to the board; after that, use History. The arrangement stays, so those changes are pending again.
8. **History.** A snapshot of every tier, order and score is saved before each push, each Import and each restore; the last 30 are kept. A History screen lists them with date, time, a label and counts. Restore asks first, then changes the board only: the score differences become pending and reach AniList through the same push.
9. **Flagged titles** (changed on AniList outside the plugin) are never part of a push until the owner moves them, as in T1.
10. Seanime's own pages show the new scores after a push, without a restart.

Looks: as T1, plain and readable. No design work.

## Notes from T1 for the builder

* The plugin handles one message at a time. A push written as one long loop would leave "Stop" and progress unheard, so work in steps.
* 32 single writes took 68 s (one wait of 64 s). Reads and Seanime's refresh share the same allowance. Seanime retries on its own, so a request can hang for about a minute.
* Many scores can go in one request (aliased mutations). Find out on dronebat what happens when one entry in such a request has been removed: does the whole request fail, and are any scores saved?
* Stored state from T1 must carry over: existing arrangements and pending changes stay.

## Checks

1. Automated tests with mocked AniList: drops write nothing; what counts as pending; failed read; conflict; removed title; failed batch; stop and resume; restart mid-push; Undo of a push; snapshot and restore; 30-snapshot limit.
2. On dronebat, read all entries back before and after:
   * Several drops write nothing.
   * A push of 60 or more changes writes only those scores; every other field and entry is unchanged.
   * A score changed elsewhere before confirming, and one changed during the push, are both left alone.
   * A removed title is not recreated.
   * AniList unreachable before the push changes nothing; unreachable during it stops cleanly, and a second push finishes.
   * Stop halfway, then resume.
   * Undo restores the previous scores.
3. Seanime's own entry page shows a pushed score without a restart.
4. Timing: a push of one tier, and of all changes after re-spreading every tier (about 180).
5. Screenshots: pending board, review list, progress, partial result, History.
6. Denshi, by hand at the end: sync a few changes and restore a snapshot.

## Out of scope

Tier Setup, List and Place views, the side panel, manga, the sequels plugin, review filters and folding of small shifts, styling beyond readable, any write to the owner's real account, switching to the real account (the stored arrangement also has to be kept per account first).

## Owner decisions (stop and ask)

* Anything that would write to the real account, or turning the account guard off.
* Pushing to GitHub.

## Report

`docs/t2-report.md`: what was built, the checks with results, timings, screenshots, anything that behaved differently from expectations, and anything that changes the plan for the design chat or T3.
