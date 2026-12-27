import { FORMATS, FLAME } from './recap.js'
import { fitTrack } from './gpx.js'
import { layoutList, rowLayout, subLine, wrap } from './recapLayout.js'

/** Printed on every recap so whoever sees it can find the app. */
export const APP_URL = 'aelena.com/sets'

/** Background photos bundled with the app: drop images in src/assets/backgrounds and rebuild. */
export const PHOTOS = Object.entries(
  import.meta.glob('../assets/backgrounds/*.{jpg,jpeg,png,webp}', { eager: true, query: '?url', import: 'default' }),
).map(([path, url]) => ({ id: path.split('/').pop(), url }))

export const loadImage = src => new Promise((ok, fail) => {
  const img = new Image()
  img.onload = () => ok(img)
  img.onerror = () => fail(new Error('Could not load image'))
  img.src = src
})

const bigDuration = ms => {
  const m = Math.round(ms / 60000)
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`
}

/**
 * Draw the recap on canvases sized for Instagram: one, or as many as a long session needs.
 * Everything starts right under the header, and in Full the exercise list takes the rest of the
 * image. Only an imported run's route pushes the numbers to the bottom, to be drawn above them.
 * background: { gradient: [from, to] } or { image: HTMLImageElement }.
 */
export async function drawRecap(data, { format = 'story', detail = 'full', background, family, lang, userName = '', L }) {
  const [W, H] = FORMATS[format]
  const story = format === 'story'
  const pad = 88, inner = W - 2 * pad
  const white = 'rgba(255,255,255,.96)', dim = 'rgba(255,255,255,.7)', flameColor = '#ff8a4c'
  const font = (w, px) => `${w} ${px}px ${family}, ui-monospace, monospace`
  await Promise.all([400, 700].map(w => document.fonts?.load(`${w} 40px ${family}`).catch(() => {})))

  const newPage = () => {
    const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H })
    const ctx = canvas.getContext('2d')
    if (background?.image) {
      const img = background.image
      const s = Math.max(W / img.naturalWidth, H / img.naturalHeight)
      const w = img.naturalWidth * s, h = img.naturalHeight * s
      ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h)
      const shade = ctx.createLinearGradient(0, 0, 0, H)
      shade.addColorStop(0, 'rgba(0,0,0,.35)')
      shade.addColorStop(0.45, 'rgba(0,0,0,.55)')
      shade.addColorStop(1, 'rgba(0,0,0,.82)')
      ctx.fillStyle = shade
    } else {
      const [a, b] = background?.gradient ?? ['#111111', '#2b2b2b']
      const g = ctx.createLinearGradient(0, 0, W * 0.4, H)
      g.addColorStop(0, a)
      g.addColorStop(1, b)
      ctx.fillStyle = g
    }
    ctx.fillRect(0, 0, W, H)
    if (background?.image) Object.assign(ctx, { shadowColor: 'rgba(0,0,0,.55)', shadowBlur: 14 }) // text over bright patches of a photo
    ctx.textBaseline = 'alphabetic'
    return ctx
  }

  let ctx = newPage()
  const canvases = [ctx.canvas]
  const width = (weight, px) => text => { ctx.font = font(weight, px); return ctx.measureText(text).width }
  /** The largest size up to `px` at which the text takes no more than `max`. */
  const fitPx = (weight, px, text, max) => Math.min(px, Math.floor(px * max / Math.max(1, width(weight, px)(text))))
  const write = (text, x, y, weight, px, color) => { ctx.font = font(weight, px); ctx.fillStyle = color; ctx.fillText(text, x, y) }
  const flame = (x, top, size) => {
    ctx.save()
    ctx.translate(x, top)
    ctx.scale(size / 24, size / 24)
    ctx.fillStyle = flameColor
    ctx.fill(new Path2D(FLAME))
    ctx.restore()
  }

  // untimed: the label on top and the day as the big line, since there is no duration to show
  const span = new Intl.DateTimeFormat(lang, { weekday: 'short', day: 'numeric', month: 'short' }).format(data.start)
  const longDate = new Intl.DateTimeFormat(lang, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(data.start)
  // the user's own title ("Killer day"), big, under the date; a long one goes on a second line, smaller
  let titlePx = story ? 84 : 72
  while (data.title && titlePx > 44 && wrap(width(700, titlePx), data.title, inner).length > 2) titlePx -= 4
  const titleLines = data.title ? wrap(width(700, titlePx), data.title, inner) : []

  /** Date (or label), name and title; returns the last baseline. `mark` is "1/2" when there are several images. */
  const header = (first, mark) => {
    let y = story ? 250 : pad + 40 // story: below Instagram's top bar
    const top = data.untimed ? (first ? L.untimedSession : `${L.untimedSession} · ${span}`) : longDate
    const max = inner - (mark ? width(400, 34)(mark) + 32 : 0)
    write(top, pad, y, 700, fitPx(700, 44, top, max), white)
    if (mark) write(mark, W - pad - width(400, 34)(mark), y, 400, 34, dim)
    if (userName) {
      y += 54
      write(userName, pad, y, 400, fitPx(400, 34, userName, inner), dim)
    }
    if (titleLines.length && first) {
      y += story ? 110 : 96
      titleLines.forEach((t, i) => { if (i) y += titlePx * 1.15; write(t, pad, y, 700, titlePx, white) })
    } else if (titleLines.length) {
      y += 66
      write(data.title, pad, y, 700, fitPx(700, 44, data.title, inner), white)
    }
    return y
  }
  const footer = () => {
    const y = H - (story ? 170 : pad)
    write(APP_URL, pad, y, 700, 34, white)
    const urlW = width(700, 34)(APP_URL), pitch = ` · ${L.pitch}`
    write(pitch, pad + urlW, y, 400, fitPx(400, 28, pitch, inner - urlW), dim)
  }
  // measured without drawing: the header's height does not depend on the page mark
  const headerH = first => {
    const y = (story ? 250 : pad + 40) + (userName ? 54 : 0)
    if (!titleLines.length) return y
    return y + (first ? (story ? 110 : 96) + (titleLines.length - 1) * titlePx * 1.15 : 66)
  }

  // sparse: no exercise list, the muscles trained carry the story
  const lines = detail === 'sparse' ? [] : data.lines
  const big = data.untimed ? span : bigDuration(data.durationMs)
  const durPx = story ? 168 : 136
  const bigPx = fitPx(700, data.untimed ? Math.round(durPx * 0.7) : durPx, big, inner)
  const partLines = data.parts
    ? wrap(width(400, 34), `${L.gym} ${bigDuration(data.parts.sessionMs)} + ${data.parts.extra.map(p => `${p.name} ${Math.round(p.minutes)} min`).join(' + ')}`, inner)
    : []
  const musclePx = detail === 'sparse' ? 48 : 36
  const muscleLines = wrap(width(700, musclePx), (data.muscles ?? []).slice(0, detail === 'sparse' ? 4 : 3).map(L.muscle).join(' · '), inner)
  // from the big line's baseline down to the last baseline of the numbers
  const numbersH = (partLines.length ? 56 + (partLines.length - 1) * 44 : 0) + 110 + 46 +
    (muscleLines.length ? musclePx + 44 + (muscleLines.length - 1) * musclePx * 1.25 : 0) + (data.bests ? 82 : 0)

  // the list hangs from a thin line `sep` px under the numbers and may run down to `bottom`
  const bottom = H - (story ? 280 : 150), sep = story ? 54 : 34
  const lineH = story ? 66 : 58
  const rowsAt = k => lines.map(l => rowLayout(l, { nameW: width(700, 36 * k), detailW: width(400, 32 * k), inner, lineH: lineH * k, flameW: 56 * k }))
  const under = headerH(true) + (story ? 56 : 40) + bigPx * 0.78 // the big line right under the header
  const room = y => bottom + 24 - (y + numbersH + sep + 12)
  const nextTop = headerH(false) + 44

  // an imported run draws its route in a free band above the numbers: only when the list leaves one
  const plainH = lines.length ? sep + 12 + rowsAt(1).reduce((n, r) => n + r.h, 0) - 24 : 0
  const low = bottom - numbersH - plainH
  const routeTop = headerH(true) + 60, routeBottom = low - bigPx - 40
  const pts = data.route && routeBottom - routeTop >= 220 ? fitTrack(data.route, inner, routeBottom - routeTop) : []
  const atBottom = pts.length > 0
  const list = atBottom ? { scale: 1, pages: [rowsAt(1)] } : layoutList(rowsAt, room(under), bottom + 24 - (nextTop + 12))
  const total = list.pages.length

  const drawRows = (rows, top) => {
    const k = list.scale, LH = lineH * k
    ctx.strokeStyle = 'rgba(255,255,255,.25)'
    ctx.lineWidth = 2
    ctx.beginPath(); ctx.moveTo(pad, top); ctx.lineTo(W - pad, top); ctx.stroke()
    let y = top + 12
    for (const r of rows) {
      let base = y + LH * 0.66
      r.names.forEach((n, i) => { if (i) base += subLine(LH); write(n, pad, base, 700, 36 * k, white) })
      if (r.best) flame(pad + width(700, 36 * k)(r.names.at(-1)) + 10 * k, base - 30 * k, 34 * k)
      if (r.stacked) r.details.forEach(d => { base += subLine(LH); write(d, pad, base, 400, 32 * k, dim) })
      else write(r.details[0], W - pad - width(400, 32 * k)(r.details[0]), base, 400, 32 * k, dim)
      y += r.h
    }
  }

  header(true, total > 1 ? `1/${total}` : '')
  if (pts.length) {
    ctx.save()
    ctx.translate(pad, routeTop)
    ctx.strokeStyle = 'rgba(255,255,255,.85)'
    ctx.lineWidth = 7
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    ctx.beginPath()
    pts.forEach(([x, py], i) => (i ? ctx.lineTo(x, py) : ctx.moveTo(x, py)))
    ctx.stroke()
    ctx.fillStyle = flameColor
    ctx.beginPath(); ctx.arc(pts[0][0], pts[0][1], 12, 0, Math.PI * 2); ctx.fill()
    ctx.restore()
  }

  let y = atBottom ? low : under
  write(big, pad - 6, y, 700, bigPx, white)
  partLines.forEach((t, i) => { y += i ? 44 : 56; write(t, pad, y, 400, 34, dim) })
  y += 110
  const nf = new Intl.NumberFormat(lang)
  const stats = [[nf.format(data.sets), L.sets], [nf.format(data.exercises), L.exercises]]
  if (data.volume) stats.push([`${nf.format(data.volume)}`, `kg ${L.volume}`])
  else if (data.rests) stats.push([nf.format(data.rests), L.rests])
  const col = inner / stats.length
  stats.forEach(([v, label], i) => {
    write(v, pad + i * col, y, 700, fitPx(700, 68, v, col - 16), white)
    write(label, pad + i * col, y + 46, 400, fitPx(400, 30, label, col - 16), dim)
  })
  y += 46
  muscleLines.forEach((t, i) => { y += i ? musclePx * 1.25 : musclePx + 44; write(t, pad, y, 700, musclePx, white) })
  if (data.bests) {
    y += 82
    flame(pad, y - 40, 46)
    write(data.bests === 1 ? L.bestOne : `${data.bests} ${L.bests}`, pad + 60, y, 700, 40, flameColor)
  }
  if (list.pages[0].length) drawRows(list.pages[0], y + sep)
  footer()

  for (let i = 1; i < total; i++) {
    ctx = newPage()
    canvases.push(ctx.canvas)
    header(false, `${i + 1}/${total}`)
    drawRows(list.pages[i], nextTop)
    footer()
  }
  return canvases
}

export const toJpeg = canvas => new Promise(ok => canvas.toBlob(ok, 'image/jpeg', 0.9))
