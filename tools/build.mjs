// Seanime loads one file per plugin and runs the UI callback in its own runtime, so everything a
// plugin uses is inlined inside it. Also writes the manifests into the TEST instance only.
//   node tools/build.mjs            the tier list
//   node tools/build.mjs --probe    plus the live-check helper (--no-probe removes it again)
import { readFileSync, writeFileSync, mkdirSync, existsSync, rmSync } from "node:fs"
import { resolve, dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const read = (p) => readFileSync(join(root, p), "utf8")
const extensions = join(root, ".test-data", "extensions")

// Replacement functions keep "$" in the sources from being read as a pattern.
const inline = (file) => read(file)
    .replace(/^[ \t]*\/\/@include (\S+)$/gm, (_, name) => read(name).replace(/^import .*$/gm, "").replace(/^export /gm, ""))

function build(id, code, manifest) {
    mkdirSync(join(root, "dist"), { recursive: true })
    const payload = join(root, "dist", id + ".ts")
    writeFileSync(payload, code)
    if (existsSync(extensions)) {
        writeFileSync(join(extensions, id + ".json"), manifest.replace("@@PAYLOAD@@", payload.replace(/\\/g, "/")))
    }
    console.log("built", payload)
}

const manifest = read("tiers/tier-list.json")
build("tier-list", inline("tiers/plugin.ts").replace('"@@PAGE@@"', () => JSON.stringify(read("tiers/page.html"))), manifest)

if (process.argv.includes("--probe")) {
    const probe = { ...JSON.parse(manifest), id: "tier-probe", name: "Probe (test only)", description: "Live checks." }
    build("tier-probe", inline("tools/probe/probe.ts"), JSON.stringify(probe, null, 4))
}
if (process.argv.includes("--no-probe")) rmSync(join(extensions, "tier-probe.json"), { force: true })
