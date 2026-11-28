// History snapshots: pure. Inlined after state.ts.
// Snapshot: {at, why, tiers, board, scores {mediaId: score to restore}}. Before T3 there were no
// tiers in it; T1 saved {at, why, state} instead.
import { DEFAULT_TIERS } from "./logic.mjs"
import { clone, tierOf } from "./state.ts"

export const KEEP = 30

// asOnAniList: a snapshot taken before a push records what AniList held, so restoring it brings
// those scores back. Other snapshots record the plugin's own scores, pending ones included.
// pinned: never pushed out of the list by newer ones (the backup before a first sync).
export function snapshot(state: any, at: number, why: string, asOnAniList: boolean, pinned?: boolean): any {
    const scores: any = {}
    Object.keys(state.items).forEach((id) => {
        const item = state.items[id]
        scores[id] = asOnAniList || item.f ? item.s : item.t
    })
    const snap: any = { at: at, why: why, tiers: clone(state.tiers || DEFAULT_TIERS), board: clone(state.board), scores: scores }
    if (pinned) snap.pinned = true
    return snap
}

export function readSnapshot(snap: any): any {
    if (snap.state) return snapshot(snap.state, snap.at, snap.why, false)
    if (snap.tiers) return snap
    return { at: snap.at, why: snap.why, tiers: clone(DEFAULT_TIERS), board: snap.board, scores: snap.scores }
}

export function addSnapshot(list: any[], snap: any): any[] {
    const all = [snap].concat(list)
    const pinned = all.filter((s) => s.pinned)
    return all.filter((s) => s.pinned || all.filter((x) => !x.pinned).indexOf(s) < KEEP).slice(0, KEEP + pinned.length)
}

export function summary(snap: any): any {
    const s = readSnapshot(snap)
    const tiers = s.tiers.map((t: any) => ({ name: t.name, count: s.board[t.id].length }))
    const ranked = tiers.reduce((n: number, t: any) => n + t.count, 0)
    return { at: s.at, why: s.why, pinned: !!s.pinned, ranked: ranked, unranked: Object.keys(s.scores).length - ranked, tiers: tiers }
}

// Puts the tiers and board back as the snapshot had them. Only those change: AniList scores (s) stay, so
// differences become pending. Titles that arrived since go to Unranked; titles gone since stay gone.
export function restore(old: any, snap: any): any {
    const s = readSnapshot(snap)
    const state = clone(old)
    state.tiers = clone(s.tiers)
    state.board = {}
    s.tiers.forEach((t: any) => (state.board[t.id] = s.board[t.id].filter((id: number) => !!state.items[id])))
    Object.keys(state.items).forEach((key) => {
        const id = Number(key)
        const item = state.items[key]
        const tier = tierOf(state.board, id)
        const score = tier ? s.scores[key] : 0
        const same = tier === tierOf(old.board, id) && score === item.t
        item.t = score
        if (!same) item.f = 0
    })
    return state
}
