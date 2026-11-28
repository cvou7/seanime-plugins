// Pure logic used by both the plugin and the page (tools/build.mjs inlines it into each, and Node
// tests import it). Plain JavaScript, because the page does not strip types.
// A tier is {id, name, min}, listed top first; each runs up to just below the one above it.
// Scores are raw 0-100.

export const DEFAULT_TIERS = [
    { id: "S", name: "S", min: 95 },
    { id: "A", name: "A", min: 85 },
    { id: "B", name: "B", min: 70 },
    { id: "C", name: "C", min: 50 },
    { id: "D", name: "D", min: 0 },
]

export function ranged(tiers) {
    return tiers.map(function (t, i) {
        return { id: t.id, name: t.name, min: t.min, max: i ? tiers[i - 1].min - 1 : 100 }
    })
}

// ---- Tier Setup. A draft tier also has holds: the ids of the saved tiers whose titles it takes.

// Empty when the tiers can be saved.
export function checkTiers(tiers) {
    if (tiers.length < 2) return "At least two tiers are needed."
    var seen = {}
    for (var i = 0; i < tiers.length; i++) {
        var name = String(tiers[i].name || "").trim()
        var min = tiers[i].min
        if (!name) return "Every tier needs a name."
        if (seen["=" + name.toLowerCase()]) return "Two tiers are named " + name + "."
        seen["=" + name.toLowerCase()] = true
        if (typeof min !== "number" || min % 1 !== 0 || min < 0 || min > 100) return name + ": \"Starts at\" must be 0 to 10, in steps of 0.1."
        if (i && min >= tiers[i - 1].min) return name + " must start below " + String(tiers[i - 1].name).trim() + "."
    }
    if (tiers[tiers.length - 1].min !== 0) return "The bottom tier starts at 0."
    // A score of 0 means "no score" on AniList, so the bottom tier needs room above it.
    if (tiers[tiers.length - 2].min < 2) return String(tiers[tiers.length - 2].name).trim() + " must start at 0.2 or higher."
    return ""
}

// index 0 = above the top tier; otherwise between tiers[index - 1] and tiers[index].
export function addTier(tiers, index, id) {
    var below = tiers[index]
    var above = index ? tiers[index - 1].min : 100
    var name = below.name + "+"
    while (tiers.some(function (t) { return t.name === name })) name += "+"
    var next = tiers.slice()
    next.splice(index, 0, { id: id, name: name, min: Math.round((above + below.min) / 2), holds: [] })
    return next
}

// The titles join the tier below, or the tier above when removing the bottom one, keeping their
// order. Returns {tiers, into: where they went}, or null when only two tiers are left.
export function removeTier(tiers, index) {
    if (tiers.length <= 2) return null
    var next = tiers.map(function (t) { return { id: t.id, name: t.name, min: t.min, holds: t.holds.slice() } })
    var gone = next.splice(index, 1)[0]
    var into = Math.min(index, next.length - 1)
    if (index === next.length) {
        next[into].holds = next[into].holds.concat(gone.holds)
        next[into].min = 0
    } else {
        next[into].holds = gone.holds.concat(next[into].holds)
    }
    return { tiers: next, into: into }
}

// ---- Place: halve the range each question. others = the tier's titles, best first.
// at = the position found (0 = top), or null while there are questions left.

function search(others, lo, hi, asked) {
    return { others: others, lo: lo, hi: hi, asked: asked, mid: Math.floor((lo + hi) / 2), at: lo === hi ? lo : null }
}
export function placeStart(others) {
    return search(others, 0, others.length, 0)
}
// answer: "this" (the title being placed is better), "other", or "close".
export function placeAnswer(s, answer) {
    if (answer === "close") return search(s.others, s.mid + 1, s.mid + 1, s.asked + 1)
    if (answer === "this") return search(s.others, s.lo, s.mid, s.asked + 1)
    return search(s.others, s.mid + 1, s.hi, s.asked + 1)
}
// How many questions there will be, about.
export function placeQuestions(s) {
    return s.asked + Math.ceil(Math.log(s.hi - s.lo + 1) / Math.LN2)
}
// Unranked ids in their usual order, with the skipped ones moved to the end.
export function placeQueue(ids, skipped) {
    return ids.filter(function (id) { return skipped.indexOf(id) < 0 })
        .concat(skipped.filter(function (id) { return ids.indexOf(id) >= 0 }))
}
