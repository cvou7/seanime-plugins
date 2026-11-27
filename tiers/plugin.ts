/// Tier list plugin source. tools/build.mjs inlines the includes and the page into dist/tier-list.ts.
/// Denshi-check stage: reads the collection and rearranges in memory. It writes nothing, anywhere.

function init() {
    $ui.register((ctx) => {
        //@include tiers/model.ts

        const webview = ctx.newWebview({
            slot: "screen",
            fullWidth: true,
            autoHeight: false,
            height: "calc(100vh - 100px)",
            sidebar: {
                label: "Tier list",
                icon: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 12h11M4 18h6"/></svg>',
            },
        })

        let titles: any[] = []
        let board: any = null

        function send() {
            webview.channel.send("view", { tiers: TIERS, board: board, titles: titles })
        }

        webview.channel.on("ready", () => {
            try {
                if (!board) {
                    // Collection values arrive as wrapped Go values; plain JSON makes them comparable.
                    titles = rankable(JSON.parse(JSON.stringify($anilist.getRawAnimeCollection(false))))
                    board = importBoard(titles)
                }
                send()
            } catch (err: any) {
                webview.channel.send("failed", String(err))
            }
        })

        webview.channel.on("drop", (p: any) => {
            board = move(board, p.id, p.tier, p.beforeId)
            send()
        })

        webview.setContent(() => "@@PAGE@@")
    })
}
