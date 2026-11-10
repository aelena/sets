import { writable } from 'svelte/store'

/**
 * Interval routines (Tabata, HIIT): a list of timed steps run in rounds. Written the way people
 * write them, "30 seconds climbers - 30 seconds cross climbers - 30 burpees, 30 s elbow plank",
 * and run by a full-screen timer that shows the current step big and the next one below.
 * Timing is from timestamps (start, pauses), so a throttled or backgrounded page never drifts.
 */

const lev = (a, b) => {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)])
  for (let j = 1; j <= b.length; j++) d[0][j] = j
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
  return d[a.length][b.length]
}
/** "s", "sec", "seconds", "segundos" and their typos ("sceonds") → 1; "min", "minutes", "minutos" → 60; else null. */
export function unitOf(word) {
  const w = String(word ?? '').toLowerCase().replace(/[.,]$/, '')
  if (['s', '"', "''", 'sec', 'secs', 'seg', 'segs', 'seconds', 'second', 'segundos', 'segundo'].includes(w)) return 1
  if (['m', "'", 'min', 'mins', 'minute', 'minutes', 'minuto', 'minutos'].includes(w)) return 60
  if (w.length >= 5 && w[0] === 's' && Math.min(lev(w, 'seconds'), lev(w, 'segundos'), lev(w, 'second')) <= 2) return 1
  if (w.length >= 5 && w[0] === 'm' && Math.min(lev(w, 'minutes'), lev(w, 'minutos')) <= 2) return 60
  return null
}

const REPS = ['rep', 'reps', 'repes', 'repeats', 'repetitions', 'repeticion', 'repetición', 'repeticiones']
/** True for "reps", "repeticiones" and the like: the number before it is a count, not a duration. */
export const isReps = word => REPS.includes(String(word ?? '').toLowerCase().replace(/[.,]$/, ''))

const REST = /^(rest|descanso|pausa|break|recover(y)?|recuperaci[oó]n)$/i
const tidy = s => s.replace(/\b(and so on|etc\.?|y as[ií] sucesivamente)\b/gi, '').replace(/^[\s,;:\-–—|.·]+|[\s,;:\-–—|.·]+$/g, '').replace(/\s+/g, ' ').trim()

/**
 * Steps from free text: each number is a duration (seconds unless a unit says minutes), and the
 * words next to it are the exercise. Names may come after the duration ("30 s climbers") or
 * before it ("climbers 30"), whichever the text uses. "rest"/"descanso" steps are rests.
 * "50 reps crunch" is a step done by count: the runner waits for a tap instead of a countdown.
 * "3 rounds" / "x3" / "3 vueltas" anywhere sets the rounds.
 */
