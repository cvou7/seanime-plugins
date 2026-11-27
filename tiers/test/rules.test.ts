import { test } from "node:test"
import assert from "node:assert/strict"
import { createAniList, ALLOWED_VIEWER_ID } from "../../shared/anilist.ts"
import { createController } from "../controller.ts"
import { spread, view } from "../state.ts"

// A fake AniList behind the real shared helpers: it answers the GraphQL they send.
function world(scores: Record<number, number>) {
    const entries: any = {}
    Object.keys(scores).map(Number).forEach((id) => (entries[id] = { id: id * 10, mediaId: id, status: "COMPLETED", score: scores[id] }))
    const w: any = {
        entries, viewer: ALLOWED_VIEWER_ID, down: false, failWrite: false, writes: [] as any[], queries: [] as string[], collection: null,
        store: {} as any,
    }
    const al = createAniList({
        refresh: () => { },
        query: (query: string, v: any) => {
            w.queries.push(query)
            if (w.down) throw new Error("dial tcp: connection refused")
            if (query.includes("Viewer")) return { Viewer: { id: w.viewer } }
            if (query.startsWith("mutation")) {
                if (w.failWrite) throw new Error("500")
                const e: any = Object.values(w.entries).find((x: any) => x.id === v.id)
                if (!e) throw new Error("Not Found.")
                w.writes.push({ ...v })
                e.score = v.s
                return { SaveMediaListEntry: { id: e.id, score: e.score } }
            }
            if (query.includes("mediaId_in")) {
                return { Page: { mediaList: v.m.filter((m: number) => w.entries[m]).map((m: number) => ({ ...w.entries[m] })) } }
            }
            return { Page: { mediaList: Object.values(w.entries).filter((x: any) => x.id === v.id).map((x: any) => ({ ...x })) } }
        },
    })
    const load = () => Object.values(w.collection || w.entries).map((e: any) => ({
        id: e.mediaId, entryId: e.id, title: "T" + e.mediaId, cover: "", status: e.status, score: e.score, finished: 0,
    }))
    w.al = al
    w.make = () => createController({ al, load, now: () => 1, storage: { get: (k: string) => w.store[k], set: (k: string, v: string) => (w.store[k] = v) } })
    return w
}

function imported(scores: Record<number, number>) {
    const w = world(scores)
    const c = w.make()
    c.open()
    c.importScores()
    return { w, c }
}
const card = (v: any, id: number) => v.rows.flatMap((r: any) => r.cards).concat(v.unranked).find((x: any) => x.id === id)
const row = (v: any, tier: string) => v.rows.find((r: any) => r.id === tier).cards.map((x: any) => x.id)

test("spread spaces a tier evenly, best first; one title sits mid-range", () => {
    assert.deepEqual(spread("S", 1), [98])
    assert.deepEqual(spread("A", 3), [93, 90, 87])
    assert.deepEqual(spread("B", 2), [81, 74])
    assert.equal(Math.min(...spread("D", 200)), 1)
    assert.equal(spread("S", 40).every((s) => s >= 95 && s <= 100), true)
})

test("import keeps every score, writes nothing and snapshots what was there", () => {
    const { w, c } = imported({ 1: 100, 2: 90, 3: 0 })
    assert.equal(c.view().pending, 0)
    assert.deepEqual(row(c.view(), "A"), [2])
    assert.equal(c.view().unranked[0].id, 3)
    assert.equal(w.store.snapshots, undefined)
    c.importScores()
    assert.equal(JSON.parse(w.store.snapshots).length, 1)
    assert.equal(w.writes.length, 0)
})

test("a drop writes only the moved title, by entry id; neighbours stay pending", () => {
    const { w, c } = imported({ 1: 92, 2: 90, 3: 72 })
    const r = c.drop(3, "A", 2, 72)
    assert.deepEqual(w.writes, [{ id: 30, s: 90 }])
    assert.equal(r.undo, true)
    assert.match(r.message, /T3: 7\.2 . 9\.0/)
    assert.deepEqual(row(c.view(), "A"), [1, 3, 2])
    assert.equal(card(c.view(), 1).next, 93)
    assert.equal(card(c.view(), 2).next, 87)
    assert.equal(card(c.view(), 3).next, null)
    assert.equal(c.view().pending, 2)
})

test("every read carries a never-used value", () => {
    const { w, c } = imported({ 1: 92, 3: 72 })
    c.drop(3, "A", null, 72)
    c.drop(1, "B", null, 92)
    const reads = w.queries.filter((q: string) => q.startsWith("query ($id"))
    assert.ok(reads.length >= 2 && reads.every((q: string) => q.includes("mediaId_not_in")))
})

test("a score changed on AniList blocks the write and is flagged", () => {
    const { w, c } = imported({ 1: 92, 3: 72 })
    w.entries[3].score = 65
    const r = c.drop(3, "A", null, 72)
    assert.equal(r.ok, false)
    assert.match(r.message, /score now 6\.5\). Nothing was saved/)
    assert.equal(w.writes.length, 0)
    assert.equal(card(c.view(), 3).flagged, true)
    assert.equal(card(c.view(), 3).next, null)
})

