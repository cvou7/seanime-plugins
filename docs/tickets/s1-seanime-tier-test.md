# Ticket S1: Seanime plugin test — tier list

Model: Sonnet (or OpenCode). One session, one report. Small and throwaway: this answers questions, it does not build the product.
Live check: **throwaway AniList account only.** Never the owner's real account.
Depends on: nothing in Kessa. This does not touch the Kessa app or its repo code.

## Why

On Nov 27, 2026 the owner decided Kessa is turning into a clone of Seanime, which already does most of what they want. The plan now is to keep only the two parts Seanime doesn't have, the **tier list** and **sequels**, and build them as Seanime plugins, so everything lives in one app with far less work. Planning by mood and the finale calendar are dropped.

Before committing to that, one small plugin has to prove the approach works. This ticket is that test.

## What Seanime offers (from its plugin docs; confirm in practice)

Docs: https://seanime.gitbook.io/seanime-extensions (plugins section; the index is at `/llms.txt`).

- Plugins are a separate kind of extension from torrent, manga and streaming providers. They can call AniList, store data and add UI. The JavaScript engine is Seanime's own (not Node, not a browser); it has its own APIs.
- **Webview, `screen` slot:** a full page of its own, opened from a sidebar button with a label and icon. A webview is a sandboxed iframe with your own HTML, CSS and JS; it talks to the plugin with `channel.sync()` / `channel.on()` and `window.webview.send()` / `.on()`. Other slots put a webview inside existing screens (home, anime entry page, and others), which is where sequels would go later.
- **AniList:** `$anilist.getAnimeCollection(bypassCache)`, `$anilist.updateEntry(mediaId, status, scoreRaw, progress, startedAt, completedAt)`, `$anilist.updateEntryProgress(...)`, `$anilist.customQuery(body, token)`, and `refreshAnimeCollection()` after an edit. Needs the `anilist` permission scope.
- **Storage / Store / Database** for persistent plugin data.
- Develop with `isDevelopment: true` and an absolute `payloadURI` so the plugin reloads without restarting; the docs suggest testing in Seanime's web-app version.

## Outcome

A plugin installed in Seanime adds a **Tier list** sidebar button. Its page shows the account's Completed (and Dropped) anime grouped into the default tiers by their current AniList score, and lets you change one title's score from that page, with the change visible on AniList and in Seanime afterwards. It doesn't need to be pretty or complete; it needs to be real.

Default tiers (10-point decimal scores, as on the owner's account): S 9.5–10, A 8.5–9.4, B 7.0–8.4, C 5.0–6.9, D below 5, plus Unranked for no score.

## Questions the report must answer

Each with what was tried and what happened. These decide whether the plan goes ahead.

1. **Scores in the collection.** Does `getAnimeCollection` include each entry's score, and in what form (raw 0–100, or the user's format)? What else comes with it (status, progress, dates, notes, custom lists, repeat, private)?
2. **Safe single-field writes (most important).** If only the score is changed, do the entry's other fields survive: status, progress, start and finish dates, notes, rewatch count, custom lists, private, favourite? Set those to known values on a throwaway entry first, write only a score, then read the entry back fresh from AniList (`customQuery`) and compare. If `updateEntry` needs every field passed, does passing the current values back keep them intact, including empty dates? If no safe way exists, say so plainly: that ends the plan.
3. **Fresh read before a write.** Can the plugin read one entry fresh from AniList right before writing (for Kessa's rule: block the edit if it changed on AniList since it was shown)? How does it get the token `customQuery` needs?
4. **Relations, for the sequels plugin later.** Can `customQuery` (or `getAnimeDetails` / `getAnimeCollectionWithRelations`) return a title's prequel and sequel relations? One example result is enough.
5. **The page itself.** Does the `screen` webview fill the page at 2560×1440 and 1280×800? Does drag and drop work inside it (the real tier list will need it)? Can it load a small UI library, or only what the plugin bundles?
6. **Storage.** Does plugin storage survive a Seanime restart? About how much can it hold (the real one keeps tier placements plus 30 history snapshots)?
7. **Seanime's own view.** After a write plus `refreshAnimeCollection()`, does Seanime show the new score without a restart?
8. **Speed.** With about 180 Completed titles (or what the throwaway account has; add titles if needed), how long until the page shows?

## Checks

- The throwaway account only. Before switching Seanime to it, **ask the owner**: they use Seanime with their real account (manga), so prefer a separate Seanime install or data folder for the test if one is possible; otherwise say what switching accounts would mean and wait.
- Screenshots of the tier page at both sizes, and of the entry on AniList before and after the score write.
- The Seanime version used, and any API that behaved differently from the docs.

## Where the code goes

Outside the Kessa repo: the session proposes a folder (for example a new `seanime-plugins` folder next to PersonalHub) and asks the owner before creating it. Don't commit to the Kessa repo apart from the report.

## Out of scope

- The real tier list (Board, List, Place views, spread scoring, history, Import) and the sequels plugin. Those come after the report, in their own tickets.
- Moving Kessa's existing tier data. The owner is fine starting fresh with an Import from AniList scores.
- Styling beyond being readable.
- Any write to the owner's real AniList account.

## Owner decisions (stop and ask)

- Switching Seanime to the throwaway account, or how to run a separate Seanime for the test.
- Where the plugin folder lives.
- Anything that would write to the real account.

## Report

One file, `docs/tickets/s1-seanime-tier-test-report.md` in the Kessa repo: the answers to questions 1–8, the screenshots, and a one-line verdict: go, go with caveats (list them), or stop.
