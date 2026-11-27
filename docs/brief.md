# Seanime plugins: brief

Started November 27, 2026. Owner: single user, Windows 11, Seanime Denshi.

## What this is

Two Seanime plugins that replace the parts of Kessa worth keeping: a **tier list** (first) and **sequels** (later). Seanime already covers everything else the owner wanted from Kessa (library, details, watching, manga), so building inside it costs far less than cloning it.

Kessa (repo `cvou7/kessa`, folder `E:\Softwares\PersonalHub`) is **parked**. Read it for ideas worth porting (spread scoring, sequel classification, the sync rules in PRODUCT.md). Never build or commit there.

Dropped for good: planning by mood, the finale calendar.

## Proven by test S1 (report: `s1-seanime-tier-test-report.md`)

The plugin approach works on Seanime 3.10.5. These rules come from the test and apply to every plugin:

1. **Writes send only what changes.** Write a score with a `customQuery` `SaveMediaListEntry` mutation carrying the entry and `scoreRaw`, nothing else. Never call `$anilist.updateEntry` with values left out: it erases dates and changes status.
2. **Fresh reads go straight to AniList and defeat its cache.** Add a never-used filter value to every read. Never use `getAnimeCollection(true)` as a fresh read: it can silently return a disk copy.
3. **Convert Seanime's collection to plain JSON** before comparing anything (`JSON.parse(JSON.stringify(...))`). Its values are wrapped Go values that print right but compare wrong.
4. **Scores are raw 0–100** (9.7 is 97). Show them in the owner's 10-point decimal format.
5. **The tier list reads the raw collection** (`getRawAnimeCollection`), which keeps entries hidden from status lists.
6. **Data lives in plugin storage**, never `localStorage` (it throws inside the webview). Storage writes are slow (about 1 s for a big value), so save compact state, never on every drag step.
7. **AniList is rate limited and Seanime retries on its own**, so a request can hang for about a minute. Anything that writes many entries shows progress and can stop safely.
8. After a write, call `refreshAnimeCollection()` so Seanime's own pages update.

## The sync rules (carried over from Kessa, approved Nov 21–22, 2026)

- Read the entry fresh from AniList right before every write. If that read fails, nothing is written.
- If the field being changed differs on AniList from what the page showed, nothing is written; the page refreshes and says so ("This changed on AniList (score now 7.2). Nothing was saved.").
- Single edits write straight away with Undo. Removals ask first. Bulk or computed changes are reviewed, then confirmed once.
- AniList down: the edit fails visibly. Nothing is queued.
- An outside change on AniList is never silently overwritten or reverted.

## Tier list: decided (from Kessa's Ranking design, Nov 21–22, 2026)

Full detail: `ranking-handoff.md` (upload it to this Project). Starting points, not specs.

- Arranging titles into tiers is the interaction; scores are generated from tier and order. The owner thinks by comparison ("better than X, worse than Y").
- The daily job is placing newly finished titles. Re-ranking everything is rare.
- Each AniList entry is ranked on its own (Season 1 and Season 2 are separate).
- Rankable by default: Completed and Dropped. Dropped titles get a small neutral label.
- Default tiers on the 10-point decimal format: S 9.5–10, A 8.5–9.4, B 7.0–8.4, C 5.0–6.9, D below 5, plus Unranked.
- **Spread scoring:** titles in a tier are spaced evenly across its range, best first. Ties are fine in crowded tiers; the exact order lives in the plugin.
- **Placing one title writes its score straight away with Undo. The neighbour shifts it causes wait for review** ("Review N changes"), then one Apply.
- Import builds the tier list from current AniList scores and keeps them as they are until a tier changes. Kessa's old tier data is not migrated.
- Views: Board (tier rows of posters) with an Unranked column on the right, List, and Place (pick a tier, then two to four "which is better?" questions). Board first.
- History: a snapshot before every apply, import and tier change; 30 kept.
- Tier Setup: add, rename, remove tiers and change ranges.
- Manga gets its own tier list, later.

## Working agreements

- **Throwaway AniList account only** (dronebat, ID 8407567) until the owner switches the plugin to the real account. The plugin refuses writes to any other account ID while that guard is on.
- Test in the separate Seanime instance (`127.0.0.1:43311`, data in `.test-data`). The owner's own Seanime is never touched.
- The owner uses **Seanime Denshi**, so anything that matters (drag and drop, page size) is checked there by hand, not only in a headless browser.
- Code lives in its own repo (see ticket T1), not the Kessa repo. Tickets and docs are saved in that repo's `docs/`.
- Tickets describe outcomes. The builder chooses how. Stop and ask for owner decisions.
- Coding runs on OpenCode with free models where possible; Claude Code only when really needed. Planning happens in Claude chats, one chat per workstream.
- Visual work: two or three directions shown, the owner picks by looking.

## Ticket plan

1. **T1 · Tier list core:** repo, shared AniList helpers, Import, Board with Unranked, drag to place, one score written with Undo. Neighbour shifts shown as pending.
2. **T2 · Review and Apply, History:** apply pending shifts in bulk with a fresh read, progress and a safe stop; snapshots and restore.
3. **Design chat:** the tier page's look inside Seanime, on real data, two or three directions.
4. **T3 · Place view, List view, Tier Setup.**
5. **S2 · Sequels test,** then the sequels plugin (entry-page slot, `getAnimeCollectionWithRelations`).
6. Later: manga tier list; switching to the real account.

## Open questions

- **Does Spread still pay for itself?** Every placement can shift a whole tier, and each shift is an AniList write under a rate limit (180 adds took about 9 minutes in S1). S has only six distinct scores (9.5–10), so a crowded S tier is mostly ties anyway. Alternative: give a new title the free score between its neighbours, and re-spread a tier only when there's no gap or when asked ("Tidy tier"). Decide before T2.
- **The look:** match Seanime's own style, or bring Kessa's (AMOLED black, Manrope, slightly dimmer white)? For the design chat.
- **Real account:** when the guard comes off, and whether the plugin keeps a test mode afterwards.
- From the Ranking handoff, still open: Import tie order (finish date, most recent first, is the default), default formats, whether Place stays a view, keyboard support.
