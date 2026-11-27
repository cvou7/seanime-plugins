// Stored tier-list state and the rules that change it. Pure; inlined after model.ts.
// State: board {tier: [mediaId]} (anything not on it is Unranked),
// items {mediaId: {e: list entry id, t: the plugin's score, s: AniList score as last seen,
// f: 1 when AniList was changed outside the plugin}}, away {mediaId: {tier, index, item}}.
import { TIERS, move, importBoard, byFinish } from "./model.ts"

export function clone(value: any): any {
    return JSON.parse(JSON.stringify(value))
}

// Spread: titles are spaced evenly across the tier's range, best first. One sits mid-range.
export function spread(tierId: string, count: number): number[] {
    const tier = TIERS.filter((t) => t.id === tierId)[0]
    const out: number[] = []
    for (let i = 0; i < count; i++) {
        // Never 0: on AniList that means "no score".
        out.push(Math.max(1, Math.round(tier.max - (tier.max - tier.min) * (i + 0.5) / count)))
    }
    return out
}

export function tierOf(board: any, id: number): string | null {
    const hit = TIERS.filter((t) => board[t.id].indexOf(id) >= 0)[0]
    return hit ? hit.id : null
}

export function importState(titles: any[]): any {
    const items: any = {}
    titles.forEach((t) => (items[t.id] = { e: t.entryId, t: t.score, s: t.score, f: 0 }))
    return { v: 1, board: importBoard(titles), items: items, away: {} }
}

// Titles whose score in the collection is not the one last seen. The caller confirms these with a
// fresh read before anything is flagged, because the collection can be a stale saved copy.
export function changedIds(state: any, titles: any[]): number[] {
    return titles.filter((t) => {
        const item = state.items[t.id] || (state.away[t.id] && state.away[t.id].item)
        return item && item.s !== t.score
    }).map((t) => t.id)
}

// A title leaves the board; its place is kept in case it comes back.
export function putAway(state: any, id: number): void {
    const tier = tierOf(state.board, id)
    state.away[id] = { tier: tier, index: tier ? state.board[tier].indexOf(id) : 0, item: state.items[id] }
    if (tier) state.board[tier] = state.board[tier].filter((x: number) => x !== id)
    delete state.items[id]
}

// Records a score confirmed on AniList. One that differs from the last seen came from outside.
export function noteOutside(item: any, score: number): void {
    if (item.s === score) return
    item.s = score
    item.f = score === item.t ? 0 : 1
}

// Brings stored state up to date with the collection. confirmed = {mediaId: fresh AniList score}.
export function reconcile(old: any, titles: any[], confirmed: any): any {
    const state = clone(old)
    const present: any = {}
    titles.forEach((t) => (present[t.id] = true))
    Object.keys(state.items).map(Number).forEach((id) => {
        if (!present[id]) putAway(state, id)
    })
    titles.forEach((t) => {
        let item = state.items[t.id]
        const back = state.away[t.id]
        if (!item && back) {
            item = state.items[t.id] = back.item
            if (back.tier) state.board[back.tier].splice(back.index, 0, t.id)
            delete state.away[t.id]
        }
        // New titles land in Unranked.
        if (!item) item = state.items[t.id] = { e: t.entryId, t: 0, s: t.score, f: 0 }
        item.e = t.entryId
        if (confirmed[t.id] !== undefined) noteOutside(item, confirmed[t.id])
    })
    return state
}

// Rearranges and re-spreads the tiers the drop touched. Returns null when nothing moved.
export function drop(old: any, id: number, tier: string | null, beforeId: number | null): any {
    const from = tierOf(old.board, id)
    const board = move(old.board, id, tier, beforeId)
    if (JSON.stringify(board) === JSON.stringify(old.board)) return null
    const state = clone(old)
    state.board = board
    const item = state.items[id]
    item.f = 0
    if (!tier) item.t = 0
    const touched = from === tier ? [tier] : [from, tier]
    touched.forEach((tierId) => {
        if (!tierId) return
        const scores = spread(tierId, board[tierId].length)
        board[tierId].forEach((x: number, i: number) => (state.items[x].t = scores[i]))
    })
    return state
}

// Pending = ranked, not flagged, and the plugin's score differs from AniList's.
export function view(state: any, titles: any[]): any {
    const byId: any = {}
    titles.forEach((t) => (byId[t.id] = t))
    let rank = 0
    let pending = 0
    const placed: any = {}
    function card(id: number, ranked: boolean): any {
        const t = byId[id] || { title: String(id), cover: "", status: "", finished: 0 }
        const item = state.items[id]
        const next = ranked && !item.f && item.t !== item.s ? item.t : null
        if (next !== null) pending++
        return {
            id: id, title: t.title, cover: t.cover, dropped: t.status === "DROPPED", finished: t.finished,
            rank: ranked ? ++rank : 0, score: item.s, next: next, flagged: !!item.f,
        }
    }
    const rows = TIERS.map((tier) => ({
        id: tier.id, min: tier.min, max: tier.max,
        cards: state.board[tier.id].map((id: number) => {
            placed[id] = true
            return card(id, true)
        }),
    }))
    const unranked = Object.keys(state.items).map(Number).filter((id) => !placed[id])
        .map((id) => card(id, false))
        .sort(byFinish)
    return { rows: rows, unranked: unranked, ranked: rank, pending: pending }
}
