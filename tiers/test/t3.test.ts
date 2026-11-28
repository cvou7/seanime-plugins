import { test } from "node:test"
import assert from "node:assert/strict"
import { DEFAULT_TIERS, ranged, checkTiers, addTier, removeTier, placeStart, placeAnswer, placeQuestions, placeQueue } from "../logic.mjs"
import { importState, drop, setTiers, resetTiers, view, reconcile, putAway, upgrade, clone } from "../state.ts"
import { snapshot, restore, summary } from "../history.ts"
import { createController } from "../controller.ts"

const title = (id: number, score: number) => ({ id, entryId: id * 10, title: "T" + id, cover: "", status: "COMPLETED", score, finished: 0 })
// S: 1 | A: 2, 3 | B: 4 | C: 5 | D: 6 | Unranked: 7, 8
const TITLES = [title(1, 98), title(2, 92), title(3, 86), title(4, 77), title(5, 60), title(6, 30), title(7, 0), title(8, 0)]
const base = () => importState(TITLES)
const draft = (tiers: any[] = DEFAULT_TIERS): any => ({ reset: false, tiers: tiers.map((t) => ({ ...t, holds: [t.id] })) })
const scores = (s: any) => Object.fromEntries(Object.keys(s.items).map((id) => [id, s.items[id].t]))

test("the questions can reach every position, in about log2 questions", () => {
    for (const count of [0, 1, 2, 3, 6, 37]) {
        const others = Array.from({ length: count }, (_, i) => i + 1)
        for (let want = 0; want <= count; want++) {
            let s: any = placeStart(others)
            const estimate = placeQuestions(s)
            while (s.at === null) s = placeAnswer(s, s.mid >= want ? "this" : "other")
            assert.equal(s.at, want, count + " titles, position " + want)
            assert.ok(s.asked <= estimate && estimate <= Math.ceil(Math.log2(count + 1)))
        }
    }
    assert.equal(placeStart([]).at, 0)
    assert.equal(placeQuestions(placeStart(Array(37).fill(0))), 6)
})

test("too close to call goes right below the title shown", () => {
    const s: any = placeStart([10, 20, 30, 40, 50])
    const close: any = placeAnswer(s, "close")
    assert.equal(close.at, s.mid + 1)
})

test("skipped titles go to the end of the queue", () => {
    assert.deepEqual(placeQueue([1, 2, 3], []), [1, 2, 3])
    assert.deepEqual(placeQueue([1, 2, 3], [1]), [2, 3, 1])
    assert.deepEqual(placeQueue([1, 2, 3], [2, 1, 9]), [3, 2, 1])
})

test("adding a tier starts halfway and takes no titles", () => {
    const tiers = draft().tiers
    const between: any = addTier(tiers, 2, "n")
    assert.deepEqual([between[2].name, between[2].min, between[2].holds], ["B+", 78, []])
    assert.deepEqual(ranged(between).map((t: any) => [t.min, t.max]).slice(1, 4), [[85, 94], [78, 84], [70, 77]])
    const above: any = addTier(tiers, 0, "n")
    assert.deepEqual([above[0].name, above[0].min], ["S+", 98])
    assert.equal(checkTiers(between), "")
    assert.equal(checkTiers(above), "")
})

test("removing a tier gives its titles to the one below, or above for the bottom one", () => {
    const tiers = draft().tiers
    const a: any = removeTier(tiers, 1)
    assert.deepEqual(a.tiers[a.into].holds, ["A", "B"])
    assert.deepEqual([a.tiers[a.into].name, ranged(a.tiers)[a.into].max], ["B", 94])
    const d: any = removeTier(tiers, 4)
    assert.deepEqual([d.tiers[d.into].name, d.tiers[d.into].min, d.tiers[d.into].holds], ["C", 0, ["C", "D"]])
    const s: any = removeTier(tiers, 0)
    assert.equal(ranged(s.tiers)[0].max, 100)
    assert.equal(removeTier(tiers.slice(0, 2), 0), null)
    assert.equal(tiers.length, 5)
})

