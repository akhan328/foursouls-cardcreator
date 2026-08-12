// Ported from the original 4-Souls Card Creator's wrapText (jaemspio.github.io/card-creator.html).
export function wrapText(str = "", max = 10): string {
  let ret = ""
  for (const line of str.split("\n")) {
    let cur = ""
    const list = line.split(" ")
    for (let i = 0; i < list.length; i++) {
      const word = list[i]
      if (word.length >= max) {
        for (let j = 0; j < word.length; j++) {
          if ((j + 1) % max === 0) {
            ret += cur + "\n"
            cur = ""
          }
          cur += word[j]
        }
        cur += " "
        continue
      }
      if (Math.floor((cur.length + word.length) / max) > 0) {
        let toAdd = ""
        for (let j = i; j < list.length; j++) {
          toAdd += list[j] + " "
        }
        cur += "\n" + wrapText(toAdd, max)
        break
      }
      cur += word + " "
    }
    ret += cur + "\n"
  }
  while (ret[ret.length - 1] === "\n" || ret[ret.length - 1] === " ") {
    ret = ret.slice(0, -1)
  }
  return ret
}
