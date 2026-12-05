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

// Inter travels inside the page (no CDN at runtime). Files and licence: tiers/fonts/.
const face = (file, range) => '@font-face { font-family: "Tier Inter"; font-weight: 100 900; font-display: swap; ' +
    'src: url(data:font/woff2;base64,' + readFileSync(join(root, "tiers/fonts", file)).toString("base64") + ') format("woff2"); ' +
    "unicode-range: " + range + "; }"
const fonts = [
    face("inter-latin-wght-normal.woff2", "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD"),
    face("inter-latin-ext-wght-normal.woff2", "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF"),
].join(" ")
const page = read("tiers/page.html").replace("/*@@FONTS@@*/", () => fonts)
    .replace("/*@@LOGIC@@*/", () => read("tiers/logic.mjs").replace(/^export /gm, ""))

const manifest = read("tiers/tier-list.json")
build("tier-list", inline("tiers/plugin.ts").replace('"@@PAGE@@"', () => JSON.stringify(page)), manifest)

// node tools/build.mjs --release: writes release/tier-list.ts and release/tier-list.json, the files Seanime
// installs from GitHub (Extensions > Add extension > the manifest URL below). Committed, unlike dist/.
// isDevelopment is left out; the account guard itself is in the code.
if (process.argv.includes("--release")) {
    const base = "https://raw.githubusercontent.com/cvou7/seanime-plugins/main/release/"
    const code = readFileSync(join(root, "dist", "tier-list.ts"), "utf8")
    const rel = JSON.parse(manifest)
    delete rel.isDevelopment
    rel.manifestURI = base + "tier-list.json"
    rel.payloadURI = base + "tier-list.ts"
    rel.description = "Your anime tier list: arrange titles into tiers, scores follow. Writes only after you confirm the account."
    rel.version = process.env.TIER_VERSION || "0.4.1"
    mkdirSync(join(root, "release"), { recursive: true })
    writeFileSync(join(root, "release", "tier-list.ts"), code)
    writeFileSync(join(root, "release", "tier-list.json"), JSON.stringify(rel, null, 4) + "\n")
    console.log("release files in", join(root, "release"))
}

if (process.argv.includes("--probe")) {
    const probe = { ...JSON.parse(manifest), id: "tier-probe", name: "Probe (test only)", description: "Live checks." }
    build("tier-probe", inline("tools/probe/probe.ts"), JSON.stringify(probe, null, 4))
}
if (process.argv.includes("--no-probe")) rmSync(join(extensions, "tier-probe.json"), { force: true })