test("invalid tiers are refused with a message", () => {
    const bad = (change: (t: any[]) => void) => {
        const t: any[] = draft().tiers
        change(t)
        return checkTiers(t)
    }
    assert.match(bad((t) => (t[0].name = "  ")), /needs a name/)
    assert.match(bad((t) => (t[1].name = "s")), /Two tiers/)
    assert.match(bad((t) => (t[1].min = 95)), /must start below S/)
    assert.match(bad((t) => (t[1].min = null)), /Starts at/)
    assert.match(bad((t) => (t[0].min = 101)), /Starts at/)
    assert.match(bad((t) => (t[4].min = 5)), /bottom tier/)
    assert.match(bad((t) => (t[3].min = 1)), /0\.2 or higher/)
    assert.match(bad((t) => t.splice(0, 4)), /two tiers/)
    const state = base()
    const d = draft()
    d.tiers[1].name = ""
    assert.ok(setTiers(state, d).error)
    assert.match(setTiers(state, { reset: false, tiers: draft().tiers.slice(1) }).error, /changed meanwhile/)
})

test("a rename changes no score", () => {
    const state = base()
    const d = draft()
    d.tiers[1].name = " Great "
    const out = setTiers(state, d)
    assert.equal(out.changes, 0)
    assert.equal(out.same, false)
    assert.equal(out.state.tiers[1].name, "Great")
    assert.deepEqual(scores(out.state), scores(state))
    assert.equal(setTiers(state, draft()).same, true)
})

test("only tiers whose range or titles changed are re-spread", () => {
    const state = base()
    const d = draft()
    d.tiers[2].min = 75 // B 7.5-8.4, and C now reaches 7.4
    const out = setTiers(state, d)
    assert.deepEqual([out.state.items[4].t, out.state.items[5].t], [80, 62])
    for (const id of [1, 2, 3, 6]) assert.equal(out.state.items[id].t, state.items[id].t)
    assert.equal(out.changes, 2)
    const v = view(out.state, TITLES)
    assert.equal(v.pending, 2)
    assert.deepEqual([v.rows[2].min, v.rows[3].max], [75, 74])
})

test("a removed tier's titles keep their order in the tier that takes them", () => {
    const state = base()
    const gone: any = removeTier(draft().tiers, 1)
    const out = setTiers(state, { reset: false, tiers: gone.tiers })
    assert.deepEqual(out.state.board.B, [2, 3, 4])
    assert.equal(out.state.board.A, undefined)
    assert.equal(out.state.items[1].t, 98) // S untouched
    assert.ok(out.state.items[2].t <= 94 && out.state.items[2].t > out.state.items[4].t)
})

test("new tier ids work for drops, and a title that left comes back where its tier went", () => {
    const state = base()
    putAway(state, 3)
    const added: any = addTier(draft().tiers, 0, "n1")
    let next = setTiers(state, { reset: false, tiers: added }).state
    next = drop(next, 7, "n1", null)
    assert.deepEqual(next.board.n1, [7])
    assert.equal(next.items[7].t, 99)
    const gone: any = removeTier(draft(next.tiers).tiers, 2) // A joins B
    next = setTiers(next, { reset: false, tiers: gone.tiers }).state
    assert.equal(next.away[3].tier, "B")
    const back = reconcile(next, TITLES, {})
    assert.ok(back.board.B.includes(3))
})

test("reset keeps the order and sorts titles into the default tiers by score", () => {
    const gone: any = removeTier(draft().tiers, 1)
    const custom = setTiers(base(), { reset: false, tiers: gone.tiers }).state
    const reset = resetTiers(custom)
    assert.deepEqual(reset.tiers, DEFAULT_TIERS)
    const order = (s: any) => s.tiers.flatMap((t: any) => s.board[t.id])
    assert.deepEqual(order(reset), order(custom))
    const d = { reset: true, tiers: DEFAULT_TIERS.map((t) => ({ ...t, holds: [t.id] })) }
    const out = setTiers(custom, d)
    assert.equal(out.error, "")
    assert.deepEqual(order(out.state), order(custom))
    // Reset with nothing to move changes nothing.
    assert.equal(setTiers(base(), d).same, true)
})

