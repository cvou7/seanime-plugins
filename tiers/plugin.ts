/// Tier list plugin source. tools/build.mjs inlines the includes and the page into dist/tier-list.ts.
/// All the rules are in controller.ts; this file only connects them to Seanime.

function init() {
    $ui.register((ctx) => {
        //@include shared/anilist.ts
        //@include tiers/model.ts
        //@include tiers/state.ts
        //@include tiers/controller.ts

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

        const al = createAniList({
            query: (query: string, variables: any) => $anilist.customQuery({ query: query, variables: variables }, $database.anilist.getToken()),
            refresh: () => { $anilist.refreshAnimeCollection() },
        })

        const controller = createController({
            al: al,
            now: () => Date.now(),
            storage: {
                get: (key: string) => $storage.get(key) as any,
                set: (key: string, value: string) => $storage.set(key, value),
            },
            // The raw collection keeps entries hidden from status lists. true = reload it from AniList.
            load: () => {
                let raw: any
                try {
                    raw = $anilist.getRawAnimeCollection(true)
                } catch (e) {
                    raw = $anilist.getRawAnimeCollection(false)
                }
                return rankable(toPlain(raw))
            },
        })

        let openedAt = 0

        function send(warning?: string) {
            webview.channel.send("view", { view: controller.view(), warning: warning || "" })
        }

        // Runs one action, then always answers, so the page never stays "busy".
        function act(action: () => any) {
            let outcome: any
            try {
                outcome = action()
            } catch (err: any) {
                console.error("[tier-list]", String(err))
                outcome = { ok: false, message: "Something went wrong: " + String(err), undo: false }
            }
            try { send() } catch (e) { }
            webview.channel.send("result", outcome)
        }

        webview.channel.on("ready", () => {
            try {
                // The page repeats "ready" while it waits; those repeats must not reload everything.
                if (Date.now() - openedAt < 5000) return send()
                const opened = controller.open()
                openedAt = Date.now()
                send(opened.warning)
            } catch (err: any) {
                console.error("[tier-list]", String(err))
                webview.channel.send("failed", String(err))
            }
        })
        webview.channel.on("import", () => act(() => controller.importScores()))
        webview.channel.on("drop", (p: any) => act(() => controller.drop(p.id, p.tier, p.beforeId, p.shown, () => send())))
        webview.channel.on("undo", () => act(() => controller.undo()))

        webview.setContent(() => "@@PAGE@@")
    })
}
