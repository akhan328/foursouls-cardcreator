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
  ctx.fillText(state.title, px(220), px(55), px(350))

  // Stats typed for another card type are kept in the form, so draw only this type's.
  // The last number is the space beside each icon; two digits squeeze to fit it.
  if (type === "character") {
    ctx.font = `${px(58)}px EndFont`
    ctx.textAlign = "left"
    ctx.fillText(state.health, px(176), px(406), px(38))
    ctx.fillText(state.damage, px(282), px(406), px(36))
  } else if (type === "monster") {
    ctx.font = `${px(58)}px EndFont`
    ctx.fillText(state.mHealth, px(142), px(406), px(38))
    ctx.fillText(state.mDice, px(236), px(406))
    ctx.fillText(state.mDamage, px(338), px(406), px(34))

    ctx.font = `${px(34)}px BodyFont`
    let reward = state.reward.replaceAll("[c]", "¢")
    let rewardWidth = px(270)
    if (reward.startsWith("[s]")) {
      reward = reward.slice(3)
      rewardWidth = px(215) // the soul covers the right end of the bar
      const img = await load(SOUL_ICONS.one)
      ctx.drawImage(img, 0, 0, CARD_WIDTH, CARD_HEIGHT)
    } else if (reward.startsWith("[s2]")) {
      reward = reward.slice(4)
      rewardWidth = px(215)
      const img = await load(SOUL_ICONS.two)
      ctx.drawImage(img, 0, 0, CARD_WIDTH, CARD_HEIGHT)
    }
    ctx.fillText(reward, px(220), px(578), rewardWidth)
    ctx.fillText("+", px(256), px(408))
  }

  // Read each line's codes once; the layout below may take a few tries to fit.
  const bodyLines: { rule?: string; icon?: HTMLImageElement; color: string; size: number; text: string }[] = []
  for (const raw of state.body.split("\n")) {
    const code = raw.trim()
    if (code === "[line]" || code === "[bline]") {
      const rule = code === "[line]" ? "rgba(1, 1, 1, 0.25)" : "rgb(0, 0, 0)"
      bodyLines.push({ rule, color: "", size: 0, text: "" })
      continue
    }
    let text = raw
    let icon: HTMLImageElement | undefined
    const tag = Object.keys(ICON_TAGS).find((t) => text.startsWith(t))
    if (tag) {
      icon = await load(ICON_TAGS[tag])
      text = text.slice(tag.length)
    }
    let color = "black"
    if (text.startsWith("g+")) {
      color = "rgb(150, 150, 150)"
      text = text.slice(2)
    }
    let size = 30
    const sizeCode = text.match(/^f(\d+)/)
    if (sizeCode) {
      size = +sizeCode[1]
      text = text.slice(sizeCode[0].length)
    }
    bodyLines.push({ icon, color, size, text: text.replaceAll("[c]", "¢") })
  }

  const layOutBody = (scale: number) => {
    const draws: (() => void)[] = []
    let x = px(220)
    let maxWidth = px(350)
    let height = -px(25) // one normal line up, so the first line lands at startingHeight
    let bottom = 0
    let nextIconHeight = 0
    for (const { rule, icon, color, size, text } of bodyLines) {
      if (rule) {
        height += px(4) * scale
        const y = startingHeight + height
        draws.push(() => {
          ctx.strokeStyle = rule
          ctx.lineWidth = px(3)
          ctx.lineCap = "round"
          ctx.beginPath()
          ctx.moveTo(px(90), y)
          ctx.lineTo(px(360), y)
          ctx.stroke()
        })
        continue
      }
      const lineHeight = Math.floor((px(size) * scale) / 1.2)
      // A big first line starts lower, so it grows into the box and not over the picture.
      let next = Math.max(0, height + lineHeight)
      if (icon) {
        // Everything from the first icon down keeps clear of the icon column.
        x = px(230)
        maxWidth = px(292)
        next = Math.max(next, nextIconHeight)
        const top = startingHeight + next - px(26) * scale
        draws.push(() => ctx.drawImage(icon, px(20), top, px(60) * scale, px(60) * scale))
        nextIconHeight = next + px(ICON_SPACING) * scale
        bottom = Math.max(bottom, top + px(ICON_SPACING) * scale)
      }
      const font = `${px(size) * scale}px BodyFont`
      ctx.font = font
      const lineX = x
      for (const line of wrapText(text, (l) => ctx.measureText(l).width <= maxWidth)) {
        height = next
        next += lineHeight
        const y = startingHeight + height
        bottom = Math.max(bottom, y)
        draws.push(() => {
          ctx.font = font
          ctx.fillStyle = color
          ctx.fillText(line, lineX, y)
        })
      }
    }
    return { draws, bottom }
  }

  const textBottom = type === "monster" ? px(534) : px(580)
  let scale = 1
  let layout = layOutBody(scale)
  // shortcut: stops shrinking at 20%, already too small to read; a longer text needs editing.
  while (layout.bottom > textBottom && scale > 0.2) {
    scale *= 0.95
    layout = layOutBody(scale)
  }
  ctx.textAlign = "center"
  for (const draw of layout.draws) draw()

  if (state.credits) {
    ctx.fillStyle = "black"
    ctx.font = `${px(10)}px Arial`
    // The outline keeps it readable on dark art.
    ctx.strokeStyle = "white"
    ctx.lineWidth = px(2)
    ctx.lineJoin = "round"
    ctx.strokeText("Made with 4-Souls Card Creator", px(364), px(612))
    ctx.fillText("Made with 4-Souls Card Creator", px(364), px(612))
  }
}
