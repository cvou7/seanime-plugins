// The rules for opening, importing, dropping, placing, changing tiers, pushing, undoing and restoring. Everything outside is
// passed in, so Node tests run it with a fake AniList. Inlined after state.ts and history.ts.
// Only a push (or the Undo of one) writes to AniList.
import { drop, importState, changedIds, reconcile, noteOutside, putAway, view, upgrade, tierOf, placedInfo, resetTiers, setTiers } from "./state.ts"
import { snapshot, addSnapshot, readSnapshot, summary, restore } from "./history.ts"
import { DEFAULT_TIERS } from "./logic.mjs"
import { TEST_ACCOUNT, confirmedAccounts } from "../shared/anilist.ts"

// AniList currently allows about 30 a minute, and every score in a request counts as one. Using all
// 30 still ran into its limit (Seanime then blocks for a minute, deaf to Stop), so leave room.
export const PER_MINUTE = 24
export const BATCH = 10
const WINDOW = 65000

// al: shared/anilist.ts. load(): rankable titles from Seanime's collection.
// storage: get(key) -> string or undefined, set(key, string).
export function createController(deps: { al: any, load: () => any[], storage: any, now: () => number }) {
    const al = deps.al
    let state: any = null
    let titles: any[] = []
    let plan: any[] = []     // what the review on screen showed
    let run: any = null      // the push in progress
    let spent: any[] = []    // recent AniList use: {at, cost}
    let beforePlace: any = null  // the state "Undo placement" goes back to

    // The signed-in account this page works on. Each account keeps its own state, snapshots and
    // last push. dronebat's keep the plain names they had before accounts existed.
    let acct: any = null
    const mine = ["state", "lastPush", "snapshots", "pushed", "setupDraft"]
    function key(name: string): string {
        return acct && acct.id !== TEST_ACCOUNT.id && mine.indexOf(name) >= 0 ? "a" + acct.id + ":" + name : name
    }
    function read(name: string): any {
        const text = deps.storage.get(key(name))
        return text ? JSON.parse(text) : null
    }
    function write(name: string, value: any): void {
        deps.storage.set(key(name), JSON.stringify(value))
    }
    function accounts(): any {
        return confirmedAccounts(deps.storage.get("accounts"))
    }
    function confirmed(): boolean {
        return !!acct && !!accounts()[String(acct.id)]
    }
    // The account's first push asks for its name again and keeps a backup first.
    function firstPush(): boolean {
        return !!acct && acct.id !== TEST_ACCOUNT.id && !read("pushed")
    }
    function accountInfo(): any {
        return acct ? { id: acct.id, name: acct.name, confirmed: confirmed(), firstPush: confirmed() && firstPush() } : null
    }
    function readState(): any {
        return upgrade(read("state"))
    }
    function save(): void {
        write("state", state)
    }
    function lastPush(): any[] {
        return read("lastPush") || []
    }
    function titleOf(id: number): string {
        const t = titles.filter((x) => x.id === id)[0]
        return t ? t.title : String(id)
    }
    function result(ok: boolean, message: string): any {
        return { ok: ok, message: message }
    }
    function page(): any {
        const lastView = read("lastView") || "board"
        if (!state) return { needsImport: true, found: titles.length, lastView: lastView, account: accountInfo() }
        const v = view(state, titles)
        v.canUndo = run ? 0 : lastPush().length
        v.lastView = lastView
        v.account = accountInfo()
        v.setupDraft = read("setupDraft")
        return v
    }
    // How many titles each tier holds.
    function counts(s: any): any {
        const out: any = {}
        s.tiers.forEach((t: any) => (out[t.id] = s.board[t.id].length))
        return out
    }
    const draftTiers = (tiers: any[]) => tiers.map((t) => ({ id: t.id, name: t.name, min: t.min, holds: [t.id] }))
    function keep(why: string, asOnAniList: boolean, pinned?: boolean): void {
        write("snapshots", addSnapshot(read("snapshots") || [], snapshot(state, deps.now(), why, asOnAniList, pinned)))
    }
    // The board changed, so an earlier push can no longer be undone from the toolbar.
    function boardChanged(): void {
        plan = []
        beforePlace = null
        // Storage writes are slow, so only when there is something to forget.
        if (lastPush().length) write("lastPush", [])
    }
    const busy = () => result(false, "A sync is running. Wait for it to finish or stop it.")

    // ------------------------------------------------------------ rate limit

    function use(cost: number): void {
        spent.push({ at: deps.now(), cost: cost })
    }
    function used(): number {
        spent = spent.filter((x) => x.at > deps.now() - WINDOW)
        return spent.reduce((n, x) => n + x.cost, 0)
    }

    // ------------------------------------------------------------ push

    // Fresh entries for these changes, straight from AniList. Throws if it can't be reached.
    function freshFor(userId: number, changes: any[]): any {
        use(Math.ceil(changes.length / 50))
        return al.readEntries(userId, changes.map((c) => c.id))
    }

    // Splits changes into those still safe to write and the rest, recording why.
    function check(changes: any[], fresh: any): any[] {
        return changes.filter((c) => {
            const e = fresh[c.id]
            if (!e || (e.status !== "COMPLETED" && e.status !== "DROPPED")) {
                run.skipped.push({ title: titleOf(c.id), why: "no longer on your list as Completed or Dropped" })
                if (state.items[c.id]) putAway(state, c.id)
                return false
            }
            state.items[c.id].e = e.id
            if (e.score === c.to) {
                saved(c)
                return false
            }
            if (e.score !== c.from) {
                noteOutside(state.items[c.id], e.score)
                run.skipped.push({ title: titleOf(c.id), why: "changed on AniList" })
                return false
            }
            return true
        })
    }

    function saved(c: any): void {
        const item = state.items[c.id]
        item.s = c.to
        item.f = 0
        run.saved++
        if (run.kind === "push") write("lastPush", lastPush().concat([c]))
        else write("lastPush", lastPush().filter((x) => x.id !== c.id))
    }

    function progress(extra?: any): any {
        const out: any = {
            running: !!run, kind: run.kind, total: run.total, saved: run.saved, skipped: run.skipped,
            waiting: run.queue.length + run.unsaved, stopping: run.stop, wait: 0, message: "", ok: true,
        }
        Object.keys(extra || {}).forEach((k) => (out[k] = extra[k]))
        return out
    }

    function finish(how: string, message?: string): any {
        const done = progress()
        done.running = false
        done.ok = how === "done"
        const verb = run.kind === "undo" ? "restored" : "saved"
        let text = done.saved + " of " + done.total + " scores " + verb + "."
        if (how === "stopped") text = "Stopped. " + text
        if (message) text = message + " " + text
        if (done.skipped.length) text += " " + done.skipped.length + " skipped."
        if (done.waiting) text += " " + done.waiting + " still waiting."
        done.message = text
        run = null
        // If this fails, Seanime's own pages catch up on its next refresh.
        if (done.saved) { try { al.refresh() } catch (e) { } }
        return done
    }

    function start(kind: string, changes: any[]): any {
        if (run) return busy()
        beforePlace = null
        if (!changes.length) return result(false, "There is nothing to " + (kind === "undo" ? "undo." : "sync."))
        let userId = 0
        let fresh: any
        try {
            use(1)
            userId = al.viewerId()
            if (!acct || userId !== acct.id) {
                return result(false, "The signed-in AniList account is not the one this page was opened for. Reopen the page. Nothing was written.")
            }
            if (!confirmed()) {
                return result(false, "Writes are off for " + acct.name + " until you confirm the account. Nothing was written.")
            }
            fresh = freshFor(userId, changes)
        } catch (e) {
            return result(false, "AniList didn't answer. Nothing was written.")
        }
        if (kind === "push") {
            // The first push on a new account also keeps a backup that is never pushed out.
            if (firstPush()) keep("Before first sync (backup, kept)", true, true)
            keep("Before syncing " + changes.length + (changes.length === 1 ? " change" : " changes"), true)
            write("lastPush", [])
            write("pushed", 1)
        }
        run = { kind: kind, userId: userId, total: changes.length, saved: 0, skipped: [], queue: [], unsaved: 0, stop: false }
        run.queue = check(changes, fresh)
        plan = []
        save()
        return progress()
    }

    // One batch, or a wait. The caller keeps calling while the answer says running.
    function step(): any {
        if (!run) return { running: false, none: true }
        if (!run.queue.length) return finish("done")
        if (run.stop) return finish("stopped")
        // A batch costs the account check, the fresh read and one per score.
        const room = PER_MINUTE - used() - 2
        const size = Math.min(BATCH, run.queue.length)
        if (room < Math.min(size, 5)) {
            const seconds = Math.max(1, Math.ceil((spent[0].at + WINDOW - deps.now()) / 1000))
            return progress({ wait: 1000, message: "Waiting for AniList's limit, about " + seconds + " s" })
        }
        const batch = run.queue.slice(0, Math.min(size, room))
        let fresh: any
        try {
            fresh = freshFor(run.userId, batch)
        } catch (e) {
            return finish("failed", "AniList didn't answer, so the sync stopped.")
        }
        run.queue = run.queue.slice(batch.length)
        const ready = check(batch, fresh)
        if (ready.length) {
            use(1 + ready.length)
            try {
                const now = al.writeScores(ready.map((c) => ({ id: state.items[c.id].e, score: c.to })))
                ready.forEach((c) => {
                    if (now[state.items[c.id].e] === c.to) saved(c)
                    else run.unsaved++
                })
                if (run.unsaved) {
                    save()
                    return finish("failed", "AniList did not keep every score, so the sync stopped.")
                }
            } catch (e: any) {
                return failedBatch(ready, String((e && e.message) || e))
            }
        }
        save()
        if (!run.queue.length) return finish("done")
        return progress({ wait: 200 })
    }

    // Part of a failed request may have arrived, so ask what AniList holds now.
    function failedBatch(batch: any[], error: string): any {
        let message = error.indexOf("Writes are blocked") >= 0 ? error : "A write to AniList failed, so the sync stopped."
        try {
            const fresh = freshFor(run.userId, batch)
            batch.forEach((c) => {
                if (fresh[c.id] && fresh[c.id].score === c.to) saved(c)
                else run.unsaved++
            })
        } catch (e) {
            run.unsaved += batch.length
            message += " Couldn't confirm what was saved; reopen the page to check."
        }
        save()
        return finish("failed", message)
    }

    return {
        view: page,
        step: step,
        running: (): any => (run ? progress() : null),

        open(): any {
            if (run) return { view: page(), warning: "" }
            plan = []
            beforePlace = null
            let warning = ""
            // Which account is signed in decides whose data is shown. If AniList can't say, the
            // account used last is shown and writes stay blocked until it answers.
            try {
                use(1)
                const who = al.viewer()
                acct = { id: who.id, name: who.name }
                deps.storage.set("lastAccount", JSON.stringify(acct))
            } catch (e) {
                const lastText = deps.storage.get("lastAccount")
                acct = lastText ? JSON.parse(lastText) : TEST_ACCOUNT
                warning = "AniList didn't answer. Showing the scores from last time."
            }
            titles = deps.load()
            state = readState()
            if (state && !warning) {
                // Seanime silently hands back a saved copy of the collection when AniList is
                // unreachable, so ask AniList something fresh before trusting it.
                try {
                    use(1)
                    const userId = acct.id
                    const ids = changedIds(state, titles)
                    const confirmed: any = {}
                    if (ids.length) {
                        use(Math.ceil(ids.length / 50))
                        const fresh = al.readEntries(userId, ids)
                        ids.forEach((id) => { if (fresh[id]) confirmed[id] = fresh[id].score })
                    }
                    state = reconcile(state, titles, confirmed)
                    save()
                } catch (e) {
                    warning = "AniList didn't answer. Showing the scores from last time."
                }
            }
            return { view: page(), warning: warning }
        },

        // Replaces the arrangement with one built from AniList scores. Writes nothing to AniList.
        importScores(): any {
            if (run) return busy()
            titles = deps.load()
            state = readState()
            if (state) keep("Before import", false)
            state = importState(titles, state ? state.tiers : DEFAULT_TIERS)
            save()
            boardChanged()
            const v = view(state, titles)
            return result(true, "Imported: " + v.ranked + " placed in tiers, " + v.unranked.length + " in Unranked. Nothing was written to AniList.")
        },

        // Rearranges the board only.
        drop(id: number, tier: string | null, beforeId: number | null): any {
            if (run) return busy()
            if (!state || !state.items[id]) return result(false, "That title is no longer here. Reopen the page.")
            const next = drop(state, id, tier, beforeId)
            if (!next) return result(true, "")
            state = next
            save()
            boardChanged()
            return result(true, "")
        },

        // The owner confirms the signed-in account for writing by typing its name. Nothing is written.
        confirmAccount(typed: string): any {
            if (run) return busy()
            let who: any
            try {
                who = al.viewer()
            } catch (e) {
                return result(false, "AniList didn't answer. Try again.")
            }
            if (!acct || who.id !== acct.id) return result(false, "The signed-in account changed. Reopen the page.")
            if (String(typed || "").trim().toLowerCase() !== String(who.name).toLowerCase()) {
                return result(false, "That is not the account name. Type " + who.name + " to confirm.")
            }
            const all = accounts()
            all[String(who.id)] = who.name
            deps.storage.set("accounts", JSON.stringify(all))
            return result(true, "Writes are on for " + who.name + ". Nothing is written until you sync.")
        },
        // Tier Setup edits survive a page reload. Only a draft for this account's board is kept.
        saveDraft(draft: any): void {
            if (draft || read("setupDraft")) write("setupDraft", draft || null)
        },

        // The last view used, so the page reopens on it.
        setView(name: string): void {
            if (["board", "list", "place"].indexOf(name) >= 0 && (read("lastView") || "board") !== name) write("lastView", name)
        },

        // Puts an unranked title where the Place questions found it. Writes nothing to AniList.
        place(id: number, tier: string, beforeId: number | null): any {
            if (run) return busy()
            if (!state || !state.items[id] || tierOf(state.board, id)) return result(false, "That title is no longer in Unranked.")
            if (!state.board[tier] || (beforeId !== null && state.board[tier].indexOf(beforeId) < 0)) {
                return result(false, "The tier changed meanwhile. Place the title again.")
            }
            const old = state
            state = drop(old, id, tier, beforeId)
            save()
            boardChanged()
            beforePlace = old
            const out = result(true, "")
            out.placed = placedInfo(old, state, id)
            return out
        },
        undoPlace(): any {
            if (run) return busy()
            if (!beforePlace) return result(false, "That placement can no longer be undone here. Use History or drag it.")
            state = beforePlace
            save()
            boardChanged()
            return result(true, "Placement undone.")
        },

        // What Tier Setup starts from, and what "Reset" would give.
        setup(): any {
            if (!state) return null
            return {
                tiers: draftTiers(state.tiers), counts: counts(state),
                resetTiers: draftTiers(DEFAULT_TIERS), resetCounts: counts(resetTiers(state)),
            }
        },
        previewTiers(draft: any): any {
            if (!state) return { error: "Import first.", changes: 0 }
            const next = setTiers(state, draft)
            return { error: next.error, changes: next.changes || 0 }
        },
        // Saves the tiers. Scores that change become pending; nothing is written to AniList.
        saveTiers(draft: any): any {
            if (run) return busy()
            if (!state) return result(false, "Import first.")
            const next = setTiers(state, draft)
            if (next.error) return result(false, next.error)
            let out: any
            if (next.same) {
                out = result(true, "Nothing changed.")
            } else {
                keep("Before changing tiers", false)
                write("setupDraft", null)
                state = next.state
                save()
                boardChanged()
                out = result(true, next.changes ? "" : "Tiers saved. No scores change.")
            }
            out.saved = true
            out.changes = next.changes
            return out
        },

        // Every pending change, old -> new, grouped by tier. confirm() pushes exactly this.
        review(): any {
            plan = []
            const groups: any[] = []
            if (state) {
                const v = view(state, titles)
                v.rows.forEach((row: any) => {
                    const changes = row.cards.filter((c: any) => c.next !== null)
                        .map((c: any) => ({ id: c.id, from: c.score, to: c.next }))
                    if (!changes.length) return
                    plan = plan.concat(changes)
                    groups.push({ tier: row.name, changes: changes.map((c: any) => ({ title: titleOf(c.id), from: c.from, to: c.to })) })
                })
            }
            return { groups: groups, total: plan.length }
        },
        // typed: the account name, asked for on an account's first push.
        confirm(typed?: string): any {
            if (run) return busy()
            if (confirmed() && firstPush() && String(typed || "").trim().toLowerCase() !== String(acct.name).toLowerCase()) {
                return result(false, "Type the account name (" + acct.name + ") to confirm the first sync. Nothing was written.")
            }
            return start("push", plan)
        },
        stop(): void {
            if (run) run.stop = true
        },
        // Puts the last push's previous scores back on AniList. The arrangement stays.
        undoPush(): any {
            return start("undo", lastPush().filter((c) => state && state.items[c.id])
                .map((c) => ({ id: c.id, from: c.to, to: c.from })))
        },

        history(): any {
            return (read("snapshots") || []).map(summary)
        },
        // Changes the board only; what then differs from AniList is pending.
        restoreSnapshot(at: number): any {
            if (run) return busy()
            const snap = (read("snapshots") || []).filter((s: any) => s.at === at)[0]
            if (!snap || !state) return result(false, "That snapshot is no longer there.")
            const next = restore(state, readSnapshot(snap))
            keep("Before restore", false)
            state = next
            save()
            boardChanged()
            const pending = view(state, titles).pending
            return result(true, "Restored. Nothing was written to AniList; " + pending + (pending === 1 ? " change is" : " changes are") + " waiting to sync.")
        },
    }
}