export function parseSteps(text) {
  let src = String(text ?? '')
  let rounds = null
  src = src.replace(/(?:\b(\d+)\s*(?:rounds?|rondas?|vueltas?|veces)\b|\bx\s*(\d+)\b|\b(\d+)\s*x\b(?!\s*\d))/gi, (_, a, b, c) => { rounds = +(a ?? b ?? c); return ' ' })
  const tokens = [...src.matchAll(/(\d+(?:[.,]\d+)?)(?:\s*(["']{1,2}|[a-záéíóúñ]+\.?))?/gi)]
  const nums = tokens.map(m => {
    const n = +m[1].replace(',', '.')
    if (isReps(m[2])) return { start: m.index, end: m.index + m[0].length, reps: Math.round(n) }
    const unit = unitOf(m[2])
    return { start: m.index, end: m.index + (unit ? m[0].length : m[1].length), seconds: Math.round(n * (unit ?? 1)) }
  })
  if (!nums.length) return { steps: [], rounds }
  const gaps = nums.map((n, i) => tidy(src.slice(n.end, nums[i + 1]?.start ?? src.length)))
  const before = [tidy(src.slice(0, nums[0].start)), ...nums.slice(1).map((n, i) => tidy(src.slice(nums[i].end, n.start)))]
  // names after the durations unless the text starts with a name and ends on a number
  const after = !(before[0] && !gaps.at(-1))
  const steps = nums.map((n, i) => {
    const name = after ? gaps[i] : before[i]
    if (n.reps != null) return { name: name || '', reps: n.reps }
    return { name: name || '', seconds: n.seconds, ...(REST.test(name) ? { rest: true } : {}) }
  }).filter(s => s.seconds > 0 || s.reps > 0)
  return { steps, rounds }
}

/** A step's name in the UI language: imported steps may carry an English `name`, a Spanish `es`, or one of them. */
export const stepName = (s, lang) => (lang === 'es' ? s.es || s.name : s.name || s.es) || ''
/** True for a step done by count ("50 reps"): no countdown, the person taps to go on. */
export const byReps = s => !!s && !s.seconds && s.reps > 0

/** Steps back as editable text, one per line, in the UI language. */
export const stepsText = (steps, lang = 'en') => steps.map(s => (byReps(s) ? `${s.reps} reps ${stepName(s, lang)}`
  : `${s.seconds} s ${s.rest ? stepName(s, lang) || (lang === 'es' ? 'descanso' : 'rest') : stepName(s, lang)}`)).join('\n')

const fold = s => String(s ?? '').trim().normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
/**
 * Steps parsed from edited text keep the other-language name of the step they were before, so an
 * imported routine edited in Spanish still shows its English names in English.
 */
export function keepNames(parsed, before = []) {
  return parsed.map(s => {
    if (s.rest) return s
    const was = before.find(b => !b.rest && [b.name, b.es].some(n => n && fold(n) === fold(s.name)))
    return was ? { ...s, name: was.name || s.name, ...(was.es ? { es: was.es } : {}) } : s
  })
}

/** Every step in run order: an optional get-ready, the steps × rounds, a rest between rounds. */
export function schedule({ steps, rounds = 1, restBetween = 0, prep = 5 }) {
  const out = []
  if (prep > 0) out.push({ name: '', seconds: prep, prep: true, round: 1 })
  for (let r = 1; r <= Math.max(1, rounds); r++) {
    steps.forEach(s => out.push({ ...s, round: r }))
    if (restBetween > 0 && r < rounds) out.push({ name: '', seconds: restBetween, rest: true, between: true, round: r })
  }
  return out
}

export const totalSeconds = plan => plan.reduce((a, s) => a + (s.seconds || 0), 0)

/**
 * Where a run is at running time `ms`. A run remembers the step it is on (`index`) and the running
 * time that step began (`stepAt`); timed steps follow one another by themselves, a step by reps
 * waits for `goTo`. Returns the step, ms left in it (null on a reps step), ms spent in it, and done.
 */
export function position(run, plan, ms) {
  let index = run.index ?? 0, stepAt = run.stepAt ?? 0
  while (index < plan.length && !byReps(plan[index]) && ms - stepAt >= plan[index].seconds * 1000) {
    stepAt += plan[index].seconds * 1000
    index++
  }
  if (index >= plan.length) return { index: plan.length - 1, stepAt, left: 0, spent: 0, done: true }
  const s = plan[index]
  return { index, stepAt, left: byReps(s) ? null : stepAt + s.seconds * 1000 - ms, spent: ms - stepAt, done: false }
}

/** Running time of a run { start, pausedAt, pausedMs } at `now`. */
export const runMs = (run, now = Date.now()) => (run ? (run.pausedAt ?? now) - run.start - (run.pausedMs ?? 0) : 0)
export const pause = (run, now = Date.now()) => (run.pausedAt ? run : { ...run, pausedAt: now })
export const resume = (run, now = Date.now()) => (run.pausedAt ? { ...run, pausedAt: null, pausedMs: (run.pausedMs ?? 0) + now - run.pausedAt } : run)
/** Go to step `index` now (skip, or "done" on a reps step); past the last step the run is done. */
export const goTo = (run, index, now = Date.now()) => ({ ...run, index, stepAt: runMs(run, now) })

/** True while an interval run is on screen and not finished: App keeps the screen on for it. */
export const intervalRunning = writable(false)

/** Short beeps through Web Audio; created on the Start tap, as iOS only allows sound after a gesture. */
export function beeper() {
  let ctx = null
  try { ctx = new (window.AudioContext || window.webkitAudioContext)() } catch {}
  return (freq = 880, ms = 120) => {
    if (!ctx) return
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
    const o = ctx.createOscillator(), g = ctx.createGain()
    o.frequency.value = freq
    g.gain.setValueAtTime(0.0001, ctx.currentTime)
    g.gain.exponentialRampToValueAtTime(0.4, ctx.currentTime + 0.01)
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + ms / 1000)
    o.connect(g).connect(ctx.destination)
    o.start()
    o.stop(ctx.currentTime + ms / 1000 + 0.02)
  }
}
