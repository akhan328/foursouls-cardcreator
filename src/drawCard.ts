import {
  BOXED_IMAGE_TYPES,
  CARD_FRAME,
  EVENT_BACKDROPS,
  FLOOR_BACKDROPS,
  ICON_TAGS,
  LOOT_BACKDROP,
  MONSTER_TYPES,
  REQUIEM_BACKDROP,
  REQUIEM_TYPES,
  ROOM_BACKDROPS,
  ROOM_FRAMES,
  SOUL_ICONS,
  loadImage,
  type CardType,
  type EventKey,
  type FloorKey,
  type RoomKey,
} from "./cardAssets"
import { wrapText } from "./wrapText"

// The original site's canvas was 439x614; our source art is presized at 2x that,
// so we render at double resolution for a sharper preview/download and scale
// every one of the original hand-tuned pixel coordinates accordingly.
export const SCALE = 2

// Where things sit on an upright card, in the original site's units.
const UPRIGHT = {
  width: 439, height: 614,
  titleX: 220, titleY: 55, titleWidth: 350,
  textX: 220, textWidth: 350, textTop: 416, textBottom: 580,
  iconX: 20,
}

// Only what differs from UPRIGHT. Rooms are sideways, so theirs all differ.
const LAYOUTS: Partial<Record<CardType, Partial<typeof UPRIGHT>>> = {
  character: { textTop: 440 },
  monster: { textTop: 440, textBottom: 534 },
  // Text on these stops above the souls printed on the frame.
  boss: { textTop: 440, textBottom: 515 },
  "mega-boss": { textTop: 440, textBottom: 515 },
  "bonus-soul": { textBottom: 515 },
  "trinket-soul": { textBottom: 515 },
  room: {
    width: 614, height: 439,
    titleX: 305, titleY: 50, titleWidth: 360,
    textX: 307, textWidth: 420, textTop: 317, textBottom: 413,
    iconX: 68,
  },
}

export const cardLayout = (type: CardType) => ({ ...UPRIGHT, ...LAYOUTS[type] })

const px = (n: number) => n * SCALE

// Icons are drawn 60px tall; this keeps two of them from touching.
const ICON_SPACING = 58

export interface CardState {
  type: CardType
  title: string
  scaled: boolean
  requiem: boolean
  floor: FloorKey
  event: EventKey
  room: RoomKey
  health: string
  damage: string
  mHealth: string
  mDice: string
  mDamage: string
  reward: string
  body: string
  credits: boolean
}

function backdropFor({ type, requiem, floor, event, room }: CardState): string | undefined {
  if (MONSTER_TYPES.includes(type)) return FLOOR_BACKDROPS[floor]
  if (type === "event") return EVENT_BACKDROPS[event]
  if (type === "room") return ROOM_BACKDROPS[room]
  if (REQUIEM_TYPES.includes(type)) return requiem ? REQUIEM_BACKDROP[type] : undefined
  return LOOT_BACKDROP[type]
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
  const layout = cardLayout(type)
  const [W, H] = [px(layout.width), px(layout.height)]
  ctx.clearRect(0, 0, W, H)
  ctx.fillStyle = "black"

  const backdrop = backdropFor(state)
  if (backdrop) ctx.drawImage(await load(backdrop), 0, 0, W, H)

  if (uploadedImage) {
    const [x, y, w, h] = BOXED_IMAGE_TYPES.includes(type)
      ? [px(35), px(65), px(370), px(325)]
      : [0, 0, W, H]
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

  const startingHeight = px(layout.textTop)

  const frame = await load((type === "room" && ROOM_FRAMES[state.room]) || CARD_FRAME[type])
  ctx.drawImage(frame, 0, 0, W, H)

  ctx.fillStyle = "black"
  ctx.font = `${px(32)}px TitleFont`
  ctx.textAlign = "center"
  ctx.fillText(state.title, px(layout.titleX), px(layout.titleY), px(layout.titleWidth))

  // Stats typed for another card type are kept in the form, so draw only this type's.
  // The last number is the space beside each icon; two digits squeeze to fit it.
  if (type === "character") {
    ctx.font = `${px(58)}px EndFont`
    ctx.textAlign = "left"
    ctx.fillText(state.health, px(176), px(406), px(38))
    ctx.fillText(state.damage, px(282), px(406), px(36))
  } else if (MONSTER_TYPES.includes(type)) {
    ctx.font = `${px(58)}px EndFont`
    ctx.fillText(state.mHealth, px(142), px(406), px(38))
    ctx.fillText(state.mDice, px(236), px(406))
    ctx.fillText(state.mDamage, px(338), px(406), px(34))

    ctx.font = `${px(34)}px BodyFont`
    let reward = state.reward.replaceAll("[c]", "¢")
    const soulCode = reward.match(/^\[s2?\]/)?.[0]
    if (soulCode) reward = reward.slice(soulCode.length)
    // Bosses have their souls printed on the frame already.
    if (soulCode && type === "monster") {
      ctx.drawImage(await load(soulCode === "[s]" ? SOUL_ICONS.one : SOUL_ICONS.two), 0, 0, W, H)
    }
    // Souls cover the right end of the bar.
    const rewardWidth = soulCode || type !== "monster" ? px(215) : px(270)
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
    let x = px(layout.textX)
    let maxWidth = px(layout.textWidth)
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
          ctx.moveTo(px(layout.textX - 130), y)
          ctx.lineTo(px(layout.textX + 140), y)
          ctx.stroke()
        })
        continue
      }
      const lineHeight = Math.floor((px(size) * scale) / 1.2)
      // A big first line starts lower, so it grows into the box and not over the picture.
      let next = Math.max(0, height + lineHeight)
      if (icon) {
        // Everything from the first icon down keeps clear of the icon column.
        x = px(layout.textX + 10)
        maxWidth = px(layout.textWidth - 58)
        next = Math.max(next, nextIconHeight)
        const top = startingHeight + next - px(26) * scale
        draws.push(() => ctx.drawImage(icon, px(layout.iconX), top, px(60) * scale, px(60) * scale))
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

  let scale = 1
  let fitted = layOutBody(scale)
  // shortcut: stops shrinking at 20%, already too small to read; a longer text needs editing.
  while (fitted.bottom > px(layout.textBottom) && scale > 0.2) {
    scale *= 0.95
    fitted = layOutBody(scale)
  }
  ctx.textAlign = "center"
  for (const draw of fitted.draws) draw()

  if (state.credits) {
    ctx.fillStyle = "black"
    ctx.font = `${px(10)}px Arial`
    // The outline keeps it readable on dark art.
    ctx.strokeStyle = "white"
    ctx.lineWidth = px(2)
    ctx.lineJoin = "round"
    ctx.strokeText("Made with 4-Souls Card Creator", px(layout.width - 75), px(layout.height - 2))
    ctx.fillText("Made with 4-Souls Card Creator", px(layout.width - 75), px(layout.height - 2))
  }
}
