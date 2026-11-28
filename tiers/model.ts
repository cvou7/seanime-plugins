// Pure tier-list logic: no Seanime APIs here, so Node can test it. tools/build.mjs inlines it.
// Scores are raw 0-100 everywhere (9.7 is 97).
import { DEFAULT_TIERS } from "./logic.mjs"

export function tierForScore(score: number, tiers: any[] = DEFAULT_TIERS): string {
    return tiers.filter((t) => score >= t.min)[0].id
}

// Newest finish first; titles without a finish date go last.
export function byFinish(a: any, b: any): number {
    return (b.finished - a.finished) || a.title.localeCompare(b.title)
}

// Turns Seanime's collection (already plain JSON) into one flat list of rankable titles.
export function rankable(collection: any): any[] {
    const lists = (collection && collection.MediaListCollection && collection.MediaListCollection.lists) || []
    const seen: any = {}
    const out: any[] = []
    lists.forEach((list: any) => {
        (list.entries || []).forEach((e: any) => {
            if (e.status !== "COMPLETED" && e.status !== "DROPPED") return
            const m = e.media
            if (seen[m.id]) return
            seen[m.id] = true
            const d = e.completedAt || {}
            out.push({
                id: m.id,
                entryId: e.id,
                title: (m.title && (m.title.userPreferred || m.title.romaji)) || String(m.id),
                cover: (m.coverImage && (m.coverImage.large || m.coverImage.medium)) || "",
                status: e.status,
                score: e.score || 0,
                finished: (d.year || 0) * 10000 + (d.month || 0) * 100 + (d.day || 0),
            })
        })
    })
    return out
}

// Scored titles into tiers, best first (equal scores: most recent finish first).
export function importBoard(titles: any[], tiers: any[] = DEFAULT_TIERS): any {
    const board: any = {}
    tiers.forEach((t) => (board[t.id] = []))
    titles.filter((t) => t.score > 0)
        .sort((a, b) => (b.score - a.score) || byFinish(a, b))
        .forEach((t) => board[tierForScore(t.score, tiers)].push(t.id))
    return board
}

// tier null = Unranked. beforeId null = end of the tier. Returns a new board.
export function move(board: any, id: number, tier: string | null, beforeId: number | null): any {
    if (beforeId === id) return board
    const next: any = {}
    Object.keys(board).forEach((t) => (next[t] = board[t].filter((x: number) => x !== id)))
    if (tier) {
        const at = beforeId === null ? -1 : next[tier].indexOf(beforeId)
        if (at < 0) next[tier].push(id)
        else next[tier].splice(at, 0, id)
    }
    return next
}
