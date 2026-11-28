/// Tier list plugin source. tools/build.mjs inlines the includes and the page into dist/tier-list.ts.
/// All the rules are in controller.ts; this file only connects them to Seanime.

function init() {
    $ui.register((ctx) => {
        //@include shared/anilist.ts
        //@include tiers/logic.mjs
        //@include tiers/model.ts
        //@include tiers/state.ts
        //@include tiers/history.ts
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
        }, () => confirmedAccounts($storage.get("accounts") as any))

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

        function failure(err: any) {
            console.error("[tier-list]", String(err))
            return { ok: false, message: "Something went wrong: " + String(err) }
        }

        // Runs one action, then always answers, so the page never stays "busy".
        function act(action: () => any) {
            let outcome: any
            try {
                outcome = action()
            } catch (err: any) {
                outcome = failure(err)
            }
            try { send() } catch (e) { }
            webview.channel.send("result", outcome)
        }

        // A push is worked one batch at a time, with a timer in between, so that Stop and the
        // page are heard while it runs. It carries on if the page is closed.
        function report(progress: any) {
            webview.channel.send("progress", progress)
            if (progress.running) {
                ctx.setTimeout(() => {
                    let next: any
                    try {
                        next = controller.step()
                    } catch (err: any) {
                        next = failure(err)
                        next.running = false
                    }
                    if (!next.none) report(next)
                }, progress.wait || 200)
            } else {
                try { send() } catch (e) { }
            }
        }

        function push(begin: () => any) {
            try {
                const started = begin()
                // Refused before anything began: say why.
                if (started.running === undefined) {
                    send()
                    return webview.channel.send("result", started)
                }
                send()
                report(started)
            } catch (err: any) {
                act(() => failure(err))
            }
        }

        webview.channel.on("ready", () => {
            try {
                // The page repeats "ready" while it waits; those repeats must not reload everything.
                const running = controller.running()
                if (running) {
                    send()
                    return webview.channel.send("progress", running)
                }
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
        // Marked so the page can count the answers to drops it is still waiting for.
        webview.channel.on("drop", (p: any) => act(() => {
            let outcome: any
            try {
                outcome = controller.drop(p.id, p.tier, p.beforeId)
            } catch (err: any) {
                outcome = failure(err)
            }
            outcome.drop = true
            return outcome
        }))
        // kind tells the page which of its screens the answer belongs to.
        function answer(kind: string, action: () => any) {
            act(() => {
                let outcome: any
                try {
                    outcome = action()
                } catch (err: any) {
                    outcome = failure(err)
                }
                outcome.kind = kind
                return outcome
            })
        }
        webview.channel.on("place", (p: any) => answer("place", () => controller.place(toPlain(p.id), toPlain(p.tier), toPlain(p.beforeId))))
        webview.channel.on("undoPlace", () => answer("undoPlace", () => controller.undoPlace()))
        webview.channel.on("saveTiers", (p: any) => answer("tiers", () => controller.saveTiers(toPlain(p))))
        webview.channel.on("setView", (p: any) => controller.setView(toPlain(p).name))
        webview.channel.on("setup", () => webview.channel.send("setup", controller.setup()))
        webview.channel.on("preview", (p: any) => {
            const asked = toPlain(p)
            const out = controller.previewTiers(asked.draft)
            out.seq = asked.seq
            webview.channel.send("preview", out)
        })
        webview.channel.on("review", () => webview.channel.send("review", controller.review()))
        webview.channel.on("confirm", (p: any) => push(() => controller.confirm(toPlain(p).typed)))
        webview.channel.on("confirmAccount", (p: any) => answer("account", () => controller.confirmAccount(toPlain(p).typed)))
        webview.channel.on("draft", (p: any) => { try { controller.saveDraft(toPlain(p).draft) } catch (e) { } })
        webview.channel.on("undoPush", () => push(() => controller.undoPush()))
        webview.channel.on("stop", () => controller.stop())
        webview.channel.on("history", () => webview.channel.send("history", controller.history()))
        webview.channel.on("restore", (p: any) => act(() => controller.restoreSnapshot(p.at)))

        webview.setContent(() => "@@PAGE@@")
    })
}
