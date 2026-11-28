# T4 ticket (draft): Switch the tier list to John's real account

Status: **approved by John Nov 28, 2026 with answers: keep dronebat test mode (yes), account sorrowedwillow, no small first push (no), fix the second-browser bug (yes).**

## Goal

John can use the tier list on his real AniList account, with a safe first sync and a way back, and the plugin
can still be pointed at the throwaway account dronebat for testing.

## Where things stand

- The plugin only writes when the signed-in AniList account has ID 8407567 (dronebat). The check is in
  `shared/anilist.ts` (`ALLOWED_VIEWER_ID`, `guard()`) and again in `tiers/controller.ts` (`start()`).
- Nothing is saved per account today: the board, tiers, pending changes and History are one set in plugin
  storage. Pointing the plugin at the real account without care would mix dronebat's board with the real list.
- Already in place: fresh read before every write, Import writes nothing, review before a push, a History
  snapshot before every push (30 kept), a safe stop, Undo.

## What it should do

1. **The account is a setting, not a hard-coded number.** The page shows which account it will write to
   ("Writing to: <name>"). The plugin writes only to the account John has confirmed. dronebat stays the
   default until John confirms the real one.
2. **Switching account is a deliberate step.** John confirms by typing the account name. After a switch the plugin
   starts clean for that account: it does a fresh Import, writes nothing, and shows zero pending changes.
3. **Each account keeps its own board, tiers, pending changes and History.** Switching back to dronebat brings
   back its own board untouched; the real account's data never mixes with it.
4. **A safe first sync on the real account.**
   - Import first. John checks the board looks like his real list and that nothing is pending.
   - Before the first push, the plugin keeps a pinned backup of every score on the account ("Before first sync").
     It is never pushed out of the 30 kept.
   - The review list and the single confirm stay as they are. For the first push on a new account the confirm
     also shows the account name and the number of entries, and asks John to type the account name again.
   - Restoring the pinned backup puts the scores back through the normal review and push.
5. **Fix the Tier Setup loss.** Opening Seanime in a second browser once closed an open Tier Setup and lost
   unsaved edits (not confirmed, probably Seanime reloading the page). Find out whether it is real. If it is,
   unsaved Tier Setup edits survive a page reload.
6. Update `CLAUDE.md` and the brief: the "dronebat only" rule becomes "writes only to the confirmed account", and
   the real account is never written to without John's say-so in the thread.

## Not in this ticket

Manga tier list, the sequels plugin, any change to scoring or the look.

## Checks (all on dronebat, or read-only on the real account)

1. Tests pass, with new ones for the account switch and per-account data.
2. On dronebat: switch to a second account ID in a fake test, confirm nothing is written until confirmed, switch
   back and the old board is intact.
3. On dronebat: a push still works and writes only `score` and `updatedAt`.
4. Real account: **read only.** Import shows the real list, zero pending changes, zero writes. John then decides
   whether to do the first push himself.
5. Tier Setup edits survive a reload (if the bug is real).
6. John's Denshi check by hand.

## Questions for John

1. **Keep a test mode?** Recommended: yes, as above (the account setting, dronebat one switch away). The
   alternative is removing the guard entirely, which is simpler but leaves no protection against a wrong
   login.
2. **Which account?** I need the real account's AniList username. I will read its ID myself; the plugin never
   writes to it until you confirm.
3. **Extra caution on the first push?** Recommended: the pinned backup plus typing the account name. Optional
   extra: a first push limited to a small batch (say 10 entries) so you can look at AniList before the rest.
4. **Second-browser bug:** fix it inside this ticket (recommended, it is small) or leave it.
