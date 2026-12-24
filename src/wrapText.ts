// Splits text into lines that fit, breaking inside a word only when the word
// is too wide for a line of its own.
export function wrapText(text: string, fits: (line: string) => boolean): string[] {
  const lines: string[] = []
  let line: string | null = null
  for (const word of text.trimEnd().split(" ")) {
    const longer: string = line === null ? word : `${line} ${word}`
    if (fits(longer)) {
      line = longer
      continue
    }
    if (line !== null) lines.push(line)
    line = ""
    for (const letter of word) {
      if (line && !fits(line + letter)) {
        lines.push(line)
        line = ""
      }
      line += letter
    }
  }
  lines.push(line ?? "")
  return lines
}
