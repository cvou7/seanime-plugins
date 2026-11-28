# T3 report: Place view, List view and Tier Setup

November 27, 2026. Ticket: [t3-ticket.md](t3-ticket.md). Seanime 3.10.5, test instance on `127.0.0.1:43311`, account
dronebat (ID 8407567). Nothing was written to any other account. Not pushed to GitHub.

**Result: built, and the checks pass except the Denshi check by hand, which is the owner's.**

## What was built

- A Board, List, Place switch. The page reopens on the view used last.
- List view: one column, tier headings stay visible, drag onto a title or a heading.
- Place view: tier, then "which is better?" questions, then the result with Next, Done and Undo placement. Left and
  right arrow keys pick a title.
- Tier Setup: add, rename, remove, change "Starts at", Reset, with Save and review.
- History snapshots include the tiers. T1 and T2 state and snapshots carry over.
- `tiers/logic.mjs` holds the logic the page and the plugin share, so Node can test it.

### Choices made where the ticket didn't say

- A new tier is named after the tier below it with "+". Names are at most 12 characters.
- The tier above the bottom one must start at 0.2 or higher, because 0 means "no score" on AniList.
- Place opened from the switch or "Place all" offers Skip and Next. Clicking one title offers neither.
- "Undo placement" works until the next change to the board.
- Saving Tier Setup with nothing changed keeps no snapshot. A rename alone does save one.

## Checks

| # | Check | Result |
|---|---|---|
| 1 | Automated tests | 43 pass (`node --test tiers/test/*.test.ts`) |
| 2 | Placing, undoing a placement, List drags and tier changes write nothing | Passed: no difference in any of dronebat's 184 entries |
| 2 | A push after a tier change | Passed: added a tier above S, 24 of 24 saved. Only `score` and `updatedAt` changed, on 24 entries |
| 3 | Restart | Passed: same tiers, arrangement and view |
| 4 | Timing | Below |
| 5 | Screenshots | Below |
| 6 | Denshi by hand | **Not done: owner** |

T2's stored board and its 16 waiting changes carried over.

## Timings (180 titles, headless Chromium on the same PC)

- Switching view, inside the page: List 22-43 ms, Board 27-32 ms, Place 18-20 ms.
- One answer to the next question: 0.14-0.34 s, measured from the test driver.
- Last answer to the result (the save): 0.5 s.
- Opening Tier Setup: 0.4 s. Saving a tier change to the review: 0.65 s.
- Page opened to board shown: 2.0-4.0 s (7 s on the first open after a restart). This is slower than T1's 1.2-1.4 s,
  but the T2 build measured 3.5-4.9 s in the same session, so T3 did not cause it. The cause was not looked into.

## Behaved differently from expectations

- Once, while Tier Setup was open, opening Seanime in a second browser closed it and the unsaved edits were lost. It
  stayed open without the second browser. Likely Seanime reloading the page; not confirmed.

## State left on dronebat and the test board

- 24 S-tier scores changed by the push check.
- The test board has an extra empty tier, "S+". It can be removed in the Denshi check.
- The board was re-imported during the push check, so arrangement changes waiting before it are only in History.
- The Probe page was removed.

## For later tickets

- A ranked title can only be moved by dragging; the side panel would add Move up/down and re-placing with questions.

## Screenshots

2560×1440 versions are beside these in `t3-screens/`.

List:

![List](t3-screens/list-1280x800.png)

Place, step 1, step 2 and the result:

![Step 1](t3-screens/place-1-1280x800.png)

![Step 2](t3-screens/place-2-1280x800.png)

![Result](t3-screens/place-3-1280x800.png)

Tier Setup and the remove confirmation:

![Tier Setup](t3-screens/setup-1280x800.png)

![Remove](t3-screens/remove-1280x800.png)

A board with changed tiers:

![Custom tiers](t3-screens/board-custom-1280x800.png)
