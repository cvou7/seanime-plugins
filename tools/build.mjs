// Seanime loads one file per plugin and runs the UI callback in its own runtime, so everything the
// plugin uses is inlined inside it. Also writes the manifest into the TEST instance only.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs"
import { resolve, dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const read = (p) => readFileSync(join(root, p), "utf8")

const page = read("tiers/page.html")
// Replacement functions keep "$" in the sources from being read as a pattern.
const code = read("tiers/plugin.ts")
    .replace(/^[ \t]*\/\/@include (\S+)$/gm, (_, file) => read(file).replace(/^import .*$/gm, "").replace(/^export /gm, ""))
    .replace('"@@PAGE@@"', () => JSON.stringify(page))

mkdirSync(join(root, "dist"), { recursive: true })
const payload = join(root, "dist", "tier-list.ts")
writeFileSync(payload, code)

const extensions = join(root, ".test-data", "extensions")
if (existsSync(extensions)) {
    const manifest = read("tiers/tier-list.json").replace("@@PAYLOAD@@", payload.replace(/\\/g, "/"))
    writeFileSync(join(extensions, "tier-list.json"), manifest)
}
console.log("built", payload)
