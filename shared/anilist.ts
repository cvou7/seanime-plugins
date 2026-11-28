// AniList helpers both plugins use (docs/brief.md, the S1 rules). No imports: tools/build.mjs inlines
// this file into each plugin, and Node tests load it with a fake query function.
// Scores are raw 0-100.

// The account guard: nothing is written unless the signed-in account is one the owner has confirmed.
// dronebat (the throwaway test account) is always confirmed; any other account is confirmed by the owner
// in the page, by typing its name (tiers/controller.ts, confirmAccount). The check in writeScores stays.
export const ALLOWED_VIEWER_ID = 8407567
export const TEST_ACCOUNT = { id: ALLOWED_VIEWER_ID, name: "dronebat" }

// accounts: the stored text {"<id>": "<name>"} of confirmed accounts. The test account is always in it.
export function confirmedAccounts(text: string | null | undefined): any {
    let out: any = {}
    try { out = text ? JSON.parse(text) : {} } catch (e) { out = {} }
    out[String(TEST_ACCOUNT.id)] = TEST_ACCOUNT.name
    return out
}

// Seanime hands out wrapped Go values that print right but compare wrong.
export function toPlain(value: any): any {
    return value === undefined || value === null ? value : JSON.parse(JSON.stringify(value))
}

// query(body, variables) runs one GraphQL request and throws if it fails.
// refresh() makes Seanime reload its own anime collection.
// allowed(): the confirmed accounts, {"<id>": "<name>"}. Asked at every write, so a confirmation counts at once.
export function createAniList(api: { query: (query: string, variables: any) => any, refresh: () => void },
    allowed?: () => any) {
    // AniList and Seanime both answer a repeated identical request from a cache. A never-used
    // value forces a real read, and means there is no saved copy to fall back to when offline.
    let counter = 0
    function never(): number {
        counter++
        return 900000000 + Math.floor(Math.random() * 90000000) + counter
    }
    function run(query: string, variables: any): any {
        return toPlain(api.query(query, variables))
    }

    function viewer(): any {
        return run("query { Viewer { id name } } # " + Date.now() + "-" + never(), {}).Viewer
    }
    function viewerId(): number {
        return viewer().id
    }

    function guard(): void {
        const id = viewerId()
        const ok = allowed ? allowed() : confirmedAccounts(null)
        if (!ok[String(id)]) {
            throw new Error("Writes are blocked: the signed-in account (" + id + ") has not been confirmed for writing.")
        }
    }

    const FIELDS = "id mediaId userId status score(format: POINT_100)"

    function writeScores(changes: any[]): any {
        guard()
        const body = changes.map((c, i) => "a" + i + ": SaveMediaListEntry(id: " + Math.floor(c.id) + ", scoreRaw: " +
            Math.floor(c.score) + ") { id score(format: POINT_100) }").join(" ")
        const data = run("mutation { " + body + " }", {})
        const out: any = {}
        changes.forEach((c, i) => { if (data["a" + i]) out[data["a" + i].id] = data["a" + i].score })
        return out
    }

    return {
        viewerId: viewerId,
        viewer: viewer,

        // One entry by list entry id, straight from AniList. null = it is no longer on the list.
        // Throws when AniList can't be reached, so "gone" and "unknown" never look the same.
        // Asked through Page because a missing entry is then an empty list: asked for directly it
        // is a "404 Not Found" error, which Seanime retries for most of a minute.
        readEntry(entryId: number): any {
            const data = run("query ($id: Int, $x: [Int]) { Page(page: 1, perPage: 1) { mediaList(id: $id, mediaId_not_in: $x) { " + FIELDS + " } } }",
                { id: entryId, x: [never()] })
            return data.Page.mediaList[0] || null
        },

        // Many entries by media id. Returns {mediaId: entry}; titles not on the list are absent.
        readEntries(userId: number, mediaIds: number[]): any {
            const out: any = {}
            for (let i = 0; i < mediaIds.length; i += 50) {
                const data = run("query ($u: Int, $m: [Int], $x: [Int]) { Page(page: 1, perPage: 50) { " +
                    "mediaList(userId: $u, type: ANIME, mediaId_in: $m, mediaId_not_in: $x) { " + FIELDS + " } } }",
                    { u: userId, m: mediaIds.slice(i, i + 50), x: [never()] })
                data.Page.mediaList.forEach((e: any) => (out[e.mediaId] = e))
            }
            return out
        },

        // Writes scores and nothing else, by list entry id: with mediaId, AniList would create a new
        // entry for a title removed since it was read. Many go in one request. changes: [{id, score}].
        // Returns {entryId: score AniList now holds}.
        writeScores: writeScores,

        writeScore(entryId: number, scoreRaw: number): number {
            return writeScores([{ id: entryId, score: scoreRaw }])[entryId]
        },

        refresh(): void {
            api.refresh()
        },
    }
}
