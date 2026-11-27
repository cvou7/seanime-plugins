# Kessa Ranking: design handoff (Nov 22, 2026)
 
Canvas: https://claude.ai/artifact/XhuTSaBDX4GGQgyJtu8tPU
Chosen: **D · Mix**. It combines the Board (A), the Ladder list (B), B's right-hand Unranked column, and the Duel stage (C) as a third view.
Prototype data is made up (fictional titles, invented counts).
 
Every value below is a **starting point**, not a spec. Tickets describe outcomes. Exact numbers, layouts and wording can change during the build.
 
---
 
## Part 1 · For ticket 3 (shared design foundation)
 
Ranking adds no new visual language. It reuses the A2 · Refined shell, Library A · Shelves and Calendar B, and their tokens. This part lists only what Ranking needs from the shared foundation, and the one shell decision made in this chat.
 
### 1. Visual language (starting points)
 
- **Colors:** unchanged from the brief.
  - Background about #09090b; panel about #111114 with the selected title's tint at the top.
  - Surfaces are translucent white, about 0.03–0.12.
  - Text about #f3f3f5, secondary about #d4d4da, muted about #9b9ba4.
  - No brand accent. A title's own hue appears only where that title has focus: the selected card's ring, the panel tint, and the Duel stage glow behind the title being placed.