test("a failed read writes nothing; the move stays and shows as pending", () => {
    const { w, c } = imported({ 1: 92, 3: 72 })
    w.down = true
    const r = c.drop(3, "A", null, 72)
    assert.equal(r.message, "AniList didn't answer. Nothing was saved.")
    assert.equal(w.writes.length, 0)
    assert.equal(w.entries[3].score, 72)
    assert.equal(card(c.view(), 3).score, 72)
    assert.notEqual(card(c.view(), 3).next, null)
})

test("a write that fails says so", () => {
    const { w, c } = imported({ 1: 92, 3: 72 })
    w.failWrite = true
    assert.match(c.drop(3, "A", null, 72).message, /write to AniList failed. Nothing was saved/)
})

test("a title removed from the list is not recreated", () => {
    const { w, c } = imported({ 1: 92, 3: 72 })
    delete w.entries[3]
    const r = c.drop(3, "A", null, 72)
    assert.match(r.message, /no longer on your AniList list/)
    assert.equal(w.writes.length, 0)
    assert.equal(card(c.view(), 3), undefined)
})

test("another account is never written to", () => {
    const { w, c } = imported({ 1: 92, 3: 72 })
    w.viewer = 1
    assert.match(c.drop(3, "A", null, 72).message, /Writes are blocked.*Nothing was saved/)
    assert.equal(w.writes.length, 0)
})

test("undo restores the score and the place, and follows the same rules", () => {
    const { w, c } = imported({ 1: 92, 3: 72 })
    c.drop(3, "A", 1, 72)
    assert.equal(c.undo().ok, true)
    assert.equal(w.entries[3].score, 72)
    assert.deepEqual(row(c.view(), "B"), [3])
    assert.equal(c.view().pending, 0)
    assert.equal(c.undo().ok, false)

    c.drop(3, "A", 1, 72)
    w.entries[3].score = 50
    assert.match(c.undo().message, /Undo: This changed on AniList/)
    assert.equal(w.entries[3].score, 50)

    const again = imported({ 1: 92, 3: 72 })
    again.c.drop(3, "A", 1, 72)
    again.w.down = true
    assert.match(again.c.undo().message, /Nothing was saved/)
})

test("undo of a first score writes 'no score' back", () => {
    const { w, c } = imported({ 1: 92, 3: 0 })
    c.drop(3, "B", null, 0)
    assert.equal(w.entries[3].score, 77)
    c.undo()
    assert.equal(w.entries[3].score, 0)
    assert.equal(c.view().unranked[0].id, 3)
})

test("un-ranking writes nothing", () => {
    const { w, c } = imported({ 1: 92, 2: 90 })
    const r = c.drop(1, null, null, 92)
    assert.equal(r.undo, false)
    assert.equal(w.writes.length, 0)
    assert.equal(card(c.view(), 2).next, null) // alone in A: mid-range is 9.0, already its score
})

test("opening picks up new, removed, returning and outside-changed titles, across restarts", () => {
    const { w } = imported({ 1: 92, 2: 90, 3: 72 })
    const gone = w.entries[2]
    delete w.entries[2]
    w.entries[4] = { id: 40, mediaId: 4, status: "COMPLETED", score: 80 }
    w.entries[3].score = 60
    let c = w.make() // a fresh controller reads storage, as after a restart
    c.open()
    assert.deepEqual(row(c.view(), "A"), [1])
    assert.equal(c.view().unranked[0].id, 4)
    assert.equal(card(c.view(), 3).flagged, true)
    assert.equal(card(c.view(), 3).score, 60)
    assert.equal(c.view().pending, 0)

    w.entries[2] = gone
    c = w.make()
    c.open()
    assert.deepEqual(row(c.view(), "A"), [1, 2])

    // Moving the flagged title clears the flag and writes from the AniList score the page showed.
    c.drop(3, "A", null, 60)
    assert.equal(card(c.view(), 3).flagged, false)
    assert.equal(w.entries[3].score, 87)
})

test("a stale collection copy does not flag a title the plugin just wrote", () => {
    const { w, c } = imported({ 1: 92, 3: 72 })
    const stale = JSON.parse(JSON.stringify(w.entries))
    c.drop(3, "A", null, 72)
    w.collection = stale
    const later = w.make()
    later.open()
    assert.equal(card(later.view(), 3).flagged, false)
    assert.equal(card(later.view(), 3).score, w.entries[3].score)
})

test("opening while AniList is unreachable keeps the stored board and says so", () => {
    const { w } = imported({ 1: 92, 3: 72 })
    w.collection = [w.entries[1]] // a stale saved copy
    w.down = true
    const c = w.make()
    assert.match(c.open().warning, /AniList didn't answer/)
    assert.deepEqual(row(c.view(), "B"), [3])
})
