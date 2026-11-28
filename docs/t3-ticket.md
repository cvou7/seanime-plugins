Ticket T3 · Place view, List view and Tier Setup

**Approved by the owner on November 27, 2026.**

Model: OpenCode (free model) or Sonnet. One session; stop only for owner decisions, the Denshi check and the end report.
Read first: `docs/brief.md` (S1 rules, sync rules), `docs/t2-report.md`, and `docs/ranking-handoff.md` (Part 3: Place view, List view, Tier Setup, Spread).
Live check: throwaway account dronebat (ID 8407567) only, in the test Seanime instance on `127.0.0.1:43311`.

## Why

The daily job is placing newly finished titles, and dragging into a crowded tier is a poor way to do it: the owner thinks by comparison. T3 adds a Place view that asks "which is better?", a List view that shows the whole order in one column, and Tier Setup so the tiers are no longer fixed at S to D.

## Outcome

Nothing in T3 writes to AniList. Placing, dragging and tier changes only change the board; scores reach AniList through T2's push.

**Views**

1. A switch: Board, List, Place (Place shows the Unranked count, for example "Place · 6"). The page reopens on the view used last.

**List view**

2. The same tiers as one column, best first. Each tier's heading (name, range, count) stays visible while scrolling. Each row shows rank, small cover, title, Dropped label, "Changed on AniList" flag, and score (old one crossed out, or "new").
3. Drag works as on the Board: drop on a row to go just before it, on a tier heading to go to the top of that tier, on the Unranked column to un-rank. The Unranked column stays on the right.

**Place view**

4. Ways in: the switch, a "Place all N, one by one" button on the Unranked column, or clicking an unranked title. The queue is newest finish first.
5. Step 1: the title's cover, name and finish date, and "Roughly where does it belong?" with a button per tier (name and range). "Skip for now" moves it to the end of the queue.
6. Step 2: two large covers, the title being placed and one already in that tier with its rank and score. Click the better one. The questions halve the range each time, so a tier of 37 takes about 5 or 6. "Too close to call" places it right below the title shown. "Wrong tier" goes back to step 1. An empty tier asks nothing. The left and right arrow keys pick the left or right title (added by the owner after approval).
7. Step 3: rank, tier, new score, the titles just above and below, and how many other titles in the tier will change. "Next" or "Done", and "Undo placement", which puts the board back as it was.
8. The next question appears at once, without waiting for a save. A title is saved when it is placed; leaving halfway leaves it Unranked.

**Tier Setup**

9. A Tier Setup screen: each tier with its name, "Starts at", the computed range and its title count. The top tier ends at 10 and the bottom one starts at 0. Each tier runs up to just below the one above, so ranges cannot overlap or leave gaps.
10. Add a tier above the top or between any two (it starts halfway; one added above the top is named after it with "+"). Rename. Change "Starts at". Remove, which first says where the titles go and what that tier's range becomes: they join the tier below, or the tier above when removing the bottom one, keeping their order. At least two tiers remain. "Reset to S, A, B, C, D" keeps the order and sorts titles into the default tiers by their current score.
11. Invalid input (empty or repeated name, a tier narrower than 0.1, starts out of order) is refused with a plain message and nothing changes.
12. Nothing changes until Save. Saving re-spreads only the tiers whose range or titles changed; a rename alone changes no score. With score changes, the button reads "Save and review" and opens the push review. "Cancel" discards.
13. The Board, List, Place, Import and History all use the saved tiers.

**Kept from T2**

14. A snapshot is saved before each tier change, and snapshots now include the tiers, so Restore brings back tiers and order together. Older snapshots restore with the default tiers. T1 and T2 stored state carries over with the default tiers.
15. While a push runs, placing, dragging and saving tiers are refused. Any of them ends "Undo last sync". Flagged titles are never part of a push until the owner moves or places them.

Looks: AMOLED black, bundled Inter, text `#e0e0e3`; everything else basic.

## Checks

1. Automated tests: placement questions land every position in a tier (including empty and one-title tiers); "Too close to call"; skip and undo placement; add, rename, remove and re-range; invalid input; only changed tiers re-spread; restore of old and new snapshots; T2 state carries over; none of it writes to AniList.
2. On dronebat, read all entries back before and after: placing, List drags and tier changes write nothing; a push after a tier change writes only those scores.
3. The arrangement, tiers and last view survive a Seanime restart.
4. Timing with about 180 titles: opening each view, one answer to the next question, and saving a tier change.
5. Screenshots at 2560×1440 and 1280×800: List, both Place steps and the result, Tier Setup, the remove confirmation, and a board with changed tiers.
6. Denshi, by hand at the end (`tools/denshi-check.ps1`): drag in List, place a few titles, add and remove a tier.

## Out of scope

The side panel for ranked titles (and its Move up/down and "Re-place with questions"), "What can be ranked" status and format choices, the tier strip and glow under the Place stage, typed scores, placing from Seanime's other pages, review filters, manga, the sequels plugin, the real account, styling beyond the above.

## Owner decisions

Answered by the owner before and during the build: 1 to 3 as recommended, 4 yes.

1. **Place** is a third view, not an overlay. Recommended: view.
2. **Side panel:** leave it out of T3. Recommended: out. A ranked title is moved by dragging.
3. **"What can be ranked"** (statuses and formats in Tier Setup): leave it out. Recommended: out, Completed and Dropped stay.
4. **Keys in Place:** none in the text above. Recommended: add left and right arrows to pick the better title, since placing many titles by mouse is slow. Say yes and it goes in as part of outcome 6.

Stop and ask during the build: anything that would write to the real account or turn the account guard off; pushing to GitHub.

## Report

`docs/t3-report.md`: what was built, the checks with results, timings, screenshots, anything that behaved differently from expectations, and anything that changes the plan for later tickets.