- **Status label colors used by Ranking:**
  - "Dropped" label: the existing amber hint color (about #e0b36a), the same family as the rewatch hint.
  - Destructive confirm: the existing red family (about #f19a9a text, #c93a40 fill), as on Delete entry.
- **Type:** Inter, then system sans. Body 15px with line height about 1.55.
  - Screen titles about 30px, weight about 650.
  - New for Ranking: large tier letters (about 26–34px, weight 650).
  - Scores use tabular numbers so they line up in lists.
- **Spacing:** same rhythm as Library and Calendar. Page padding about 28px, with the content's left edge clear of the 64px rail. Section gaps about 16–24px.
- **Corner radius:** 12 for cards, posters and tiles; about 10 for small posters and buttons; fully round for chips and pills.
- **Shadows:** only on large artwork (the Duel stage posters and the panel poster). Flat everywhere else.
- **Scrollbars:** thin and dark, thumb about rgba(255,255,255,0.18). This applies to every scrolling area on Ranking: the main area, the Unranked column, and the panel.
### 2. Motion (starting points)
 
- **Hover lift** on posters: about 3px in about 0.2s, cubic-bezier(0.2, 0.8, 0.2, 1).
- **Duel stage posters:** lift about 4px and show a 2px ring in the text color on hover, so you can see which side you're about to pick.
- **Side panel:** slides in by transform only, about 0.35s. It's the same panel-open motion approved for every screen: one re-layout, and only on-screen cards slide to their new places.
  - On Ranking the panel slides in over the Unranked column. The main area narrows by the difference between the two widths (about 340px to about 460px), so this is still a re-layout and must follow the same rule.
- **Known bug:** the card jitter while the panel opens, seen in the A2 and Library prototypes, must be fixed in the shared panel motion. It affects Ranking the same way.
- Respect reduced motion: no lifts or slides.
- No new motion was designed for dragging. Nothing was decided about how drag feels.
### 3. Shared components Ranking needs
 
- **Rail (shell):** the solid 64px rail with Ranking as the current item. Unchanged.
- **Back and forward arrows, everywhere in Kessa (NEW, decided by the owner in this chat):** back and forward navigation available on every screen. Where the arrows sit and what counts as a step are open (see Open questions). This builds on the existing decision that Full details changes the URL so Back works.
- **Segmented control.** Used on Ranking for:
  - Anime | Manga
  - Board | List | Place (Place shows its count, for example "Place · 6")
  - Review filters
  - Tier Setup | History | Import tabs
  - Same component as Library's status segments.
- **Poster card, small variant:**
  - Artwork with a rank badge ("#3") at top left and an optional "Dropped" label at top right.
  - Title below in one line.
  - Score below that; when the score has changed, the old score is shown crossed out, or "new" when there was no score before.
  - Draggable. Click selects it and opens the panel.
- **List row (Ladder style):** rank, small thumbnail, title, entry, optional Dropped pill, score on the right (with the crossed-out old score or "new"), and a drag handle. Click selects it.
- **Section heading that stays visible while scrolling:** the tier letter, its range and its count. List view uses it.
- **Side panel (460px):** the existing component. On Ranking it shows score, tier and place tiles, "Worse than" and "Better than" lines, and the move controls (see Part 3).
- **Side column (about 340px, right):** a persistent column next to the main area. Ranking's Unranked list is the first user. The panel slides over it.
- **Primary button:** inverted (light fill, dark text). Used for "Review N changes", "Place all N, one by one", "Apply N scores to AniList", "Save and review".
- **Tier picker buttons:** a row of the tier letters with their ranges. Used in the stage and in the panel's placement step.
- **Chips and pills:** "Move to tier" chips, and the status and format chips under "What can be ranked".
- **Confirm (inline alert):** removing a tier asks for confirmation, says where its titles go, and offers "Keep it". Same pattern as Delete entry.
- **Toast or bar with Undo:** after applying scores, the result is reported with an Undo action (see Part 4).
- **Sticky action bar:** the Review screen keeps its Apply bar fixed at the bottom.
- **Empty states needed:**
  - Unranked is empty ("Everything is placed…").
  - A tier is empty.
  - The manga tier list is empty, with an "Import manga scores" action.
- **Loading states:** not designed. Needed for Ranking.
- **Text labels with numbers in them** (for example "Review 4 changes") must keep their spaces. The prototype lost them, so build such labels as one string.
### 4. Rejected (one line each)
 
- **Switching AniList to the 100-point format:** it has the same 101 steps as 10-point decimal, so it gains nothing and only changes how AniList looks.
- **"Minimal" scoring** (a new title takes the nearest free score, nobody else moves): scores drift away from the order over time. Spread was chosen.
- **A · Board alone, B · Ladder alone, C · Duel alone:** the owner wanted a mix of all three.
- **A stage that pushes the tier list down inside Board or List:** it felt like a separate view, so it became the Place view.
- **Spreading every tier right after Import:** it would rewrite most existing AniList scores on day one. "Keep scores" was chosen.
- **One shared tier list for anime and manga:** comparing a manga with an anime makes little sense. Manga gets its own list.
- **Ranking per franchise instead of per entry:** seasons can differ a lot in quality (the owner's example: One Punch Man Season 1 vs Season 3).
- **The old Ranking prototype as a reference:** superseded by this canvas, so it isn't needed.
### 5. Open questions
 
- **Back and forward arrows:**
  - Where do they sit? In the rail, in the screen header, or both?
  - Do the mouse's back and forward buttons and Alt+Left / Alt+Right also work?
  - What counts as a step: screen changes only, or also opening the panel, switching views (Board / List / Place) and Library statuses?
- **Place view:** the owner was unsure whether placing should be a view or an overlay. It's built as a third view; confirm when Ranking is built.
- **Import tie order:** the prototype orders equal scores by finish date, most recent first. Not confirmed.
- **Default formats** under "What can be ranked": the prototype includes all formats (TV, Movie, OVA, ONA, Special, TV Short). Only the default statuses were decided.
- **Manga defaults:** whether manga uses the same default statuses and tiers as anime.
- **History retention:** the prototype says the last 30 snapshots. Not confirmed.
- **Undo window after Apply:** the prototype says "until your next change in Ranking, then restore from History". Not confirmed.
- **Typed scores:** a score typed in the detail panel moves the title into the matching tier (brief rule). Where it lands in that tier's order (by score among its neighbours?) isn't decided.
- **Placing from the panel:** "Finished · add a score" places a title with questions. Does that one placement wait for the Review step like other Ranking changes, or write straight away as a single-entry edit with Undo? See "For ticket 2c".
- **Ranking's loading and first-launch states**, including what Ranking shows before the first Import.
- **Keyboard support** for placing and moving (for example, keys for "better" and "worse") wasn't discussed.
### 6. Prototypes
 
Canvas: https://claude.ai/artifact/XhuTSaBDX4GGQgyJtu8tPU
 
- **Mix.dc.html · D · Mix: APPROVED direction.** Board | List | Place views, the right-hand Unranked column, the side panel for ranked titles.
- **Main.dc.html · A · Board:** reference. Tier rows of posters, the tray on top, panel placement with questions.
- **Ladder.dc.html · B · Ladder:** reference. A single ordered list with a tier map; its right-hand Unranked column was adopted.
- **Duel.dc.html · C · Duel:** reference. A comparison-first stage; adopted as the Place view.
- **Review.dc.html · Shared · Review and apply:** approved as the shared review step. Details listed under "For ticket 2c".
- **Setup.dc.html · Shared · Tier Setup, History, Import:** approved as the shared setup screen. Details in Part 3.
- Older Kessa prototypes: the earlier Ranking prototype is now fully superseded.
---
 
## Part 2 · For ticket 2c (review and Apply flow)
 
**Decided or approved:**
- Applying tier scores is a bulk, computed change, so it keeps the review step and then one confirm (approved sync policy, Nov 21).
- Nothing on Ranking writes to AniList directly. Placing, dragging, moving and changing tiers only change Kessa's arrangement. The header shows "Review N changes" until you apply. When nothing is waiting, it says "Scores match AniList".
- The review lists every title whose score would change, **old → new**, **grouped by tier**.
- One confirm applies them all: "Apply N scores to AniList".
- Before writing, Kessa reads AniList again. If that read fails, nothing changes (approved sync policy).
- **After applying, Undo restores the previous scores.**
- **History keeps a snapshot from before every apply**, and also before every import and tier change.
- Restoring a History snapshot goes through the same review. Nothing reaches AniList until you apply.
- Tier Setup changes (ranges, adding or removing tiers) are saved in Kessa, and the resulting score changes go through the same review ("Save and review").
- Import writes nothing to AniList. It builds Kessa's tier list only.
- Spread scoring means that placing one title can shift neighbours by about 0.1. Those shifts are part of the same review.
**Shown in the prototype, not yet confirmed by the owner (treat as proposals):**
- **Filters on the review:** All / New / Up / Down, with counts.
- **Kinds of change:** each row is tagged "New score", "Moved tier", or the shift amount (for example "+0.1").
- **Small shifts folded:** shifts of 0.1 are folded into one line per tier ("6 small shifts of 0.1 to keep the spread even · show"), so dozens of changes stay readable.
- **Changed on AniList:** if a title was changed on AniList since Kessa last read it, it's flagged at the top. You choose "Keep AniList's 7.0" or "Use Kessa's 7.4", and keeping AniList's moves the title to where that score sits.
- **Footer before applying:** "Kessa reads AniList again first. If that read fails, nothing changes. A snapshot of your current scores goes into History." It has "Keep editing" and "Apply N scores to AniList".
- **Failure:** "AniList didn't answer. Nothing was changed." with "Try again". Kessa keeps your arrangement.
- **Success:** "N scores applied on AniList", the snapshot name, and Undo. Undo works until your next change in Ranking; after that, you restore from History.
- **After Undo:** "Previous scores restored on AniList. Your arrangement in Kessa is unchanged, so these changes are waiting for review again."
- **Not designed:** partial failure (some scores applied, some not).
- **Open:** whether a single placement from the detail panel ("Finished · add a score") waits for review or writes straight away with Undo as a single-entry edit.
---
 
## Part 3 · For later screen tickets, not ticket 3
 
Everything decided for the Ranking screen itself, uncompressed.
 
### What Ranking is for
- Arranging titles into tiers is the interaction. Scores are generated from tier and order (brief).
- The owner thinks by comparison: "this is better than X but worse than Y". The order matters, and 8.6 vs 8.7 should reflect which title is better.
- The main day-to-day job is placing newly finished titles. Re-ranking everything happens rarely.
- The owner has scored little on AniList directly. The tier list started as a way to make scoring easier, and the owner wants to keep it.
- About 180 Completed anime (not 600; corrected in this chat). Rankable by default: Completed and Dropped.
### What gets ranked
- **Each AniList entry on its own:** Season 1, Season 2 and a movie are separate cards with separate places.
- **Default rankable statuses:** Completed and Dropped. Customizable in Tier Setup under "What can be ranked", with status chips and format chips.
- **Dropped titles** sit in the tiers like any other title, with a small "Dropped" label.
- **Manga** has its own separate tier list, switched with Anime | Manga, like Library.
- Turning a status or format off hides those titles from Ranking; their AniList scores stay as they are (shown in the prototype).
### Score format and tiers
- **Stay on the 10-point decimal format** (0.0–10.0). The 100-point switch was rejected.
- **Default tiers (starting values):**
  - S 9.5–10
  - A 8.5–9.4
  - B 7.0–8.4
  - C 5.0–6.9
  - D below 5 (0–4.9)
- **Tiers are customizable:** add, rename, remove, and change ranges. This fixes the known bug where Tier Setup could remove tiers but not add them.
### Scoring rule: Spread
- Titles in a tier are spaced evenly across its range, best first.
  - Starting formula: score = top − (top − bottom) × (position + 0.5) / count, rounded to 0.1.
  - With one title, it sits mid-range.
- Moving neighbours down to make room is fine. Ties are fine when a tier is crowded; the exact order still lives in Kessa.
- Every score change caused by spreading goes into the review before reaching AniList.
### Layout: D · Mix (approved)
- **Shell:** the 64px rail with Ranking selected.
- **Header:**
  - "Ranking" title and a count line ("31 ranked · 6 unranked · Completed and Dropped").
  - On the right: Anime | Manga, Board | List | Place, Tier Setup, History, and the primary "Review N changes". When nothing is waiting, a dashed "Scores match AniList".
- **Main area (left):** Board, List or Place, chosen with the switch.
- **Unranked column (right, about 340px, from B):**
  - Heading "Unranked · N · newest finish first".
  - The primary "Place all N, one by one" button.
  - The hint "Or click one to place it, or drag it straight into a tier".
  - Then cards with thumbnail, title, entry, "finished <when>", and a Dropped label where relevant.
  - Click a card to place that title, or drag it straight into a tier.
  - Dragging a ranked title onto the column sends it back to Unranked.
  - When empty: "Everything is placed. New Completed and Dropped titles land here."
- **Default view:** Board. Ranking reopens on whichever view you used last, like Library's status.
### Board view (from A)
- One row per tier, separated by thin lines.
  - Left block: the large tier letter, its range ("8.5–9.4") and its count ("8 titles").
  - Right: a wrapping grid of small posters, best first.
- **Each poster shows:**
  - The rank badge "#n".
  - "Dropped" where relevant.
  - Title.
  - Score, with the old AniList score crossed out when it changed, or "new" when there was no score.
- **Drag and drop:**
  - Drop on a poster to go just before it.
  - Drop on a tier row to go to the end of that tier.
  - Drop on the Unranked column to un-rank.
- Clicking a poster opens the side panel (see below). The selected poster gets a ring.
- Footnote: scores are spread evenly across each tier, and nothing is sent to AniList until you review and apply.
- For the ticket: poster columns come from a minimum poster width, like Library and Calendar.
### List view (from B · Ladder)
- The same tiers as rows, best first.
- The tier heading (letter, range, count) stays visible while scrolling.
- **Each row shows:** rank, thumbnail, title, entry, Dropped pill, and the score on the right (old one crossed out, or "new"), plus a drag handle.
- **Moving:** drag rows. Dropping on a tier heading puts the title at the top of that tier.
- In B, a selected row showed inline Up, Down and Move to tier controls. In D, selecting a title opens the side panel instead.
### Place view (from C · Duel; built as the third view)
- **Ways in:** choosing "Place · N" in the switch, clicking "Place all N, one by one", or clicking an unranked title.
- **Step 1, rough tier:**
  - Large poster, "<Finished/Dropped> <when>", title, entry.
  - "Roughly where does it belong?" with the tier picker (letters and ranges).
  - In Place all mode, "Skip for now" moves the title to the end of the queue.
- **Step 2, comparisons:**
  - "Tier A · question 2 of about 3 · which is better?"
  - Two large posters side by side: the title being placed, and a title already in that tier with its place and score. Click the better one.
  - Questions narrow the spot by halving (about log2 of the tier size).
  - "Too close to call" places it right below the comparison title.
  - "Wrong tier" goes back to step 1.
- **Step 3, result:**
  - "Placed", title, "#n in tier X · score Y", "Below … · above …", and how many neighbours shift ("N other titles in X shift by about 0.1. Nothing is sent until you review.").
  - Then "Next: <title>" in Place all mode, or "Done", plus "Undo placement".
- **Under the stage:** a compact tier strip with tiny thumbnails per tier. While you answer, the stretch where the title can still land is outlined, the comparison title gets a ring, and everything else dims.
- **Close and leave:** a close button stops placing. Switching to Board or List pauses placing. Done returns to the view you came from.
- In Place all mode, a corner label reads "Placing all · N left".
- The stage background takes a soft glow from the title's own hue (one cinematic moment for this screen).
### Side panel for ranked titles (D)
- The 460px panel with the title's banner and tint, poster, title, entry and status. It slides over the Unranked column.
- **Tiles:**
  - Score ("New score" / "AniList has 8.9" / "Same as AniList")
  - Tier (with its range)
  - Place ("#3 of 9 in A")
- "Worse than <title>" and "Better than <title>". These cross tier edges ("Nothing · top of the list" at the very ends).
- **Move up / Move down:** at a tier's edge, moving continues into the next tier.
- "Move to tier" chips.
- "Re-place with questions", which sends the title back through the Place stage.
- "Back to Unranked".
- Close with × (and Esc, per the shared panel rules).
### Placing from other screens
- The detail panel's "Finished · add a score" (on every screen) uses the same placing steps: pick a tier, then 2–4 "better or worse than X?" questions, without leaving the screen.
- Ranking itself is for fine-tuning and the Unranked pile.
- In A · Board the same in-panel flow appears for unranked titles: "Place this title", "Which tier does it belong in?", "Better or worse than X?" with Better and Worse buttons, and "Pick a different tier". It's the reference for the panel version.
- Whether the panel placement waits for review or writes directly is open (see 2c).
### Unranked pile
- **Always present** (the right column in D). It shrinks as you place titles. You can clear it in one sitting (Place all) or a few at a time.
- **New entries:** newly Completed and Dropped titles land here, newest finish first.
### Review step (shared screen)
- Reached from "Review N changes".
- Lists old → new scores grouped by tier, with one confirm to apply.
- Undo after applying; a History snapshot before each apply.
- "Back to Ranking" and "Keep editing" return without sending anything.
- Full details are under "For ticket 2c".
### Tier Setup (shared screen, "Tier Setup" tab)
- Reached from the header's Tier Setup.
- **Header:** the Anime | Manga switch and the Tier Setup | History | Import tabs.
- **Scale bar:** the 0–10 scale split into the tiers, proportional to their ranges.
- **Each tier row:**
  - Name (editable)
  - "Starts at" (editable; the bottom tier always starts at 0)
  - The computed range
  - Title count
  - Remove
- **How ranges work:** each tier runs from where it starts up to just below the tier above it, so ranges can't overlap or leave gaps. The top tier always ends at 10, the bottom one starts at 0.
- **Adding tiers:** "+ Add a tier here" between any two tiers, and "+ Add a tier above <top>". A new tier starts halfway between its neighbours. A tier added above S is named "S+" by default.
- **Removing tiers:**
  - It asks: "Remove tier X? Its N titles join Y, and their range grows to …", with Remove and Keep it.
  - Titles go to the tier below, or the tier above when removing the bottom tier.
  - At least two tiers must remain.
- "Reset to S, A, B, C, D".
- **What can be ranked:** status chips (Completed and Dropped on by default; Watching, Paused and Rewatching off) and format chips.
- **Saving:** "Save and review" when something changed. The resulting score changes go through the review.
### History (shared screen, "History" tab)
- History is a set of saved backups of tier states, in case something goes wrong (the owner's existing feature, kept).
- Kessa saves a snapshot of every tier, order and score before each apply, import or tier change.
- **Each snapshot shows:** date and time, a label ("Before applying 15 changes", "Before changing tier ranges", "Before import"), and title and tier counts.
- **Preview** expands to show the per-tier counts and what restoring would change.
- **Restore…** opens the normal review. Nothing reaches AniList until you apply.
### Import (shared screen, "Import" tab)
- Import brings all AniList scores into the tier list (the owner's existing feature, kept).
- Works per list: Anime or Manga.
- **Summary tiles:**
  - Found (Completed and Dropped)
  - Have a score (placed in tiers by score)
  - No score (go to Unranked)
- **After importing: "Keep your AniList scores for now" (APPROVED default).** Imported scores stay exactly as they are, and a tier re-spreads only when you change something in it. The alternative, "Spread every tier now", was rejected as the default; whether to keep it as a choice on the screen wasn't decided.
- A snapshot "Before import" is saved first.
- Import replaces the current order and writes nothing to AniList.
- On success: "Imported. N placed in tiers, N waiting in Unranked. Snapshot saved in History." with "Open Ranking".
### Manga
- Manga gets its own tier list.
- **Empty state:** "Your manga tier list is empty", with the explanation that manga gets its own tiers, and "Import manga scores".
### Ticket order
- Ranking isn't yet in step 8's port list. Add it after Calendar: "Ranking (direction D · Mix)".
- The audit quick win "Score Tier Setup can remove tiers but not add them" folds into the Ranking port.
### Brief updates made with this handoff
- Section 2, Ranking: replaced with direction D · Mix and the decisions above.
- Section 2, Shell: back and forward arrows across Kessa.
- Section 5: the Ranking canvas link added; the old Ranking prototype marked superseded.
- Section 6: Ranking added to step 8; the Tier Setup quick win folded in.
- Section 8: the Ranking open questions replaced.
 