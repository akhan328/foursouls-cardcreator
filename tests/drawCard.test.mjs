import assert from "node:assert/strict"
import { existsSync } from "node:fs"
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
const { cardLayout, drawCard } = await vite.ssrLoadModule("/src/drawCard.ts")
const assets = await vite.ssrLoadModule("/src/cardAssets.ts")
const { loadImage } = assets

const blank = {
  type: "item-active", title: "", scaled: true, requiem: false, floor: "blank", event: "blank", room: "blank",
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
    strokeText(text) {
      calls.push(["strokeText", text, this.strokeStyle])
    },
    moveTo(_x, y) {
      calls.push(["rule", y])
    },
    beginPath() {}, lineTo() {}, stroke() {},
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

const FULL_STATS = { health: "2", damage: "1", mHealth: "3", mDice: "4", mDamage: "5", reward: "[s]6[c]" }

test("a card only shows the stats its own type uses", async () => {
  const shown = async (type) => {
    const ctx = fakeCtx()
    await drawCard(ctx, { ...blank, ...FULL_STATS, type }, null)
    assert.equal(ctx.calls.some((c) => c[1]?.path?.includes("soul-")), type === "monster", `${type} soul`)
    return ctx.texts.map((t) => t.text).filter(Boolean)
  }
  assert.deepEqual(await shown("character"), ["2", "1"])
  assert.deepEqual(await shown("monster"), ["3", "4", "5", "6¢", "+"])
  for (const type of ["item-active", "eternal-passive", "loot", "loot-trinket", "event", "curse", "room"]) assert.deepEqual(await shown(type), [])
})

test("two-digit health and damage are limited to their slots", async () => {
  const limits = async (type) => {
    const ctx = fakeCtx()
    await drawCard(ctx, { ...blank, type, health: "10", damage: "10", mHealth: "10", mDamage: "10" }, null)
    return ctx.calls.filter((c) => c[0] === "fillText" && c[1] === "10").map((c) => c[4])
  }
  for (const type of ["character", "monster"]) {
    const found = await limits(type)
    assert.equal(found.length, 2)
    for (const limit of found) assert.ok(limit <= 76, `${type} limit is ${limit}`)
  }
})

test("a line code on the first line draws a line above the text", async () => {
  for (const code of ["[line]", "[bline]"]) {
    const { ctx, lines } = await bodyLines(`${code}\nLoot 1.`)
    assert.deepEqual(lines.map((l) => l.text), ["Loot 1."])
    const [, ruleY] = ctx.calls.find((c) => c[0] === "rule")
    assert.ok(ruleY >= 780, `line sits above the box at ${ruleY}`)
    assert.ok(ruleY < lines[0].y - lines[0].size * 0.7, `line at ${ruleY} crosses text at ${lines[0].y}`)
  }
})

test("the credit has a light outline so it shows on dark art", async () => {
  const ctx = fakeCtx()
  await drawCard(ctx, { ...blank, credits: true }, null)
  const outline = ctx.calls.findIndex((c) => c[0] === "strokeText" && c[1].startsWith("Made with") && c[2] === "white")
  const fill = ctx.calls.findIndex((c) => c[0] === "fillText" && c[1].startsWith("Made with"))
  assert.ok(outline >= 0 && outline < fill)
})

const artFor = async (state) => {
  const ctx = fakeCtx()
  await drawCard(ctx, { ...blank, ...state }, null)
  return { ctx, art: ctx.calls.filter((c) => c[0] === "drawImage").map((c) => c[1].path) }
}

test("every card type and backdrop only uses art that exists", async () => {
  const options = [
    ...assets.CARD_TYPES.flatMap((type) => [{ type }, { type, requiem: true }]),
    ...["monster", "boss", "mega-boss"].flatMap((type) => assets.FLOOR_KEYS.map((floor) => ({ type, floor }))),
    ...Object.keys(assets.EVENT_LABELS).map((event) => ({ type: "event", event })),
    ...Object.keys(assets.ROOM_LABELS).map((room) => ({ type: "room", room })),
  ]
  assert.equal(assets.CARD_TYPES.length, 17)
  for (const state of options) {
    const { art } = await artFor(state)
    assert.ok(art.length >= 1, `${state.type} draws nothing`)
    for (const path of art) assert.ok(existsSync(`public${path}`), `${JSON.stringify(state)} needs ${path}`)
  }
})

test("choosing a backdrop puts it behind the card's frame", async () => {
  for (const [state, backdrop] of [
    [{ type: "boss", floor: "caves" }, "floors/caves"],
    [{ type: "mega-boss", floor: "womb" }, "floors/womb"],
    [{ type: "event", event: "blue" }, "event/blue"],
    [{ type: "room", room: "angel" }, "room/angel"],
    [{ type: "curse", requiem: true }, "curse-requiem"],
    [{ type: "bonus-soul", requiem: true }, "bonus-soul-requiem"],
    [{ type: "trinket-active", requiem: true }, "trinket-active-requiem"],
  ]) {
    const { art } = await artFor(state)
    assert.equal(art.length, 2, `${state.type} drew ${art}`)
    assert.ok(art[0].includes(backdrop), `${state.type} drew ${art[0]} first`)
  }
})

test("rooms are sideways and every other card is upright", () => {
  for (const type of assets.CARD_TYPES) {
    const { width, height } = cardLayout(type)
    assert.deepEqual([width, height], type === "room" ? [614, 439] : [439, 614], type)
  }
})

test("a room's title and text stay inside its own boxes", async () => {
  const { lines } = await bodyLines("[tap] " + Array(4).fill(SENTENCE).join("\n"), "room")
  for (const l of lines) {
    assert.ok(l.left >= 252 && l.right <= 1070, `"${l.text}" spans ${l.left} to ${l.right}`)
    assert.ok(l.y > 580 && l.y <= 826, `"${l.text}" sits at ${l.y}`)
  }
  const { ctx } = await artFor({ type: "room", title: "WWWWWWWWWWWWWWWWWW" })
  const [, , x, y, maxWidth] = ctx.calls.find((c) => c[0] === "fillText" && c[1].startsWith("WWW"))
  assert.ok(x - maxWidth / 2 >= 230 && x + maxWidth / 2 <= 990 && y > 60 && y < 120)
})

test("long text stops above the souls printed on a card", async () => {
  for (const type of ["boss", "mega-boss", "bonus-soul", "trinket-soul"]) {
    const { lines } = await bodyLines(Array(4).fill(SENTENCE).join("\n"), type)
    assert.ok(lines.at(-1).y <= 1030, `${type} text ends at ${lines.at(-1).y}`)
  }
})

test("bosses show monster stats and never stack a second soul", async () => {
  for (const type of ["boss", "mega-boss"]) {
    const { ctx, art } = await artFor({ ...FULL_STATS, type, reward: "[s2]6[c]" })
    assert.deepEqual(ctx.texts.map((t) => t.text).filter(Boolean), ["3", "4", "5", "6¢", "+"])
    assert.ok(!art.some((path) => path.includes("soul-")), `${type} drew ${art}`)
    assert.ok(ctx.calls.find((c) => c[1] === "6¢")[4] <= 430, "reward runs into the soul")
  }
})
