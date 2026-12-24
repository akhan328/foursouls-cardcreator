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
  | "trinket-active"
  | "trinket-passive"
  | "trinket-soul"
  | "bonus-soul"
  | "monster"
  | "boss"
  | "mega-boss"
  | "event"
  | "curse"
  | "room"

export const CARD_TYPES: CardType[] = [
  "character",
  "eternal-active",
  "eternal-passive",
  "item-active",
  "item-passive",
  "loot",
  "loot-trinket",
  "trinket-active",
  "trinket-passive",
  "trinket-soul",
  "bonus-soul",
  "monster",
  "boss",
  "mega-boss",
  "event",
  "curse",
  "room",
]

export const CARD_TYPE_LABELS: Record<CardType, string> = {
  character: "Character",
  "eternal-active": "Eternal Active",
  "eternal-passive": "Eternal Passive",
  "item-active": "Active Item",
  "item-passive": "Passive Item",
  loot: "Loot Card",
  "loot-trinket": "Trinket",
  "trinket-active": "Active Trinket",
  "trinket-passive": "Passive Trinket",
  "trinket-soul": "Soul Trinket",
  "bonus-soul": "Bonus Soul",
  monster: "Monster",
  boss: "Boss",
  "mega-boss": "Mega Boss",
  event: "Event",
  curse: "Curse",
  room: "Room",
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

// These share the monster layout: stats, a reward and a floor behind them.
export const MONSTER_TYPES: CardType[] = ["monster", "boss", "mega-boss"]

export type EventKey = "blank" | "blue" | "orange" | "purple" | "red"

export const EVENT_LABELS: Record<EventKey, string> = {
  blank: "None",
  blue: "Blue Fire",
  orange: "Orange Fire",
  purple: "Purple Fire",
  red: "Red Fire",
}

export const EVENT_BACKDROPS: Partial<Record<EventKey, string>> = {
  blue: withBase("/cards/event/blue.png"),
  orange: withBase("/cards/event/orange.png"),
  purple: withBase("/cards/event/purple.png"),
  red: withBase("/cards/event/red.png"),
}

export type RoomKey = "blank" | "angel" | "cave" | "chest" | "devil" | "dice" | "planetarium"

export const ROOM_LABELS: Record<RoomKey, string> = {
  blank: "None",
  angel: "Angel",
  cave: "Cave",
  chest: "Chest",
  devil: "Devil",
  dice: "Dice",
  planetarium: "Planetarium",
}

export const ROOM_BACKDROPS: Partial<Record<RoomKey, string>> = {
  angel: withBase("/cards/room/angel.png"),
  cave: withBase("/cards/room/cave.png"),
  chest: withBase("/cards/room/chest.png"),
  devil: withBase("/cards/room/devil.png"),
  dice: withBase("/cards/room/dice.png"),
  planetarium: withBase("/cards/room/planetarium.png"),
}

// Each kind of room has walls that go in front of the picture.
export const ROOM_FRAMES: Partial<Record<RoomKey, string>> = {
  angel: withBase("/cards/room/angel-border.png"),
  cave: withBase("/cards/room/cave-border.png"),
  chest: withBase("/cards/room/chest-border.png"),
  devil: withBase("/cards/room/devil-border.png"),
  dice: withBase("/cards/room/dice-border.png"),
  planetarium: withBase("/cards/room/planetarium-border.png"),
}

export const CARD_FRAME: Record<CardType, string> = {
  character: withBase("/cards/character-blank.png"),
  "eternal-active": withBase("/cards/eternal-active-border.png"),
  "eternal-passive": withBase("/cards/eternal-passive-border.png"),
  "item-active": withBase("/cards/item-active-border.png"),
  "item-passive": withBase("/cards/item-passive-border.png"),
  loot: withBase("/cards/loot-blank.png"),
  "loot-trinket": withBase("/cards/loot-blank.png"),
  "trinket-active": withBase("/cards/trinket-active-border.png"),
  "trinket-passive": withBase("/cards/trinket-passive-border.png"),
  "trinket-soul": withBase("/cards/trinket-soul-border.png"),
  "bonus-soul": withBase("/cards/bonus-soul-blank.png"),
  monster: withBase("/cards/monster-blank.png"),
  boss: withBase("/cards/boss-blank.png"),
  "mega-boss": withBase("/cards/mega-boss-blank.png"),
  event: withBase("/cards/event-blank.png"),
  curse: withBase("/cards/curse-blank.png"),
  room: withBase("/cards/room-blank.png"),
}

export const REQUIEM_BACKDROP: Partial<Record<CardType, string>> = {
  "eternal-active": withBase("/cards/eternal-active-requiem.png"),
  "eternal-passive": withBase("/cards/eternal-passive-requiem.png"),
  "item-active": withBase("/cards/item-active-requiem.png"),
  "item-passive": withBase("/cards/item-passive-requiem.png"),
  "trinket-active": withBase("/cards/trinket-active-requiem.png"),
  "trinket-passive": withBase("/cards/trinket-passive-requiem.png"),
  "trinket-soul": withBase("/cards/trinket-soul-requiem.png"),
  "bonus-soul": withBase("/cards/bonus-soul-requiem.png"),
  curse: withBase("/cards/curse-requiem.png"),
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
  "trinket-active",
  "trinket-passive",
  "trinket-soul",
  "bonus-soul",
  "curse",
]

export const BOXED_IMAGE_TYPES: CardType[] = [
  "eternal-active",
  "eternal-passive",
  "item-active",
  "item-passive",
  "loot-trinket",
  "trinket-active",
  "trinket-passive",
  "trinket-soul",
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
