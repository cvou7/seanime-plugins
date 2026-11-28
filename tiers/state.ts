// Stored tier-list state and the rules that change it. Pure; inlined after model.ts.
// State: tiers [{id, name, min}] top first, board {tier id: [mediaId]} (anything not on it is Unranked),
// items {mediaId: {e: list entry id, t: the plugin's score, s: AniList score as last seen,
// f: 1 when AniList was changed outside the plugin}}, away {mediaId: {tier, index, item}}.
import { move, importBoard, tierForScore, byFinish } from "./model.ts"
import { DEFAULT_TIERS, ranged, checkTiers } from "./logic.mjs"

export function clone(value: any): any {
    return JSON.parse(JSON.stringify(value))
}

// State saved before T3 has no tiers: it used the default ones.
export function upgrade(state: any): any {
    if (state && !state.tiers) state.tiers = clone(DEFAULT_TIERS)
    return state
}

// Spread: titles are spaced evenly across the tier's range, best first. One sits mid-range.
export function spread(tier: { min: number, max: number }, count: number): number[] {
    const out: number[] = []
    for (let i = 0; i < count; i++) {
        // Never 0: on AniList that means "no score".
        out.push(Math.max(1, Math.round(tier.max - (tier.max - tier.min) * (i + 0.5) / count)))
    }
    return out
}

export function tierOf(board: any, id: number): string | null {
    return Object.keys(board).filter((t) => board[t].indexOf(id) >= 0)[0] || null
}

// Re-spreads one tier's scores. range comes from ranged().
function respread(state: any, range: any): void {
    const ids = state.board[range.id]
    const scores = spread(range, ids.length)
    ids.forEach((x: number, i: number) => (state.items[x].t = scores[i]))
}

export function importState(titles: any[], tiers: any[] = DEFAULT_TIERS): any {
    const items: any = {}
    titles.forEach((t) => (items[t.id] = { e: t.entryId, t: t.score, s: t.score, f: 0 }))
    return { v: 1, tiers: clone(tiers), board: importBoard(titles, tiers), items: items, away: {} }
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
            // Its tier may have been removed since; then it waits in Unranked.
            if (back.tier && state.board[back.tier]) state.board[back.tier].splice(back.index, 0, t.id)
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
    ranged(state.tiers).forEach((range: any) => {
        if (touched.indexOf(range.id) >= 0) respread(state, range)
    })
    return state
}

// What the Place view shows once a title has a spot. old = the state before placing it.
export function placedInfo(old: any, next: any, id: number): any {
    const tierId = tierOf(next.board, id) as string
    const order: number[] = []
    next.tiers.forEach((t: any) => next.board[t.id].forEach((x: number) => order.push(x)))
    const at = order.indexOf(id)
    return {
        id: id,
        tier: next.tiers.filter((t: any) => t.id === tierId)[0].name,
        rank: next.board[tierId].indexOf(id) + 1,
        score: next.items[id].t,
        above: at > 0 ? order[at - 1] : null,
        below: at < order.length - 1 ? order[at + 1] : null,
        shifted: next.board[tierId].filter((x: number) => x !== id && next.items[x].t !== old.items[x].t).length,
    }
}

// The default tiers again, keeping the order: each title goes where its current score belongs.
export function resetTiers(old: any): any {
    const state = clone(old)
    state.tiers = clone(DEFAULT_TIERS)
    state.board = {}
    state.tiers.forEach((t: any) => (state.board[t.id] = []))
    old.tiers.forEach((t: any) => old.board[t.id].forEach((id: number) => {
        const item = old.items[id]
        state.board[tierForScore(item.f ? item.s : item.t, state.tiers)].push(id)
    }))
    // Titles that left the list keep their tier only if it is still there.
    Object.keys(state.away).forEach((id) => {
        if (!state.board[state.away[id].tier]) state.away[id].tier = null
    })
    return state
}

// Saves a Tier Setup draft {reset, tiers: [{id, name, min, holds}]}. Only tiers whose range or
// titles changed are re-spread. Returns {error} or {error: "", state, changes: titles whose planned
// score differs from before, same: nothing at all changed}.
export function setTiers(old: any, draft: any): any {
    const error = checkTiers(draft.tiers)
    if (error) return { error: error }
    const base = draft.reset ? resetTiers(old) : old
    const held: string[] = []
    draft.tiers.forEach((t: any) => t.holds.forEach((h: string) => held.push(h)))
    if (JSON.stringify(held.sort()) !== JSON.stringify(base.tiers.map((t: any) => t.id).sort())) {
        return { error: "The tiers changed meanwhile. Open Tier Setup again." }
    }
    const state = clone(base)
    state.tiers = draft.tiers.map((t: any) => ({ id: t.id, name: t.name.trim(), min: t.min }))
    state.board = {}
    draft.tiers.forEach((t: any) => {
        state.board[t.id] = t.holds.reduce((ids: number[], h: string) => ids.concat(base.board[h]), [])
    })
    const before: any = {}
    ranged(old.tiers).forEach((t: any) => (before[t.id] = t))
    ranged(state.tiers).forEach((t: any) => {
        const was = before[t.id]
        const same = was && was.min === t.min && was.max === t.max &&
            JSON.stringify(old.board[t.id]) === JSON.stringify(state.board[t.id])
        if (!same) respread(state, t)
    })
    // Titles that left the list keep a place in whichever tier took over theirs.
    Object.keys(state.away).forEach((id) => {
        const back = state.away[id]
        if (!back.tier) return
        const now = draft.tiers.filter((t: any) => t.holds.indexOf(back.tier) >= 0)[0]
        back.tier = now ? now.id : null
    })
    let changes = 0
    state.tiers.forEach((t: any) => state.board[t.id].forEach((id: number) => {
        if (state.items[id].t !== old.items[id].t) changes++
    }))
    const shape = (s: any) => JSON.stringify(s.tiers.map((t: any) => [t.id, t.name, t.min, s.board[t.id]]))
    return { error: "", state: state, changes: changes, same: shape(state) === shape(old) }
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
    const rows = ranged(state.tiers).map((tier: any) => ({
        id: tier.id, name: tier.name, min: tier.min, max: tier.max,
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
