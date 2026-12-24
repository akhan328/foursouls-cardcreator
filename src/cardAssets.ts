// GitHub Pages serves this app from a /<repo-name>/ subpath, so every
// runtime asset reference (img.src, FontFace URLs) has to be resolved
// against Vite's base URL manually -- unlike index.html references,
// Vite does not rewrite plain string literals used at runtime.
const BASE_URL = import.meta.env.BASE_URL
function withBase(path: string): string {
  return `${BASE_URL}${path.replace(/^\//, "")}`
}

export type CardType =
  | "character"
  | "eternal-active"
  | "eternal-passive"
  | "item-active"
  | "item-passive"
  | "loot"
  | "loot-trinket"
  | "monster"

export const CARD_TYPES: CardType[] = [
  "character",
  "eternal-active",
  "eternal-passive",
  "item-active",
  "item-passive",
  "loot",
  "loot-trinket",
  "monster",
]

export const CARD_TYPE_LABELS: Record<CardType, string> = {
  character: "Character",
  "eternal-active": "Eternal Active",
  "eternal-passive": "Eternal Passive",
  "item-active": "Active Item",
  "item-passive": "Passive Item",
  loot: "Loot Card",
  "loot-trinket": "Trinket",
  monster: "Monster",
}

export type FloorKey =
  | "blank"
  | "basement"
  | "cathedral"
  | "caves"
  | "home"
  | "corpse"
  | "cursed"
  | "depths"
  | "downpour"
  | "dross"
  | "hell"
  | "holy"
  | "mausoleum"
  | "mines"
  | "womb"

export const FLOOR_KEYS: FloorKey[] = [
  "blank",
  "basement",
  "cathedral",
  "caves",
  "home",
  "corpse",
  "cursed",
  "depths",
  "downpour",
  "dross",
  "hell",
  "holy",
  "mausoleum",
  "mines",
  "womb",
]

export const FLOOR_LABELS: Record<FloorKey, string> = {
  blank: "None",
  basement: "Basement",
  cathedral: "Cathedral",
  caves: "Caves",
  home: "Home",
  corpse: "Corpse",
  cursed: "Cursed",
  depths: "Depths",
  downpour: "Downpour",
  dross: "Dross",
  hell: "Hell",
  holy: "Holy",
  mausoleum: "Mausoleum",
  mines: "Mines",
  womb: "Womb",
}

export const FLOOR_BACKDROPS: Partial<Record<FloorKey, string>> = {
  basement: withBase("/cards/monster/floors/basement.png"),
  cathedral: withBase("/cards/monster/floors/cathedral.png"),
  caves: withBase("/cards/monster/floors/caves.png"),
  home: withBase("/cards/monster/floors/home.png"),
  corpse: withBase("/cards/monster/floors/corpse.png"),
  cursed: withBase("/cards/monster/floors/cursed.png"),
  depths: withBase("/cards/monster/floors/depths.png"),
  downpour: withBase("/cards/monster/floors/downpour.png"),
  dross: withBase("/cards/monster/floors/dross.png"),
  hell: withBase("/cards/monster/floors/hell.png"),
  holy: withBase("/cards/monster/floors/holy.png"),
  mausoleum: withBase("/cards/monster/floors/mausoleum.png"),
  mines: withBase("/cards/monster/floors/mines.png"),
  womb: withBase("/cards/monster/floors/womb.png"),
}

export const CARD_FRAME: Record<CardType, string> = {
  character: withBase("/cards/character-blank.png"),
  "eternal-active": withBase("/cards/eternal-active-border.png"),
  "eternal-passive": withBase("/cards/eternal-passive-border.png"),
  "item-active": withBase("/cards/item-active-border.png"),
  "item-passive": withBase("/cards/item-passive-border.png"),
  loot: withBase("/cards/loot-blank.png"),
  "loot-trinket": withBase("/cards/loot-blank.png"),
  monster: withBase("/cards/monster-blank.png"),
}

export const REQUIEM_BACKDROP: Partial<Record<CardType, string>> = {
  "eternal-active": withBase("/cards/eternal-active-requiem.png"),
  "eternal-passive": withBase("/cards/eternal-passive-requiem.png"),
  "item-active": withBase("/cards/item-active-requiem.png"),
  "item-passive": withBase("/cards/item-passive-requiem.png"),
}

export const LOOT_BACKDROP: Partial<Record<CardType, string>> = {
  loot: withBase("/cards/loot-tarot-requiem.png"),
  "loot-trinket": withBase("/cards/trinket-loot-requiem.png"),
}

export const ICON_TAGS: Record<string, string> = {
  "[tap]": withBase("/cards/assets/tag-tap.png"),
  "[stap]": withBase("/cards/assets/tag-steven-tap.png"),
  "[paid]": withBase("/cards/assets/tag-paid.png"),
  "[lvl]": withBase("/cards/assets/tag-level.png"),
}

export const SOUL_ICONS = {
  one: withBase("/cards/assets/soul-1.png"),
  two: withBase("/cards/assets/soul-2.png"),
}

export const FONT_FACES = [
  { family: "BodyFont", url: withBase("/fonts/FontSoulsBody.ttf") },
  { family: "TitleFont", url: withBase("/fonts/FontSoulsTitle.ttf") },
  { family: "EndFont", url: withBase("/fonts/TheEnd.ttf") },
]

export const REQUIEM_TYPES: CardType[] = [
  "eternal-active",
  "eternal-passive",
  "item-active",
  "item-passive",
]

export const BOXED_IMAGE_TYPES: CardType[] = [
  "eternal-active",
  "eternal-passive",
  "item-active",
  "item-passive",
  "loot-trinket",
]

const imageCache = new Map<string, Promise<HTMLImageElement>>()

export function loadImage(src: string): Promise<HTMLImageElement> {
  let pending = imageCache.get(src)
  if (!pending) {
    pending = new Promise((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => {
        imageCache.delete(src) // so the next drawing tries again
        reject(new Error(`Failed to load image: ${src}`))
      }
      img.src = src
    })
    imageCache.set(src, pending)
  }
  return pending
}
