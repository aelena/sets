/**
 * How the recap's text is laid out, apart from the canvas so it can be tested: nothing is cut.
 * Text too wide wraps, and rows that do not fit in one image go on in the next.
 * `measure(text)` gives a width in px.
 */

/** Break `text` into lines no wider than `max`: at spaces (not at no-break ones), inside a word only when the word alone is too wide. */
export function wrap(measure, text, max) {
  const lines = []
  let line = ''
  for (let word of String(text).split(/[ \t\n]+/).filter(Boolean)) {
    if (line && measure(`${line} ${word}`) <= max) { line += ` ${word}`; continue }
    if (line) lines.push(line)
    while (measure(word) > max && word.length > 1) {
      let n = word.length - 1
      while (n > 1 && measure(word.slice(0, n)) > max) n--
      lines.push(word.slice(0, n))
      word = word.slice(n)
    }
    line = word
  }
  if (line) lines.push(line)
  return lines
}

export const ROW_GAP = 32 // between a name and its sets on the same line
const SUB = 0.72 // extra lines of a row sit closer than the rows themselves
const SCALES = [1.3, 1.25, 1.2, 1.15, 1.1, 1.05, 1, 0.95, 0.9]

/** One exercise: name and sets on one line, or the sets under the name when both do not fit. */
export function rowLayout(line, { nameW, detailW, inner, lineH, flameW = 0 }) {
  const room = inner - (line.best ? flameW : 0)
  if (nameW(line.name) + ROW_GAP + detailW(line.detail) <= room) return { ...line, names: [line.name], details: [line.detail], stacked: false, h: lineH }
  const names = wrap(nameW, line.name, room), details = wrap(detailW, line.detail.replace(/ (?=[@·])/g, '\u00a0'), inner) // "6 @16kg ·" stays together
  return { ...line, names, details, stacked: true, h: lineH + (names.length + details.length - 1) * lineH * SUB }
}
export const subLine = lineH => lineH * SUB

/** Rows over images: `first` px of room in the first one (it also has the numbers), `next` in the others. */
export function paginate(rows, first, next) {
  const pages = [[]]
  let left = first
  for (const r of rows) {
    if (r.h > left && (pages.length === 1 || pages.at(-1).length)) { pages.push([]); left = next }
    pages.at(-1).push(r)
    left -= r.h
  }
  return pages
}

/**
 * The fewest images the list fits in, with the largest text that still fits in that many
 * (up to 1.3×), so a short session fills its image and a long one is spread over its pages.
 * `rowsAt(scale)` lays every row out at that scale.
 */
export function layoutList(rowsAt, first, next) {
  const fewest = paginate(rowsAt(SCALES.at(-1)), first, next).length
  const textLines = rows => rows.reduce((n, r) => n + (r.stacked ? r.names.length + r.details.length : 1), 0)
  const normal = textLines(rowsAt(1)) // growing must not make more text wrap
  for (const scale of SCALES) {
    const rows = rowsAt(scale)
    const pages = paginate(rows, first, next)
    if (pages.length <= fewest && textLines(rows) <= normal) return { scale, pages }
  }
  return { scale: SCALES.at(-1), pages: paginate(rowsAt(SCALES.at(-1)), first, next) }
}
