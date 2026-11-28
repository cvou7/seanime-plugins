# T2 report: one-push sync and History

November 27, 2026. Ticket: [t2-ticket.md](t2-ticket.md). Seanime 3.10.5, test instance on `127.0.0.1:43311`, account
dronebat (ID 8407567). Nothing was written to any other account. Not pushed to GitHub.

**Result: built, and the checks pass except the Denshi check by hand, which is the owner's.**

## What was built

- Drops only change the board. "Sync N changes" opens the review; one confirm sends it.
- The push reads everything fresh first, then works in batches of 10, reading each batch again before writing it.
  Progress, Stop, a result with skipped titles, and "Undo last sync".
- History: a snapshot before every sync, Import and restore (30 kept), with Restore.
- `shared/anilist.ts` can write many scores in one request, by list entry `id`.
- T1's arrangement and its pending changes carried over (86 changes were waiting).

### Choices made where the ticket didn't say

- The push keeps to **24 AniList uses a minute**, not 30. At 30 AniList still refused about once a minute, and Seanime
  then blocked for 58 s, during which Stop was not heard. At 24 there were no refusals.
- A title no longer Completed or Dropped is skipped, like a removed one.
- While a push runs, drag, Import and restore are refused. It carries on if the page is closed; skipped titles are then
  visible as flags on the board, but the summary is not shown again.
- "Undo last sync" survives a restart, and is dropped by a drag, an Import or a restore. Undoing saves no snapshot.
- A "Before syncing" snapshot records the scores AniList had, so restoring it makes the old scores pending. Other
  snapshots record the board's own scores.
- Restore puts titles that arrived since into Unranked, leaves departed titles out, and clears the flag on titles it moves.

## Checks

| # | Check | Result |
|---|---|---|
| 1 | Automated tests with mocked AniList | 24 pass (`node --test tiers/test/*.test.ts`) |
| 2 | Several drops write nothing | Passed: no difference on AniList |
| 2 | Push of 60 or more | Passed: 105 of 108, and later 158 of 158. Only `score` and `updatedAt` changed, only on those entries |
| 2 | Changed elsewhere before confirming, and during the push | Passed: both left as changed, and listed. Made through the API, not on the AniList website |
| 2 | Removed title | Passed: skipped, not recreated |
| 2 | Unreachable before the push | Passed: "AniList didn't answer. Nothing was written." |
| 2 | Unreachable during the push | Passed: stopped at 10 of 106; the next syncs carried on |
| 2 | Restart in the middle of a push | Passed: after reopening, saved scores were no longer pending and none were newly flagged |
| 2 | Stop halfway, then resume | Passed: Stop answered in 2.4 s at 57 of 79; the other 22 then synced |
| 2 | Undo | Passed: all 105 back to their previous scores |
| 2 | Restore a snapshot | Passed: wrote nothing; 51 changes became pending and synced |
| 3 | Seanime's entry page | Passed: 9.6 to 10 on an open tab with no reload |
| 4 | Timing | Below |
| 5 | Screenshots | Below |
| 6 | Denshi by hand | **Not done: owner** |

"Unreachable" used the same local proxy as in T1, in front of the test server only.

### One removed entry inside a request with others

The request fails (`GoError: validation`), **but the other scores in it are saved**. Nothing is recreated. So after any
failed request the plugin reads the batch back before saying what was saved.

## Timings

| Push | Time |
|---|---|
| 2 changes | 2 s |
| 22 changes | 68 s |
| 51 changes | 136 s |
| 158 changes (every tier re-spread) | **529 s (8.8 min)** |
| 105-score Undo (at the earlier, faster pace) | 280 s |

About 18 scores a minute for a long push. A tier of 37 takes about 2 minutes (estimate from these). For the 158 run,
tier scores on dronebat were first flattened so a re-spread would change nearly everything.

## Things that behaved differently from expectations

- AniList's usable limit is below the stated 30 a minute (see above).
- Dragging a title away and back does not bring back imported scores: the tier is then spread, so changes stay pending.
  Restore or Import is the way back.
- If Seanime stops in the instant between AniList accepting a batch and the plugin saving, those scores may be missing
  from "Undo last sync". The "Before syncing" snapshot still covers them.

## For the design chat and T3

- A full sync is a background job of several minutes. The design should give it a place that doesn't block the board.
- "Changed on AniList" flags only clear when the title is moved. A "keep AniList's / use mine" choice may be wanted.
- The stored arrangement is still not kept per account; needed before the real account.

## Left on dronebat and this PC

- Many dronebat scores differ from the start of T2: the checks synced re-spread tiers and flattened and re-spread them
  once. It is test data. The removed entries were added back (new entry ids).
- The test board matches AniList ("Scores match AniList"). History holds the snapshots from the checks.
- The Probe page and the proxy were removed.

## Screenshots

Pending board, 2560×1440 and 1280×800:

![Pending 2560](t2-screens/pending-2560x1440.png)

![Pending 1280](t2-screens/pending-1280x800.png)

Review:

![Review](t2-screens/review-1280x800.png)

Progress:

![Progress](t2-screens/progress-1280x800.png)

Partial result (Stop) and skipped titles:

![Partial](t2-screens/partial-1280x800.png)

![Result with skips](t2-screens/result-1280x800.png)

History:

![History](t2-screens/history-1280x800.png)

Seanime's entry page before and after:

![Before](t2-screens/entry-before.png)

![After](t2-screens/entry-after.png)
