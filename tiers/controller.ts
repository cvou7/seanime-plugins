// The rules for opening, importing, dropping and undoing. Everything outside is passed in, so Node
// tests run it with a fake AniList. Inlined after state.ts.
import { clone, drop, importState, changedIds, reconcile, noteOutside, putAway, tierOf, view } from "./state.ts"

// al: shared/anilist.ts. load(): rankable titles from Seanime's collection.
// storage: get(key) -> string or undefined, set(key, string).
export function createController(deps: { al: any, load: () => any[], storage: any, now: () => number }) {
    const al = deps.al
    let state: any = null
    let titles: any[] = []
    let undoable: any = null

    function read(key: string): any {
        const text = deps.storage.get(key)
        return text ? JSON.parse(text) : null
    }
    function save(): void {
        deps.storage.set("state", JSON.stringify(state))
    }
    function show(score: number): string {
        return score ? (score / 10).toFixed(1) : "no score"
    }
    function titleOf(id: number): string {
        const t = titles.filter((x) => x.id === id)[0]
        return t ? t.title : String(id)
    }
    function page(): any {
        return state ? view(state, titles) : { needsImport: true, found: titles.length }
    }
    function refresh(): void {
        // If this fails, Seanime's own pages catch up on its next refresh.
        try { al.refresh() } catch (e) { }
    }
    function result(ok: boolean, message: string, canUndo?: boolean): any {
        return { ok: ok, message: message, undo: !!canUndo }
    }

    // Fresh read, then write only if AniList still holds what the page showed.
    function write(id: number, entryId: number, expected: number, next: number): any {
        let fresh: any
        try {
            fresh = al.readEntry(entryId)
        } catch (e) {
            return { kind: "unreadable", message: "AniList didn't answer. Nothing was saved." }
        }
        if (!fresh) {
            return { kind: "gone", message: titleOf(id) + " is no longer on your AniList list. Nothing was saved." }
        }
        if (fresh.score !== expected) {
            return { kind: "changed", score: fresh.score, message: "This changed on AniList (score now " + show(fresh.score) + "). Nothing was saved." }
        }
        let problem = ""
        try {
            if (al.writeScore(entryId, next) === next) return { kind: "saved" }
            problem = "AniList did not keep the new score."
        } catch (e: any) {
            const text = String((e && e.message) || e)
            problem = text.indexOf("Writes are blocked") >= 0 ? text : "The write to AniList failed."
        }
        // A failed request may still have arrived, so ask what AniList holds now.
        try {
            const after = al.readEntry(entryId)
            if (after && after.score === next) return { kind: "saved" }
            if (after && after.score === expected) return { kind: "failed", message: problem + " Nothing was saved." }
        } catch (e) { }
        return { kind: "failed", message: problem + " Couldn't confirm what AniList holds now; reopen the page to check." }
    }

    // What a refused write does to the stored state.
    function refused(id: number, outcome: any): void {
        if (outcome.kind === "changed") noteOutside(state.items[id], outcome.score)
        else if (outcome.kind === "gone") putAway(state, id)
        else return
        save()
        refresh()
    }

    return {
        view: page,

        open(): any {
            undoable = null
            titles = deps.load()
            state = read("state")
            let warning = ""
            if (state) {
                // Seanime silently hands back a saved copy of the collection when AniList is
                // unreachable, so ask AniList something fresh before trusting it.
                try {
                    const userId = al.viewerId()
                    const ids = changedIds(state, titles)
                    const confirmed: any = {}
                    if (ids.length) {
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
            titles = deps.load()
            const previous = read("state")
            if (previous) {
                const history = read("snapshots") || []
                history.unshift({ at: deps.now(), why: "Before import", state: previous })
                deps.storage.set("snapshots", JSON.stringify(history.slice(0, 30)))
            }
            state = importState(titles)
            save()
            undoable = null
            const v = view(state, titles)
            return result(true, "Imported: " + v.ranked + " placed in tiers, " + v.unranked.length + " in Unranked. Nothing was written to AniList.")
        },

        // shown = the AniList score the page was showing for this title. moved() runs after the new
        // arrangement is stored and before AniList is contacted.
        drop(id: number, tier: string | null, beforeId: number | null, shown: number, moved?: () => void): any {
            if (!state || !state.items[id]) return result(false, "That title is no longer here. Reopen the page.")
            const next = drop(state, id, tier, beforeId)
            if (!next) return result(true, "")
            const before = state
            state = next
            undoable = null
            save()
            if (moved) moved()
            const name = titleOf(id)
            if (!tier) return result(true, name + " moved to Unranked. Nothing was written to AniList.")
            const item = state.items[id]
            const target = item.t
            if (target === shown && item.s === shown) return result(true, name + " moved. Its score stays " + show(shown) + ".")
            const outcome = write(id, item.e, shown, target)
            if (outcome.kind !== "saved") {
                refused(id, outcome)
                return result(false, outcome.message)
            }
            item.s = target
            save()
            refresh()
            undoable = { id: id, entryId: item.e, from: shown, to: target, before: before }
            return result(true, name + ": " + show(shown) + " → " + show(target) + " saved to AniList.", true)
        },

        // Undo is a write too, with the same checks. It also puts the title back where it was.
        undo(): any {
            const u = undoable
            if (!u) return result(false, "There is nothing to undo.")
            undoable = null
            const name = titleOf(u.id)
            const outcome = write(u.id, u.entryId, u.to, u.from)
            if (outcome.kind !== "saved") {
                refused(u.id, outcome)
                return result(false, "Undo: " + outcome.message)
            }
            state = clone(u.before)
            state.items[u.id].s = u.from
            save()
            refresh()
            return result(true, name + ": back to " + show(u.from) + (tierOf(state.board, u.id) ? "" : " in Unranked") + ".")
        },
    }
}
