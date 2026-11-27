import { test } from "node:test"
import assert from "node:assert/strict"
import { importBoard, move, rankable } from "../model.ts"

const t = (id: number, score: number, finished = 0) => ({ id, score, finished, title: "t" + id })

test("import orders by score, then most recent finish; unscored stay out", () => {
    const board = importBoard([t(1, 90, 20240101), t(2, 90, 20250101), t(3, 94), t(4, 0), t(5, 100), t(6, 49), t(7, 50)])
    assert.deepEqual(board, { S: [5], A: [3, 2, 1], B: [], C: [7], D: [6] })
})

test("move goes before a poster, to a tier's end, or out to Unranked", () => {
    const board = { S: [1], A: [2, 3], B: [], C: [], D: [] }
    assert.deepEqual(move(board, 1, "A", 3).A, [2, 1, 3])
    assert.deepEqual(move(board, 1, "A", null).A, [2, 3, 1])
    assert.deepEqual(move(board, 3, "A", 2).A, [3, 2])
    assert.deepEqual(move(board, 2, null, null).A, [3])
    assert.equal(move(board, 2, "A", 2), board)
})

test("rankable keeps Completed and Dropped once each", () => {
    const entry = (id: number, status: string) => ({ id: id * 10, status, score: 80, media: { id, title: { userPreferred: "x" } } })
    const col = { MediaListCollection: { lists: [{ entries: [entry(1, "COMPLETED"), entry(2, "CURRENT")] }, { entries: [entry(1, "COMPLETED"), entry(3, "DROPPED")] }] } }
    assert.deepEqual(rankable(col).map((x) => x.id), [1, 3])
})
