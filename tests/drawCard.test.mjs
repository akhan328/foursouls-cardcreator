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
  const texts = []
  const record = (name) => (...args) => calls.push([name, ...args])
  return {
    calls,
    texts,
    font: "",
    clearRect: record("clearRect"), drawImage: record("drawImage"),
    // Close to the real body font: each letter is about 0.45 of the font size.
    measureText(text) {
      return { width: text.length * parseFloat(this.font) * 0.45 }
    },
    fillText(text, x, y, maxWidth) {
      calls.push(["fillText", text, x, y, maxWidth])
      const { width } = this.measureText(text)
      texts.push({ text, y, size: parseFloat(this.font), left: x - width / 2, right: x + width / 2 })
    },
    beginPath() {}, moveTo() {}, lineTo() {}, stroke() {},
  }
}

// Every line of rules text drawn for a card, without the title, stats and reward.
async function bodyLines(body, type = "item-active") {
  const ctx = fakeCtx()
  await drawCard(ctx, { ...blank, type, body }, null)
  const lines = ctx.texts.filter((t) => t.text !== "" && t.text !== "+")
  return { ctx, lines }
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

const SENTENCE = "Each time a player rolls a 6, they may loot 1 and then gain 3[c]."

test("big text wraps before it leaves the text box", async () => {
  const { lines } = await bodyLines("f50" + SENTENCE)
  for (const l of lines) assert.ok(l.left >= 80 && l.right <= 800, `"${l.text}" spans ${l.left} to ${l.right}`)
})

test("small text uses the full width instead of wrapping early", async () => {
  const { lines } = await bodyLines("f15" + SENTENCE)
  assert.equal(lines.length, 2)
})

test("text beside an icon does not run into it", async () => {
  const { lines } = await bodyLines("[tap] " + SENTENCE)
  for (const l of lines) assert.ok(l.left >= 160, `"${l.text}" starts at ${l.left}`)
})

test("long text shrinks to stay inside the text box", async () => {
  for (const [type, bottom] of [["item-active", 1160], ["character", 1160], ["monster", 1068]]) {
    const { lines } = await bodyLines(Array(5).fill(SENTENCE).join("\n"), type)
    const last = lines.at(-1)
    assert.ok(last.y <= bottom, `${type} text ends at ${last.y}`)
    assert.ok(last.size >= 20, `${type} text shrank to ${last.size}`)
  }
})

test("icons stay inside the text box on a crowded card", async () => {
  const { ctx } = await bodyLines("[tap] Loot 1.\n[paid] Loot 1.\n[lvl] Loot 1.\n[tap] Loot 1.", "monster")
  const icons = ctx.calls.filter((c) => c[0] === "drawImage" && c[1].path.includes("/tag-"))
  assert.equal(icons.length, 4)
  for (const [, , , y, , h] of icons) assert.ok(y + h <= 1080, `icon ends at ${y + h}`)
})

test("text that already fits keeps its normal size and position", async () => {
  const { lines } = await bodyLines("Loot 1.\nGain 3[c].")
  assert.deepEqual(lines.map((l) => [l.text, l.y, l.size]), [["Loot 1.", 832, 60], ["Gain 3¢.", 882, 60]])
})

test("big first lines grow down into the box, not up over the picture", async () => {
  const { lines } = await bodyLines("f60Loot 1.")
  assert.ok(lines[0].y > 832, `first line sits at ${lines[0].y}`)
})

test("the title and reward are limited to the width of their banners", async () => {
  const ctx = fakeCtx()
  await drawCard(ctx, { ...blank, type: "monster", title: "WWWWWWWWWWWWWWWWWW", reward: "[s2]WWWWWWWWWWWWWW" }, null)
  const maxWidth = (letters) => ctx.calls.find((c) => c[0] === "fillText" && c[1].length === letters)[4]
  assert.ok(maxWidth(18) <= 740, "title")
  assert.ok(maxWidth(14) <= 460, "reward beside a soul")
})

test("wrapping never drops or repeats letters", async () => {
  const { wrapText } = await vite.ssrLoadModule("/src/wrapText.ts")
  const fits = (line) => line.length <= 10
  assert.deepEqual(wrapText("hi there abcdefghijklmnop end", fits), ["hi there", "abcdefghij", "klmnop end"])
  assert.deepEqual(wrapText("", fits), [""])
})
