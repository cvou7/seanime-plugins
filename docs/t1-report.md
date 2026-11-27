# T1 report: tier list core

November 27, 2026. Ticket: [tickets/t1-tier-list-core.md](tickets/t1-tier-list-core.md). Seanime 3.10.5, test instance on
`127.0.0.1:43311`, account dronebat (ID 8407567). Nothing was written to any other account. Nothing was pushed.

**Result: the nine outcomes are built and the checks pass.** One thing should be decided before T2: with Spread, a single
placement can leave about 60 changes waiting, and AniList currently allows about 30 writes a minute.

## What was built

- `shared/anilist.ts`: fresh reads (one or many, never cached), score-only write by list entry `id`, plain-JSON
  conversion, refresh, and the account guard. Written for both plugins.
- `tiers/`: Import, the Board with the Unranked column, drag and drop, Spread, the one-score write with Undo, pending
  shifts, "Changed on AniList", a waiting notice, and the arrangement in plugin storage.
- `tools/`: `build.mjs` (one file per plugin, because Seanime loads a single file), `denshi-check.ps1`, and `probe/`
  (a test-only page for live checks, removed from the test instance afterwards).

### Choices made where the ticket didn't say

- If a write is refused (conflict, failed read), the title stays where you dropped it. After a conflict it is flagged;
  after a failed read it shows as pending.
- Undo restores the score and puts the whole arrangement back as it was before that drop.
- A drop whose new score equals the current one writes nothing.
- Dragging is off while a save is in progress.
- Importing again takes a second click. Up to 30 snapshots are kept; there is no screen for them yet.
- A title that leaves the list and comes back returns to its place.

## Checks

| # | Check | Result |
|---|---|---|
| 1 | Denshi by hand | **Passed** (owner: "alls good") |
| 2 | Drop between two titles | Passed. AniList diff of all 184 entries: only the moved title, `score` 83 → 94 and `updatedAt` |
| 2 | Undo | Passed. Score back; only `updatedAt` differs from before |
| 2 | First score, then Undo | Passed. `scoreRaw: 0` does clear a score |
| 2 | Un-rank | Passed. Nothing written |
| 2 | Score changed elsewhere before saving | Passed: "This changed on AniList (score now 6.1). Nothing was saved." **The change was made through the API, not on the AniList website** |
| 2 | Title removed before saving | Passed: nothing saved, nothing recreated |
| 2 | AniList unreachable | Passed: "AniList didn't answer. Nothing was saved." No difference 60 s after reconnecting, so nothing was queued |
| 3 | Seanime's entry page | Passed: 8.3 → 9.4 on an open tab with no reload |
| 4 | Automated tests | 18 pass (`node --test tiers/test/*.test.ts`) |
| 5 | Timing | Below |
| 6 | Screenshots | Below |
| – | Survives a restart | Passed: same arrangement |
| – | Slow AniList | Passed: "Waiting for AniList to save..." after 2.4 s |

"Unreachable" and "slow" used a small local proxy in front of the test server only.

### Write by `id` on a removed entry

Writing the score to a removed entry's `id` fails (`GoError: validation`) and creates nothing. Confirmed with a direct
write that skipped the fresh read.

## Timings (180 titles, headless Chromium on the same PC)

- Page opened to board shown: **1.2–1.3 s** (five runs), 1.4 s right after a restart. Cover loading not timed.
- Drop to write confirmed: **1.40–1.45 s** (five drops).
- Undo: 0.8–1.4 s normally, but 13 s and 69 s when AniList's rate limit was reached. The page shows the waiting notice.

## Where Seanime or AniList differed from expectations

1. **Two Seanime tabs in one browser:** the plugin's replies reach only one, so the other looks hung. Denshi has one
   window, so this should only matter in a browser.
2. **Reading a missing entry directly** is a 404 that Seanime retries for about 45 s. The helper asks through `Page`
   instead, which answers "none" in the normal time.
3. **The forced collection refresh returns a saved copy** without an error when AniList is unreachable. The tier list
   now asks AniList something fresh on open, and says "Showing the scores from last time" if that fails.
4. **Denshi's interface only talks to port 43211**, so the Denshi check ran the test data on that port.
5. A development plugin loaded with the token permission without asking for approval.

## What changes the plan for T2

**Speed of writing a whole tier.** AniList currently allows **30 per minute**, and each score counts as one even when
many are sent in one request ("Query costs 32; the rate limit allows at most 30 per 1 minute(s)").

- 32 scores, one request each: **68 s** (about 29 went quickly, then one waited 64 s).
- 20 scores in one request: 0.3 s, but it still uses 20 of the 30.
- So a tier of 37 takes about 1–2 minutes, 60 pending changes about 2 minutes, and all 180 about 6 minutes. These last
  three are estimates from the limit.
- Reads, the fresh read before a write and Seanime's refresh use the same allowance, so a few quick drops in a row can
  hit it.

**Spread's cost.** One drop from B into A left 61 changes waiting. Decide before T2 whether to keep Spread, or give a
moved title a free score between its neighbours and re-spread only on request ("Tidy tier").

For T2 itself: send up to 30 scores per request, show progress, pause between batches, and handle a partly applied run.

## Before the real account (later ticket)

- The stored arrangement is not kept per account. It should be before the guard moves to another account.
- The plugin gets the account's full AniList token (`anilist-token`).

## Left on dronebat and this PC

- Scores changed by the checks: ids 2904 (83 → 93), 151801 (83 → 61), 20594 (83 → 52), 104276 (75 → 94),
  127230 (75 → 94), 116589 (none → 69).
- Ids 11111, 117193 and 125367 were removed and added back with the same status, progress, dates and score (new entry ids).
- The test instance's tier list holds the arrangement from the checks. "Import scores" resets it.
- The S1 test plugin is switched off (`.test-data/tier-list-test.json.off`).

## Screenshots

Board, 2560×1440 (pending shifts and flagged titles visible):

![Board 2560x1440](t1-screens/board-2560x1440.png)

Board, 1280×800:

![Board 1280x800](t1-screens/board-1280x800.png)

Toast with Undo:

![Toast](t1-screens/toast.png)

Pending shifts (old score crossed out):

![Pending shifts](t1-screens/pending-shift.png)

Flagged titles ("Changed on AniList"):

![Flagged](t1-screens/flagged-2560x1440.png)

Seanime's entry page before and after, same open tab:

![Before](t1-screens/seanime-entry-before.png)

![After](t1-screens/seanime-entry-after.png)
