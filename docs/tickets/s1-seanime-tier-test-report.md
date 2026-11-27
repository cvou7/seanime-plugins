# S1 report: Seanime plugin test (tier list)

Tested November 27, 2026. Ticket: [s1-seanime-tier-test.md](s1-seanime-tier-test.md).

**Verdict: GO, with caveats.** A plugin can show the tier page and change one score without touching the entry's other fields, but only if it writes the right way (caveats 1–3).

## Caveats

1. **Never call `$anilist.updateEntry` with values left out.** It destroys data (question 2). Write the score with a `customQuery` mutation that sends only `mediaId` and `scoreRaw`.
2. **A "fresh" read must be forced.** AniList answers a repeated identical query from a cache (Kessa already works around this). Add a never-used filter value to every read.
3. **The collection needs converting, and it leaves things out.** Convert it to plain JSON before comparing anything. It omits custom lists and entries hidden from status lists.
4. **The plugin gets the account's full AniList token** (`anilist-token` permission).
5. **Not tested in the Seanime Denshi desktop app.** Everything ran in the web app of the same server, mostly in a headless Chromium.
6. **Slow when rate limited.** Seanime waits and retries by itself, so one request can hang for about a minute.

## Setup

- Seanime **3.10.5**, the server bundled with Seanime Denshi, on Windows 11.
- A second instance with its own data folder, `E:\Softwares\seanime-plugins\.test-data`, on `127.0.0.1:43311`. The owner's instance on 43211 was left running and unchanged.
- Throwaway account **dronebat** (ID 8407567), scoring 10-point decimal. The plugin refuses every write unless the signed-in account has that ID.
- Plugin: `E:\Softwares\seanime-plugins\tier-list-test\` (outside this repo). It adds a **Tier list** sidebar button; the page shows Completed and Dropped titles in S/A/B/C/D/Unranked and changes one score.

## Answers

### 1. Scores in the collection

Yes. `getAnimeCollection` gives each entry's score as **raw 0–100**, not the account's format (9.7 arrives as 97).

- Included per entry: `id`, `status`, `score`, `progress`, `repeat`, `private`, `notes`, `startedAt`, `completedAt`, `createdAt`, `updatedAt`, `media`.
- Not included: custom lists, priority, hidden-from-status-lists, advanced scores, favourite.
- **Quirk:** `status`, `score`, `progress` and `title` arrive as wrapped Go values. `status === "COMPLETED"` was `false` although it printed as `COMPLETED`, so the first version showed 0 titles with no error. `JSON.parse(JSON.stringify(collection))` fixes it.
- **Hidden entries:** with "hidden from status lists" set on one entry, it vanished from `getAnimeCollection` and stayed in `getRawAnimeCollection`. The real tier list should read the raw one (building from it was not tried).

### 2. Safe single-field writes

**Safe ways exist.** Two test entries: Attack on Titan with every field set (Dropped, progress 3, rewatches 2, private, note, priority 2, custom list, favourite, both dates) and Death Note with empty dates. Each was read back from AniList with `customQuery` before and after.

| How the score was written | Full entry | Empty-dates entry |
|---|---|---|
| `customQuery` mutation, only `mediaId` + `scoreRaw` | Only score and `updatedAt` changed | Only score and `updatedAt` changed |
| `updateEntry` with current status, progress and both dates passed back | Only score and `updatedAt` changed | Only score and `updatedAt` changed; dates stayed empty |
| `updateEntry` with only score and progress | **Both dates erased, Dropped became Watching** | **Finish date filled in with today** |
| `updateEntry` with only score | Rejected: "progress must be an integer"; nothing changed | Not run |

- Notes, rewatch count, custom lists, private, priority and favourite survived every successful write.
- Use the first row. The second relies on values read a moment earlier, so it could overwrite a change made in between.
- Not tested: non-zero advanced scores (all were 0), and partial dates such as a year alone.
- **Reading custom lists back:** a repeated `MediaList` read returned `customLists: null` while the entry was in a list. With the filter value from caveat 2 it was correct every time; `MediaListCollection` also showed the membership.

### 3. Fresh read before a write

Yes.

- Token: `$database.anilist.getToken()`, with scopes `anilist`, `anilist-token`, `database` and `storage` declared. Whether `database` is also required was not isolated.
- One-entry read: usually 90–180 ms (one took 10 s, probably rate limiting).
- Block test: the page showed 8.3, the score was then changed to 7.2 without telling Seanime, and Save answered "This changed on AniList (score now 7.2). Nothing was saved." AniList kept 7.2.
- The outside change was made by the plugin itself, not by another app or the AniList website.
- The test compares the score only. Read and write are two requests, so a very small gap remains.
- **Do not use `getAnimeCollection(true)` as the fresh read.** From Seanime's source (main branch, not reproduced here), it silently returns a saved disk copy when the request fails.

### 4. Relations

Yes, three ways: `customQuery`, `getAnimeDetails(id).relations` and `getAnimeCollectionWithRelations()`. Example, Attack on Titan (16498) from `customQuery`:

- `PREQUEL`: 20811, *Shingeki no Kyojin Gaiden: Kuinaki Sentaku* (OVA)
- `SEQUEL`: 20958, *Shingeki no Kyojin Season 2* (TV)

### 5. The page

- **Fills the page:** yes, with `autoHeight: false` and `height: "calc(100vh - 100px)"`. The frame measured 2480×1340 at 2560×1440 and 1200×700 at 1280×800. With `autoHeight: true` it fills the width only and is as tall as its content.
- **Drag and drop:** native HTML drag and drop worked at both sizes (automated, not by hand). Dropping only moves the card; nothing is written.
- **UI library:** SortableJS loaded from jsdelivr. Only loading was checked, not its features.
- **Limits:** the frame has no origin and `localStorage` throws `SecurityError`, so keep data in plugin storage.

### 6. Storage

- Survives a Seanime restart: yes.
- 30 snapshots of 600 placements (718 KB): saved in 0.76–0.94 s, read in about 40 ms.
- 1, 10 and 50 MB values were all accepted and read back. The 50 MB write took 8 s, and a small write with it present took 1.4 s. No limit was found.
- Writes are slow enough to matter: keep history compact and do not save on every drag step.
- The database file did not shrink after the 50 MB value was removed. The docs say uninstalling a plugin deletes its storage (not tested).

### 7. Seanime's own view

Yes. With Seanime's entry page for Charlotte left open, the plugin wrote 9.7 and called `refreshAnimeCollection()`. The page went from 10 to 9.7 with no reload or restart.

### 8. Speed

180 titles (179 for some runs while one test entry was set to Watching).

- Page opened to list shown: **0.8–0.9 s** (five runs), **1.4–1.6 s** just after a server restart.
- Building the list in the plugin: 45–60 ms. Cached collection: about 0 ms. Forced refresh from AniList: 0.36–0.6 s.
- Headless browser on the same machine; cover images finishing loading was not timed.
- For later bulk work: adding 180 titles (20 per request) took about 9 minutes because of AniList's rate limit.

## Screenshots

Tier page, 2560×1440:

![Tier page at 2560x1440](s1-seanime-tier-test-screens/tier-2560x1440.png)

Tier page, 1280×800:

![Tier page at 1280x800](s1-seanime-tier-test-screens/tier-1280x800.png)

Seanime's entry page before and after the write (same open tab):

![Seanime entry before](s1-seanime-tier-test-screens/seanime-entry-before.png)

![Seanime entry after](s1-seanime-tier-test-screens/seanime-entry-after.png)

AniList website, signed out, before and after:

![AniList before](s1-seanime-tier-test-screens/anilist-before.png)

![AniList after](s1-seanime-tier-test-screens/anilist-after.png)

**The AniList "after" picture does not show the change.** It still reads 10, while AniList's API returned 9.7 for the same entry (`updatedAt` 1795806408) in a forced fresh read. The owner then checked while signed in as dronebat and confirmed AniList shows **9.7**. The signed-out website list was apparently serving an older copy; that cause is not confirmed. There is no screenshot of the signed-in view.

## Where Seanime differed from its docs, or the docs were silent

- Collection values are not plain JavaScript values (question 1).
- `updateEntry` does not skip values left `undefined` (question 2).
- `getAnimeCollection` drops custom lists and hidden entries (question 1).
- The AniList page does not say where the `customQuery` token comes from (question 3).
- `autoHeight` and filling the window height are not explained (question 5).
- Reloading a development plugin without a restart works. The reload endpoint accepts calls from Seanime's own page and refused one from `curl`.
- Seen twice early on and not explained: the page stayed on "Loading..." although the plugin had sent its data. It did not recur after a server restart.

## Left behind

- **On dronebat:** 180 added Completed titles with assorted scores; test values on Attack on Titan (private, note, favourite, custom list `kessa-test`); changed score and dates on Death Note; changed score on Charlotte.
- **On this PC:** `E:\Softwares\seanime-plugins\`. Its `.test-data` folder holds the throwaway account's sign-in, so delete it when no longer needed. The test server starts with `restart-test-seanime.ps1` in that folder.
- **In this repo:** only this report and `s1-seanime-tier-test-screens/`, not committed.
- Nothing was written to the owner's AniList account.