test("snapshots carry the tiers; older ones come back with the default tiers", () => {
    const state = base()
    const old = clone(state)
    delete old.tiers
    const t2 = { at: 1, why: "t2", board: old.board, scores: scores(old) }
    const t1 = { at: 2, why: "t1", state: old }
    const gone: any = removeTier(draft().tiers, 1)
    const custom = setTiers(state, { reset: false, tiers: gone.tiers }).state
    for (const snap of [t2, t1]) {
        const back = restore(custom, snap)
        assert.deepEqual(back.tiers, DEFAULT_TIERS)
        assert.deepEqual(back.board.A, [2, 3])
        assert.deepEqual(scores(back), scores(state))
    }
    const kept = snapshot(custom, 3, "custom", false)
    assert.deepEqual(restore(state, kept).board, custom.board)
    assert.deepEqual(summary(kept).tiers.map((t: any) => t.name), ["S", "B", "C", "D"])
})

test("state saved by T2 gets the default tiers", () => {
    const old = base()
    delete old.tiers
    assert.deepEqual(upgrade(old).tiers, DEFAULT_TIERS)
})

// Any use of AniList here is a failure: placing and tier changes never touch it.
function controller() {
    const store: any = {}
    let clock = 1
    const never = () => { throw new Error("AniList was used") }
    const make = () => createController({
        al: { viewerId: never, readEntries: never, writeScores: never, refresh: never },
        load: () => TITLES, now: () => clock++,
        storage: { get: (k: string) => store[k], set: (k: string, v: string) => (store[k] = v) },
    })
    const c = make()
    c.importScores()
    return { c, make, store }
}

test("place puts an unranked title in its spot, says what happened, and can be undone", () => {
    const { c, store } = controller()
    const before = store.state
    const out = c.place(7, "A", 3)
    assert.equal(out.ok, true)
    assert.deepEqual(out.placed, { id: 7, tier: "A", rank: 2, score: 90, above: 2, below: 3, shifted: 2 })
    assert.equal(c.view().unranked.length, 1)
    assert.equal(c.undoPlace().ok, true)
    assert.equal(store.state, before)
    assert.equal(c.undoPlace().ok, false)
})

test("place refuses a ranked title or a spot that is gone; a later drop ends its undo", () => {
    const { c } = controller()
    assert.equal(c.place(1, "A", null).ok, false)
    assert.equal(c.place(7, "A", 5).ok, false)
    assert.equal(c.place(7, "Z", null).ok, false)
    c.place(7, "D", null)
    c.drop(8, "C", null)
    assert.equal(c.undoPlace().ok, false)
})

test("saving tiers keeps a snapshot first; import and restore use the saved tiers", () => {
    const { c, make } = controller()
    const setup = c.setup()
    assert.deepEqual(setup.counts, { S: 1, A: 2, B: 1, C: 1, D: 1 })
    const gone: any = removeTier(setup.tiers, 1)
    const d = { reset: false, tiers: gone.tiers }
    assert.deepEqual(c.previewTiers(d), { error: "", changes: 3 })
    const out = c.saveTiers(d)
    assert.deepEqual([out.saved, out.changes], [true, 3])
    assert.equal(c.history()[0].why, "Before changing tiers")
    assert.equal(c.review().groups[0].tier, "B")
    c.importScores()
    assert.deepEqual(c.view().rows.map((r: any) => r.name), ["S", "B", "C", "D"])
    c.restoreSnapshot(c.history().find((s: any) => s.why === "Before changing tiers").at)
    assert.deepEqual(c.view().rows.map((r: any) => r.name), ["S", "A", "B", "C", "D"])
    // Saving what is already there keeps no snapshot.
    const count = c.history().length
    assert.equal(c.saveTiers({ reset: false, tiers: c.setup().tiers }).message, "Nothing changed.")
    assert.equal(c.history().length, count)
    assert.equal(make().view().lastView, "board")
})

test("the last view is remembered", () => {
    const { c, make } = controller()
    c.setView("list")
    c.setView("nonsense")
    assert.equal(make().view().lastView, "list")
})
