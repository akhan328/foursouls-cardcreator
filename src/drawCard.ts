import {
  BOXED_IMAGE_TYPES,
  CARD_FRAME,
  FLOOR_BACKDROPS,
  ICON_TAGS,
  LOOT_BACKDROP,
  REQUIEM_BACKDROP,
  REQUIEM_TYPES,
  SOUL_ICONS,
  loadImage,
  type CardType,
  type FloorKey,
} from "./cardAssets"
import { wrapText } from "./wrapText"

// The original site's canvas was 439x614; our source art is presized at 2x that,
// so we render at double resolution for a sharper preview/download and scale
// every one of the original hand-tuned pixel coordinates accordingly.
export const SCALE = 2
export const CARD_WIDTH = 439 * SCALE
export const CARD_HEIGHT = 614 * SCALE

const px = (n: number) => n * SCALE

export interface CardState {
  type: CardType
  title: string
  scaled: boolean
  requiem: boolean
  floor: FloorKey
  health: string
  damage: string
  mHealth: string
  mDice: string
  mDamage: string
  reward: string
  body: string
  credits: boolean
}

// Ported (coordinates scaled by SCALE) from updateCard() in the original
// 4-Souls Card Creator script.js.
export async function drawCard(
  ctx: CanvasRenderingContext2D,
  state: CardState,
  uploadedImage: HTMLImageElement | null,
) {
  const { type } = state
  ctx.clearRect(0, 0, CARD_WIDTH, CARD_HEIGHT)
  ctx.fillStyle = "black"

  if (REQUIEM_TYPES.includes(type)) {
    if (state.requiem) {
      const src = REQUIEM_BACKDROP[type]
      if (src) {
        const img = await loadImage(src)
        ctx.drawImage(img, 0, 0, CARD_WIDTH, CARD_HEIGHT)
      }
    }
  } else if (type === "loot" || type === "loot-trinket") {
    const src = LOOT_BACKDROP[type]
    if (src) {
      const img = await loadImage(src)
      ctx.drawImage(img, 0, 0, CARD_WIDTH, CARD_HEIGHT)
    }
  } else if (type === "monster") {
    if (state.floor !== "blank") {
      const src = FLOOR_BACKDROPS[state.floor]
      if (src) {
        const img = await loadImage(src)
        ctx.drawImage(img, 0, 0, CARD_WIDTH, CARD_HEIGHT)
      }
    }
  }

  if (uploadedImage) {
    if (BOXED_IMAGE_TYPES.includes(type)) {
      if (state.scaled) {
        ctx.drawImage(uploadedImage, px(35), px(65), px(370), px(325))
      } else {
        ctx.drawImage(uploadedImage, px(35), px(65))
      }
    } else {
      // character, monster, loot
      if (state.scaled) {
        ctx.drawImage(uploadedImage, 0, 0, CARD_WIDTH, CARD_HEIGHT)
      } else {
        ctx.drawImage(uploadedImage, 0, 0)
      }
    }
  }

  const startingHeight = type === "character" || type === "monster" ? px(440) : px(416)

  const frame = await loadImage(CARD_FRAME[type])
  ctx.drawImage(frame, 0, 0, CARD_WIDTH, CARD_HEIGHT)

  ctx.fillStyle = "black"
  ctx.font = `${px(32)}px TitleFont`
  ctx.textAlign = "center"
  ctx.fillText(state.title, px(220), px(55))

  ctx.font = `${px(58)}px EndFont`
  ctx.textAlign = "left"
  ctx.fillText(state.health, px(176), px(406))
  ctx.fillText(state.damage, px(282), px(406))

  ctx.textAlign = "center"
  ctx.fillText(state.mHealth, px(142), px(406))
  ctx.fillText(state.mDice, px(236), px(406))
  ctx.fillText(state.mDamage, px(338), px(406))

  ctx.font = `${px(34)}px BodyFont`
  let reward = state.reward.replaceAll("[c]", "¢")
  if (reward.startsWith("[s]")) {
    reward = reward.slice(3)
    const img = await loadImage(SOUL_ICONS.one)
    ctx.drawImage(img, 0, 0, CARD_WIDTH, CARD_HEIGHT)
  } else if (reward.startsWith("[s2]")) {
    reward = reward.slice(4)
    const img = await loadImage(SOUL_ICONS.two)
    ctx.drawImage(img, 0, 0, CARD_WIDTH, CARD_HEIGHT)
  }
  ctx.fillText(reward, px(220), px(578))

  if (type === "monster") {
    ctx.font = `${px(34)}px BodyFont`
    ctx.fillText("+", px(256), px(408))
  }

  const lines = state.body.split("\n")
  let hasIcon = false
  let height = 0
  let first = true
  for (let i = 0; i < lines.length; i++) {
    let line = wrapText(lines[i], 27)
    let size = 30
    const trimmed = line.trim()
    if ((trimmed === "[line]" || trimmed === "[bline]") && i > 0) {
      ctx.strokeStyle = "rgba(1, 1, 1, 0.25)"
      if (trimmed === "[bline]") ctx.strokeStyle = "rgb(0, 0, 0)"
      height += px(4)
      ctx.lineWidth = px(3)
      ctx.lineCap = "round"
      ctx.beginPath()
      ctx.moveTo(px(90), startingHeight + height)
      ctx.lineTo(px(360), startingHeight + height)
      ctx.stroke()
      continue
    }
    for (const icon in ICON_TAGS) {
      if (line.startsWith(icon)) {
        const tag = await loadImage(ICON_TAGS[icon])
        ctx.drawImage(tag, px(20), px(414) + i * px(26), px(60), px(60))
        line = line.slice(icon.length)
        hasIcon = true
        break
      }
    }
    if (line.startsWith("g+")) {
      ctx.fillStyle = "rgb(150, 150, 150)"
      line = line.slice(2)
    } else {
      ctx.fillStyle = "black"
    }
    if (line.startsWith("f") && line.search(/\d+/) === 1) {
      const match = line.match(/\d+/)![0]
      size = +match
      line = line.slice(match.length + 1)
    }
    ctx.textAlign = "center"
    ctx.font = `${px(size)}px BodyFont`
    for (const rawSubline of line.split("\n")) {
      const subline = rawSubline.replaceAll("[c]", "¢")
      const toAdd = Math.floor(px(size) / 1.2)
      if (!first) {
        height += toAdd
      } else {
        first = false
      }
      ctx.fillText(subline, px(220) + px(10) * Number(hasIcon), startingHeight + height)
    }
  }

  if (state.credits) {
    ctx.fillStyle = "black"
    ctx.font = `${px(10)}px Arial`
    ctx.fillText("Made with 4-Souls Card Creator", px(364), px(612))
  }
}
