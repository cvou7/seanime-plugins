/// Live-check helper for the TEST instance only (never ships). Does what someone editing AniList
/// elsewhere would do, and reads entries back fresh. Every change is limited to the throwaway account.

function init() {
    $ui.register((ctx) => {
        //@include shared/anilist.ts

        const webview = ctx.newWebview({ slot: "screen", fullWidth: true, autoHeight: true, sidebar: { label: "Probe", icon: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24"></svg>' } })
        const query = (q: string, v: any) => toPlain($anilist.customQuery({ query: q, variables: v || {} }, $database.anilist.getToken()))
        const al = createAniList({ query: query, refresh: () => { $anilist.refreshAnimeCollection() } })
        const FULL = "id mediaId status score(format: POINT_100) progress repeat private notes priority hiddenFromStatusLists " +
            "customLists advancedScores startedAt { year month day } completedAt { year month day } updatedAt"
        const never = () => [900000000 + Math.floor(Math.random() * 90000000)]

        function guard() {
            if (al.viewerId() !== ALLOWED_VIEWER_ID) throw new Error("not the throwaway account")
        }

        const actions: any = {
            // Every anime entry on the list with all its fields, keyed by media id.
            all: () => {
                const out: any = {}
                for (let page = 1; page <= 20; page++) {
                    const r = query("query ($u: Int, $p: Int, $x: [Int]) { Page(page: $p, perPage: 50) { pageInfo { hasNextPage } mediaList(userId: $u, type: ANIME, mediaId_not_in: $x, sort: MEDIA_ID) { " + FULL + " } } }",
                        { u: ALLOWED_VIEWER_ID, p: page, x: never() }).Page
                    r.mediaList.forEach((e: any) => (out[e.mediaId] = e))
                    if (!r.pageInfo.hasNextPage) break
                }
                return out
            },
            // A score change made without the tier list knowing, as on the AniList website.
            setScore: (p: any) => {
                guard()
                return query("mutation ($m: Int, $s: Int) { SaveMediaListEntry(mediaId: $m, scoreRaw: $s) { id score(format: POINT_100) } }", { m: p.mediaId, s: p.score }).SaveMediaListEntry
            },
            remove: (p: any) => {
                guard()
                return query("mutation ($id: Int) { DeleteMediaListEntry(id: $id) { deleted } }", { id: p.entryId })
            },
            // Put a removed title back with the fields it had.
            restore: (p: any) => {
                guard()
                const e = p.entry
                return query("mutation ($m: Int, $s: Int, $st: MediaListStatus, $pr: Int, $a: FuzzyDateInput, $b: FuzzyDateInput) { SaveMediaListEntry(mediaId: $m, scoreRaw: $s, status: $st, progress: $pr, startedAt: $a, completedAt: $b) { id score(format: POINT_100) status } }",
                    { m: e.mediaId, s: e.score, st: e.status, pr: e.progress, a: e.startedAt, b: e.completedAt }).SaveMediaListEntry
            },
            // The write itself, straight at an entry id, with no fresh read first.
            rawWrite: (p: any) => al.writeScore(p.entryId, p.score),
            read: (p: any) => al.readEntry(p.entryId),
            // Timing for bulk apply: one request per title, or all titles aliased into one request.
            bulk: (p: any) => {
                guard()
                const t0 = Date.now()
                if (p.aliased) {
                    query("mutation { " + p.list.map((x: any, i: number) => "a" + i + ": SaveMediaListEntry(id: " + (x.id | 0) + ", scoreRaw: " + (x.score | 0) + ") { id }").join(" ") + " }", {})
                    return { totalMs: Date.now() - t0 }
                }
                const each: number[] = []
                p.list.forEach((x: any) => {
                    const t = Date.now()
                    query("mutation ($id: Int, $s: Int) { SaveMediaListEntry(id: $id, scoreRaw: $s) { id } }", { id: x.id, s: x.score })
                    each.push(Date.now() - t)
                })
                return { totalMs: Date.now() - t0, each: each }
            },
            refresh: () => { al.refresh(); return true },
        }

        webview.channel.on("run", (p: any) => {
            try {
                webview.channel.send("done", { n: p.n, ok: true, value: actions[p.name](p) })
            } catch (err: any) {
                webview.channel.send("done", { n: p.n, ok: false, error: String(err) })
            }
        })
        webview.setContent(() => `<!DOCTYPE html><html><body style="color:#ccc">Test probe
<script>
var waiting = {}, n = 0;
window.webview.on("done", function (m) { if (waiting[m.n]) { waiting[m.n](m); delete waiting[m.n]; } });
window.run = function (cmd) { return new Promise(function (res) { cmd.n = ++n; waiting[cmd.n] = res; window.webview.send("run", cmd); }); };
</script></body></html>`)
    })
}
