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

// Icons are drawn 60px tall; this keeps two of them from touching.
const ICON_SPACING = 58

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
  signal?: AbortSignal,
) {
  // Art loads at its own pace, so stop here once a newer drawing has started;
  // otherwise this one would paint its old settings over the new card.
  const load = async (src: string) => {
    const img = await loadImage(src)
    signal?.throwIfAborted()
    return img
  }

  const { type } = state
  ctx.clearRect(0, 0, CARD_WIDTH, CARD_HEIGHT)
  ctx.fillStyle = "black"

  if (REQUIEM_TYPES.includes(type)) {
    if (state.requiem) {
      const src = REQUIEM_BACKDROP[type]
      if (src) {
        const img = await load(src)
        ctx.drawImage(img, 0, 0, CARD_WIDTH, CARD_HEIGHT)
      }
    }
  } else if (type === "loot" || type === "loot-trinket") {
    const src = LOOT_BACKDROP[type]
    if (src) {
      const img = await load(src)
      ctx.drawImage(img, 0, 0, CARD_WIDTH, CARD_HEIGHT)
    }
  } else if (type === "monster") {
    if (state.floor !== "blank") {
      const src = FLOOR_BACKDROPS[state.floor]
      if (src) {
        const img = await load(src)
        ctx.drawImage(img, 0, 0, CARD_WIDTH, CARD_HEIGHT)
      }
    }
  }

  if (uploadedImage) {
    const [x, y, w, h] = BOXED_IMAGE_TYPES.includes(type)
      ? [px(35), px(65), px(370), px(325)]
      : [0, 0, CARD_WIDTH, CARD_HEIGHT]
    const { naturalWidth, naturalHeight } = uploadedImage
    if (state.scaled) {
      // Fill the box and crop the overhang evenly, so the picture never stretches.
      const zoom = Math.max(w / naturalWidth, h / naturalHeight)
      const [sw, sh] = [w / zoom, h / zoom]
      ctx.drawImage(uploadedImage, (naturalWidth - sw) / 2, (naturalHeight - sh) / 2, sw, sh, x, y, w, h)
    } else {
      ctx.drawImage(uploadedImage, x, y, px(naturalWidth), px(naturalHeight))
    }
  }

  const startingHeight = type === "character" || type === "monster" ? px(440) : px(416)

  const frame = await load(CARD_FRAME[type])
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
    const img = await load(SOUL_ICONS.one)
    ctx.drawImage(img, 0, 0, CARD_WIDTH, CARD_HEIGHT)
  } else if (reward.startsWith("[s2]")) {
    reward = reward.slice(4)
    const img = await load(SOUL_ICONS.two)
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
  let nextIconHeight = 0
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
    let tag: HTMLImageElement | null = null
    for (const icon in ICON_TAGS) {
      if (line.startsWith(icon)) {
        tag = await load(ICON_TAGS[icon])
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
    const toAdd = Math.floor(px(size) / 1.2)
    if (tag) {
      const tagHeight = Math.max(first ? 0 : height + toAdd, nextIconHeight)
      ctx.drawImage(tag, px(20), startingHeight - px(26) + tagHeight, px(60), px(60))
      nextIconHeight = tagHeight + px(ICON_SPACING)
      // Move the text down with its icon.
      if (!first) height = tagHeight - toAdd
    }
    for (const rawSubline of line.split("\n")) {
      const subline = rawSubline.replaceAll("[c]", "¢")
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
