// History snapshots: pure. Inlined after state.ts.
// Snapshot: {at, why, board, scores {mediaId: score to restore}}. T1 saved {at, why, state} instead.
import { TIERS } from "./model.ts"
import { clone, tierOf } from "./state.ts"

export const KEEP = 30

// asOnAniList: a snapshot taken before a push records what AniList held, so restoring it brings
// those scores back. Other snapshots record the plugin's own scores, pending ones included.
export function snapshot(state: any, at: number, why: string, asOnAniList: boolean): any {
    const scores: any = {}
    Object.keys(state.items).forEach((id) => {
        const item = state.items[id]
        scores[id] = asOnAniList || item.f ? item.s : item.t
    })
    return { at: at, why: why, board: clone(state.board), scores: scores }
}

export function readSnapshot(snap: any): any {
    if (!snap.state) return snap
    return snapshot(snap.state, snap.at, snap.why, false)
}

export function addSnapshot(list: any[], snap: any): any[] {
    return [snap].concat(list).slice(0, KEEP)
}

export function summary(snap: any): any {
    const s = readSnapshot(snap)
    const tiers = TIERS.map((t) => ({ id: t.id, count: s.board[t.id].length }))
    const ranked = tiers.reduce((n, t) => n + t.count, 0)
    return { at: s.at, why: s.why, ranked: ranked, unranked: Object.keys(s.scores).length - ranked, tiers: tiers }
}

// Puts the board back as the snapshot had it. Only the board changes: AniList scores (s) stay, so
// differences become pending. Titles that arrived since go to Unranked; titles gone since stay gone.
export function restore(old: any, snap: any): any {
    const s = readSnapshot(snap)
    const state = clone(old)
    TIERS.forEach((t) => (state.board[t.id] = s.board[t.id].filter((id: number) => !!state.items[id])))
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
