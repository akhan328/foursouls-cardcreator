import assert from "node:assert/strict"
import { after, test } from "node:test"
import { createServer } from "vite"

// The browser's Image, reduced to "loads after a tick, or fails if told to".
const failing = new Set()
const slow = new Map()
globalThis.Image = class {
  set src(src) {
    this.path = src
    const done = () => (failing.has(src) ? this.onerror() : this.onload())
    if (slow.has(src)) slow.get(src).then(done)
    else setTimeout(done, 0)
  }
}

const vite = await createServer({
  server: { middlewareMode: true, hmr: false, ws: false },
  optimizeDeps: { noDiscovery: true },
  appType: "custom",
  logLevel: "error",
})
after(() => vite.close())
const { drawCard } = await vite.ssrLoadModule("/src/drawCard.ts")
const { loadImage } = await vite.ssrLoadModule("/src/cardAssets.ts")

const blank = {
  type: "item-active", title: "", scaled: true, requiem: false, floor: "blank",
  health: "", damage: "", mHealth: "", mDice: "", mDamage: "", reward: "", body: "", credits: false,
}

function fakeCtx() {
  const calls = []
  const record = (name) => (...args) => calls.push([name, ...args])
  return {
    calls,
    clearRect: record("clearRect"), drawImage: record("drawImage"), fillText: record("fillText"),
    beginPath() {}, moveTo() {}, lineTo() {}, stroke() {},
  }
}

async function iconAndTextTops(body, type = "item-active") {
  const ctx = fakeCtx()
  await drawCard(ctx, { ...blank, type, body }, null)
  const icon = (name) => ctx.calls.find((c) => c[0] === "drawImage" && c[1].path?.includes(name))[3]
  const text = (start) => ctx.calls.find((c) => c[0] === "fillText" && c[1].trim().startsWith(start))[3]
  return { icon, text }
}

test("an icon stays level with its own text after a wrapped line", async () => {
  const { icon, text } = await iconAndTextTops(
    "[tap] Each time a player rolls a 6, they may loot 1 then gain 3[c].\n[paid] Pay 5[c]: loot 1.",
  )
  assert.equal(icon("tag-paid") - text("Pay"), icon("tag-tap") - text("Each"))
})

test("icons on back-to-back short lines do not overlap and stay level with their text", async () => {
  const { icon, text } = await iconAndTextTops("[tap] Loot 1.\n[paid] Gain 3[c].")
  assert.ok(icon("tag-paid") - icon("tag-tap") >= 114, `only ${icon("tag-paid") - icon("tag-tap")}px apart`)
  assert.equal(icon("tag-paid") - text("Gain"), icon("tag-tap") - text("Loot"))
})

test("an icon sits beside its text at the same level on every card type", async () => {
  const gap = async (type) => {
    const { icon, text } = await iconAndTextTops("[tap] Loot 1.", type)
    return icon("tag-tap") - text("Loot")
  }
  assert.equal(await gap("item-active"), await gap("monster"))
})

test("a slow older drawing does not paint over a newer one", async () => {
  let finishSlowLoad
  slow.set("/cards/monster/floors/hell.png", new Promise((resolve) => (finishSlowLoad = resolve)))
  const ctx = fakeCtx()
  const older = new AbortController()
  const olderDraw = drawCard(ctx, { ...blank, type: "monster", floor: "hell" }, null, older.signal)
  older.abort()
  await drawCard(ctx, { ...blank, type: "monster" }, null, new AbortController().signal)
  const finished = ctx.calls.length
  finishSlowLoad()
  await olderDraw.catch(() => {})
  assert.equal(ctx.calls.length, finished)
})

test("an image that failed to load is requested again next time", async () => {
  failing.add("/flaky.png")
  await assert.rejects(loadImage("/flaky.png"))
  failing.delete("/flaky.png")
  assert.equal((await loadImage("/flaky.png")).path, "/flaky.png")
})

const photoCall = async (state) => {
  const ctx = fakeCtx()
  const photo = { naturalWidth: 800, naturalHeight: 600 }
  await drawCard(ctx, { ...blank, ...state }, photo)
  return ctx.calls.find((c) => c[0] === "drawImage" && c[1] === photo).slice(2)
}

test("a scaled picture fills its box, centered, without stretching", async () => {
  for (const [type, box] of [["item-active", [70, 130, 740, 650]], ["character", [0, 0, 878, 1228]]]) {
    const [sx, sy, sw, sh, ...dest] = await photoCall({ type })
    assert.deepEqual(dest, box)
    assert.ok(Math.abs(sw / sh - box[2] / box[3]) < 1e-9, `${type} is stretched`)
    assert.ok(sx >= 0 && sy >= 0 && sx + sw <= 800 + 1e-9 && sy + sh <= 600 + 1e-9, `${type} reads outside the picture`)
    assert.ok(Math.abs(sx * 2 + sw - 800) < 1e-9 && Math.abs(sy * 2 + sh - 600) < 1e-9, `${type} is off-center`)
  }
})

test("an unscaled picture is drawn at the original site's size", async () => {
  assert.deepEqual(await photoCall({ scaled: false }), [70, 130, 1600, 1200])
})
