import { test } from "node:test"
import assert from "node:assert/strict"
import { createAniList, ALLOWED_VIEWER_ID, confirmedAccounts } from "../../shared/anilist.ts"
import { createController, PER_MINUTE } from "../controller.ts"
import { spread } from "../state.ts"

// A fake AniList behind the real shared helpers: it answers the GraphQL they send.
function world(scores: Record<number, number>) {
    const entries: any = {}
    Object.keys(scores).map(Number).forEach((id) => (entries[id] = { id: id * 10, mediaId: id, status: "COMPLETED", score: scores[id] }))
    const w: any = {
        entries, viewer: ALLOWED_VIEWER_ID, name: "dronebat", down: false, failWrite: false, partial: 0, writes: [] as any[],
        requests: [] as any[], collection: null, store: {} as any, clock: 1000, onWrite: null,
    }
    const find = (id: number): any => Object.values(w.entries).find((x: any) => x.id === id)
    const al = createAniList({
        refresh: () => { },
        query: (query: string, v: any) => {
            if (w.down) throw new Error("dial tcp: connection refused")
            if (query.includes("Viewer")) { w.requests.push({ at: w.clock, cost: 1 }); return { Viewer: { id: w.viewer, name: w.name } } }
            if (query.startsWith("mutation")) {
                if (w.failWrite) throw new Error("500")
                const parts = [...query.matchAll(/(a\d+): SaveMediaListEntry\(id: (\d+), scoreRaw: (\d+)\)/g)]
                w.requests.push({ at: w.clock, cost: parts.length })
                const out: any = {}
                for (let i = 0; i < parts.length; i++) {
                    const [, name, id, score] = parts[i]
                    // partial: the request dies after this many scores have already been saved.
                    if (w.partial && i === w.partial) { w.partial = 0; throw new Error("validation") }
                    const e = find(+id)
                    if (!e) throw new Error("validation")
                    e.score = +score
                    w.writes.push({ id: +id, s: +score })
                    out[name] = { id: e.id, score: e.score }
                }
                if (w.onWrite) w.onWrite()
                return out
            }
            w.requests.push({ at: w.clock, cost: 1 })
            return { Page: { mediaList: v.m.filter((m: number) => w.entries[m]).map((m: number) => ({ ...w.entries[m] })) } }
        },
    }, () => confirmedAccounts(w.store.accounts))
    const load = () => Object.values(w.collection || w.entries).map((e: any) => ({
        id: e.mediaId, entryId: e.id, title: "T" + e.mediaId, cover: "", status: e.status, score: e.score, finished: 0,
    }))
    w.make = () => createController({ al, load, now: () => w.clock++, storage: { get: (k: string) => w.store[k], set: (k: string, v: string) => (w.store[k] = v) } })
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
const snapshots = (w: any) => JSON.parse(w.store.snapshots || "[]")

// Calls step() until the push ends, letting waits pass.
function finish(w: any, c: any, first?: any): any {
    let p = first || c.step()
    for (let i = 0; p.running && i < 2000; i++) {
        w.clock += p.wait
        p = c.step()
    }
    return p
}
function push(w: any, c: any): any {
    c.review()
    const started = c.confirm()
    return started.running ? finish(w, c) : started
}

// A tier A full of one score, so one drop leaves many changes waiting.
function crowded(count: number) {
    const scores: any = {}
    for (let i = 1; i <= count; i++) scores[i] = 90
    scores[999] = 72
    const x = imported(scores)
    x.c.drop(999, "A", null)
    return x
}

test("spread spaces a tier evenly, best first; one title sits mid-range", () => {
    assert.deepEqual(spread({ min: 95, max: 100 }, 1), [98])
    assert.deepEqual(spread({ min: 85, max: 94 }, 3), [93, 90, 87])
    assert.deepEqual(spread({ min: 70, max: 84 }, 2), [81, 74])
    assert.equal(Math.min(...spread({ min: 0, max: 49 }, 200)), 1)
})

test("import keeps every score and writes nothing", () => {
    const { w, c } = imported({ 1: 100, 2: 90, 3: 0 })
    assert.equal(c.view().pending, 0)
    assert.equal(c.view().unranked[0].id, 3)
    assert.equal(snapshots(w).length, 0)
    c.importScores()
    assert.equal(snapshots(w).length, 1)
    assert.equal(w.writes.length, 0)
})

test("drops write nothing, work offline, and pending is what differs", () => {
    const { w, c } = imported({ 1: 92, 2: 90, 3: 72 })
    w.down = true
    const before = w.requests.length
    c.drop(3, "A", 2)
    assert.equal(w.requests.length, before)
    assert.equal(w.writes.length, 0)
    assert.deepEqual(row(c.view(), "A"), [1, 3, 2])
    assert.equal(c.view().pending, 3)
    // Alone in A, mid-range is 9.0: title 2 matches AniList again once it is the only one.
    c.drop(1, null, null)
    c.drop(3, "B", null)
    assert.equal(card(c.view(), 2).next, null)
    assert.equal(card(c.view(), 1).next, null)
})

test("review lists every change by tier, and one confirm writes exactly those", () => {
    const { w, c } = imported({ 1: 92, 2: 90, 3: 72 })
    c.drop(3, "A", 2)
    const r = c.review()
    assert.equal(r.total, 3)
    assert.deepEqual(r.groups[0].changes[1], { title: "T3", from: 72, to: 90 })
    const done = push(w, c)
    assert.equal(done.message, "3 of 3 scores saved.")
    assert.deepEqual(w.writes, [{ id: 10, s: 93 }, { id: 30, s: 90 }, { id: 20, s: 87 }])
    assert.equal(c.view().pending, 0)
    assert.equal(c.view().canUndo, 3)
})

test("a failed read before the push writes nothing", () => {
    const { w, c } = imported({ 1: 92, 3: 72 })
    c.drop(3, "A", null)
    c.review()
    w.down = true
    assert.equal(c.confirm().message, "AniList didn't answer. Nothing was written.")
    assert.equal(w.writes.length, 0)
    assert.equal(snapshots(w).length, 0)
    assert.equal(c.view().pending, 1)
})

test("changed and removed titles are skipped; the rest are written", () => {
    const { w, c } = imported({ 1: 92, 2: 90, 3: 72 })
    c.drop(3, "A", 2)
    c.review()
    w.entries[1].score = 55
    delete w.entries[2]
    const done = finish(w, c, c.confirm())
    assert.deepEqual(w.writes, [{ id: 30, s: 90 }])
    assert.equal(done.skipped.length, 2)
    assert.equal(w.entries[2], undefined)
    assert.equal(card(c.view(), 1).flagged, true)
    assert.equal(card(c.view(), 1).next, null)
    assert.equal(card(c.view(), 2), undefined)
    // A flagged title stays out of the next push until it is moved.
    assert.equal(c.review().total, 0)
})

test("a title changed during the push is left alone", () => {
    const { w, c } = crowded(40)
    c.review()
    let p = c.confirm()
    w.onWrite = () => { w.entries[40].score = 11; w.onWrite = null }
    p = finish(w, c)
    assert.equal(w.entries[40].score, 11)
    assert.deepEqual(p.skipped, [{ title: "T40", why: "changed on AniList" }])
    assert.equal(card(c.view(), 40).flagged, true)
})

test("the push stays within the limit a minute", () => {
    const { w, c } = crowded(100)
    w.requests.length = 0
    w.clock += 100000
    const done = push(w, c)
    assert.equal(done.ok, true)
    assert.equal(done.waiting, 0)
    for (const r of w.requests) {
        const inMinute = w.requests.filter((x: any) => x.at >= r.at && x.at < r.at + 64000).reduce((n: number, x: any) => n + x.cost, 0)
        // The account check before each batch is counted once per batch.
        assert.ok(inMinute <= PER_MINUTE + 2, "used " + inMinute)
    }
})

test("stop ends after the batch in progress, and the next sync carries on", () => {
    const { w, c } = crowded(60)
    c.review()
    c.confirm()
    c.step()
    const written = w.writes.length
    assert.ok(written > 0 && written <= 10)
    c.stop()
    const p = c.step()
    assert.equal(p.running, false)
    assert.match(p.message, /^Stopped\./)
    assert.equal(w.writes.length, written)
    const left = c.view().pending
    assert.equal(left, p.waiting)
    w.clock += 100000
    assert.equal(push(w, c).saved, left)
    assert.equal(c.view().pending, 0)
})

test("nothing else changes the board while a push runs", () => {
    const { c } = crowded(30)
    c.review()
    c.confirm()
    assert.equal(c.drop(1, "B", null).ok, false)
    assert.equal(c.importScores().ok, false)
    assert.equal(c.confirm().ok, false)
})

test("a failed batch stops the push and reads back what was saved", () => {
    const { w, c } = crowded(30)
    c.review()
    c.confirm()
    w.partial = 3
    const p = c.step()
    assert.equal(p.running, false)
    assert.equal(p.saved, 3)
    assert.match(p.message, /A write to AniList failed/)
    assert.equal(p.saved + p.waiting, p.total)
    assert.equal(c.view().pending, p.waiting)
})

test("unreachable during the push stops cleanly", () => {
    const { w, c } = crowded(30)
    c.review()
    c.confirm()
    c.step()
    const saved = w.writes.length
    w.down = true
    const p = finish(w, c)
    assert.match(p.message, /AniList didn't answer, so the sync stopped/)
    assert.equal(w.writes.length, saved)
    w.down = false
    w.clock += 100000
    assert.equal(push(w, c).waiting, 0)
})

test("a restart mid-push loses nothing, even if the last save was missed", () => {
    const { w, c } = crowded(30)
    const total = c.review().total
    c.confirm()
    const stored = w.store.state
    c.step()
    w.store.state = stored // as if Seanime stopped after AniList accepted the batch
    const again = w.make()
    again.open()
    const pending = again.view().pending
    assert.equal(pending, total - w.writes.length)
    assert.equal(again.view().rows.flatMap((r: any) => r.cards).filter((x: any) => x.flagged).length, 0)
})

test("undo of a push restores the previous scores and keeps the arrangement", () => {
    const { w, c } = imported({ 1: 92, 2: 90, 3: 0 })
    c.drop(3, "A", 2)
    push(w, c)
    const done = finish(w, c, c.undoPush())
    assert.equal(done.message, "3 of 3 scores restored.")
    assert.deepEqual([w.entries[1].score, w.entries[2].score, w.entries[3].score], [92, 90, 0])
    assert.deepEqual(row(c.view(), "A"), [1, 3, 2])
    assert.equal(c.view().pending, 3)
    assert.equal(c.view().canUndo, 0)
})

test("undo is offered until the board next changes, and survives a restart", () => {
    const { w, c } = imported({ 1: 92, 3: 72 })
    c.drop(3, "A", null)
    push(w, c)
    const again = w.make()
    again.open()
    assert.equal(again.view().canUndo, 1)
    again.drop(3, "B", null)
    assert.equal(again.view().canUndo, 0)
})

test("restore changes the board only; the difference syncs through the same push", () => {
    const { w, c } = imported({ 1: 92, 2: 90, 3: 72 })
    c.drop(3, "A", 2)
    push(w, c)
    const before = c.history()[0]
    assert.equal(before.why, "Before syncing 3 changes")
    assert.deepEqual([before.ranked, before.unranked], [3, 0])
    const writes = w.writes.length
    assert.match(c.restoreSnapshot(before.at).message, /3 changes are waiting/)
    assert.equal(w.writes.length, writes)
    assert.equal(c.history()[0].why, "Before restore")
    push(w, c)
    assert.deepEqual([w.entries[1].score, w.entries[2].score, w.entries[3].score], [92, 90, 72])
})

test("restoring an import snapshot brings back the arrangement and its pending scores", () => {
    const { c } = imported({ 1: 92, 2: 90, 3: 72 })
    c.drop(3, "A", 2)
    c.importScores()
    assert.deepEqual(row(c.view(), "B"), [3])
    c.restoreSnapshot(c.history()[0].at)
    assert.deepEqual(row(c.view(), "A"), [1, 3, 2])
    assert.equal(c.view().pending, 3)
})

test("History keeps 30 snapshots and reads the ones T1 saved", () => {
    const { w, c } = imported({ 1: 92 })
    const old = { at: 5, why: "Before import", state: JSON.parse(w.store.state) }
    w.store.snapshots = JSON.stringify([old])
    assert.equal(c.history()[0].ranked, 1)
    assert.equal(c.restoreSnapshot(5).ok, true)
    for (let i = 0; i < 40; i++) c.importScores()
    assert.equal(c.history().length, 30)
})

test("another account is never written to", () => {
    const { w, c } = imported({ 1: 92, 3: 72 })
    c.drop(3, "A", null)
    c.review()
    w.viewer = 1
    assert.match(c.confirm().message, /not the one this page was opened for/)
    assert.equal(w.writes.length, 0)
})

// ---- T4: a real account
function realAccount() {
    const w = world({ 1: 92, 3: 72 })
    w.viewer = 555
    w.name = "sorrowedwillow"
    const c = w.make()
    c.open()
    c.importScores()
    c.drop(3, "A", null)
    return { w, c }
}

test("an account that is not confirmed is never written to, by the controller or the helper", () => {
    const { w, c } = realAccount()
    c.review()
    assert.match(c.confirm("sorrowedwillow").message, /Writes are off for sorrowedwillow/)
    assert.equal(w.writes.length, 0)
})

test("confirming needs the exact account name", () => {
    const { w, c } = realAccount()
    assert.equal(c.confirmAccount("dronebat").ok, false)
    assert.equal(c.confirmAccount("").ok, false)
    assert.equal(w.store.accounts, undefined)
    assert.equal(c.confirmAccount(" SorrowedWillow ").ok, true)
    assert.equal(c.view().account.confirmed, true)
    assert.equal(w.writes.length, 0)
})

test("first push on a new account asks for the name, keeps a backup, then needs no name", () => {
    const { w, c } = realAccount()
    c.confirmAccount("sorrowedwillow")
    c.review()
    assert.equal(c.view().account.firstPush, true)
    assert.match(c.confirm().message, /Type the account name/)
    assert.match(c.confirm("someone").message, /Type the account name/)
    assert.equal(w.writes.length, 0)
    c.confirm("sorrowedwillow")
    while (!c.step().none && c.running()) { }
    assert.ok(w.writes.length > 0)
    const snaps = JSON.parse(w.store["a555:snapshots"])
    assert.equal(snaps.filter((s: any) => s.pinned).length, 1)
    assert.match(snaps.find((s: any) => s.pinned).why, /Before first sync/)
    assert.equal(c.view().account.firstPush, false)
})

test("each account keeps its own data", () => {
    const { w, c } = realAccount()
    assert.ok(w.store["a555:state"])
    assert.equal(w.store.state, undefined)
    w.viewer = ALLOWED_VIEWER_ID
    w.name = "dronebat"
    const d = w.make()
    d.open()
    assert.equal(d.view().needsImport, true)
    d.importScores()
    assert.ok(w.store.state)
    w.viewer = 555
    w.name = "sorrowedwillow"
    const again = w.make()
    again.open()
    assert.equal(again.view().needsImport, undefined)
})

test("a pinned backup stays however many snapshots follow", () => {
    const { w, c } = realAccount()
    c.confirmAccount("sorrowedwillow")
    c.review()
    c.confirm("sorrowedwillow")
    while (c.running()) c.step()
    for (let i = 0; i < 35; i++) c.restoreSnapshot(JSON.parse(w.store["a555:snapshots"])[0].at)
    const snaps = JSON.parse(w.store["a555:snapshots"])
    assert.equal(snaps.filter((s: any) => s.pinned).length, 1)
    assert.equal(snaps.length, 31)
})

test("a Tier Setup draft survives a reload and is dropped when saved", () => {
    const { c, w } = realAccount()
    const draft = { reset: false, tiers: c.setup().tiers.map((t: any, i: number) => (i === 0 ? { ...t, name: "Top" } : t)) }
    c.saveDraft(draft)
    const reopened = w.make()
    reopened.open()
    assert.equal(reopened.view().setupDraft.tiers[0].name, "Top")
    assert.equal(reopened.saveTiers(draft).ok, true)
    assert.equal(reopened.view().setupDraft, null)
})

test("opening picks up new, removed, returning and outside-changed titles", () => {
    const { w } = imported({ 1: 92, 2: 90, 3: 72 })
    const gone = w.entries[2]
    delete w.entries[2]
    w.entries[4] = { id: 40, mediaId: 4, status: "COMPLETED", score: 80 }
    w.entries[3].score = 60
    let c = w.make()
    c.open()
    assert.deepEqual(row(c.view(), "A"), [1])
    assert.equal(c.view().unranked[0].id, 4)
    assert.equal(card(c.view(), 3).flagged, true)
    assert.equal(c.view().pending, 0)
    w.entries[2] = gone
    c = w.make()
    c.open()
    assert.deepEqual(row(c.view(), "A"), [1, 2])
})

test("opening while AniList is unreachable keeps the stored board and says so", () => {
    const { w } = imported({ 1: 92, 3: 72 })
    w.collection = [w.entries[1]] // a stale saved copy
    w.down = true
    const c = w.make()
    assert.match(c.open().warning, /AniList didn't answer/)
    assert.deepEqual(row(c.view(), "B"), [3])
})

test("placing and tier changes are refused while a push runs", () => {
    const { c } = crowded(30)
    const tiers = c.setup().tiers
    c.review()
    c.confirm()
    assert.equal(c.place(1, "B", null).ok, false)
    assert.equal(c.undoPlace().ok, false)
    assert.equal(c.saveTiers({ reset: false, tiers }).ok, false)
})

test("a push after a tier change writes only those scores", () => {
    const { w, c } = imported({ 1: 92, 2: 77, 3: 60 })
    const tiers = c.setup().tiers
    tiers[2].min = 75
    c.saveTiers({ reset: false, tiers })
    assert.equal(w.writes.length, 0)
    push(w, c)
    assert.deepEqual(w.writes, [{ id: 20, s: 80 }, { id: 30, s: 62 }])
})

test("the helper itself refuses an unconfirmed account", () => {
    const al = createAniList({ refresh: () => { }, query: () => ({ Viewer: { id: 555, name: "x" } }) }, () => confirmedAccounts(null))
    assert.throws(() => al.writeScores([{ id: 1, score: 50 }]), /not been confirmed/)
})
