/**
 * Interval routines as JSON files: imported one by one (or a whole library at once), kept on the
 * phone as a small library, edited there and exported back. The format, `sets/intervals`:
 *
 *   { "format": "sets/intervals", "version": 1, "name": "Core 1", "names": { "es": "Core 1" },
 *     "link": "https://…", "notes": "…", "prep": 5, "rounds": 3, "restBetween": 60,
 *     "steps": [ { "exercise": "Mountain Climbers", "es": "Escaladores", "seconds": 30 },
 *                { "rest": 60 },
 *                { "exercise": "Crunches", "repeats": 50 } ] }
 *
 * A step names its exercise in English (`exercise`), Spanish (`es`) or both; either one is matched
 * against the exercise library, ignoring case and accents. Durations are always `seconds`; a step
 * with `repeats` and no seconds is done by count, and the timer waits for a tap.
 */

export const ROUTINE_FORMAT = 'sets/intervals'

const str = v => (v == null ? '' : String(v).trim())
const fold = s => str(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const num = v => (v === '' || v == null || v === true || !Number.isFinite(+v) ? null : +v)
const whole = (v, min, fallback) => { const n = num(v); return n == null ? fallback : Math.max(min, Math.round(n)) }

/** JSON as people (and assistants) write it by hand: a trailing comma before } or ] is forgiven. */
export function parseLoose(text) {
  const src = String(text ?? '').replace(/^﻿/, '')
  try { return JSON.parse(src) } catch (err) {
    try { return JSON.parse(src.replace(/,(\s*[}\]])/g, '$1')) } catch { throw err }
  }
}

/** One step from the file, or null when it is neither a rest nor has a duration or a count. */
function step(raw, known) {
  if (!raw || typeof raw !== 'object') return null
  if (raw.rest != null && raw.rest !== false) {
    const seconds = whole(raw.rest === true ? raw.seconds : raw.rest, 0, 0)
    const name = str(raw.exercise ?? raw.name), es = str(raw.es)
    return seconds > 0 ? { name, ...(es ? { es } : {}), seconds, rest: true } : null
  }
  let name = str(raw.exercise ?? raw.name), es = str(raw.es ?? raw.names?.es)
  if (!name && !es) return null
  const ex = known.find(e => [name, es].some(n => n && (fold(e.name) === fold(n) || fold(e.names?.es) === fold(n))))
  if (ex) { name = ex.name; es = ex.names?.es && ex.names.es !== ex.name ? ex.names.es : '' }
  const seconds = whole(raw.seconds, 0, 0), reps = whole(raw.repeats ?? raw.reps, 0, 0)
  if (!seconds && !reps) return null
  const note = str(raw.note)
  return { name: name || es, ...(es && es !== name ? { es } : {}), ...(seconds ? { seconds } : {}), ...(reps ? { reps } : {}), ...(note ? { note } : {}) }
}

/** A routine from the file, ready to store (no id). Throws a translatable message when it is not one. */
export function normalizeRoutine(raw, known = []) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('routineNotJson')
  if (raw.format && raw.format !== ROUTINE_FORMAT) throw new Error('routineFormat')
  if (!Array.isArray(raw.steps)) throw new Error('routineNoSteps')
  const steps = raw.steps.map(s => step(s, known)).filter(Boolean)
  if (!steps.some(s => !s.rest)) throw new Error('routineNoSteps')
  const es = str(raw.names?.es), link = str(raw.link), notes = str(raw.notes)
  const name = str(raw.name) || es || 'Intervals'
  return {
    name, ...(es && es !== name ? { names: { es } } : {}), ...(link ? { link } : {}), ...(notes ? { notes } : {}),
    prep: whole(raw.prep, 0, 5), rounds: whole(raw.rounds, 1, 1), restBetween: whole(raw.restBetween, 0, 0), steps,
  }
}

/** Every routine in a file: one routine, a list of them, or an exported library { routines: [...] }. */
export function readRoutines(json, known = []) {
  const list = Array.isArray(json) ? json : Array.isArray(json?.routines) ? json.routines : [json]
  if (json?.format && json.format !== ROUTINE_FORMAT) throw new Error('routineFormat')
  if (!list.length) throw new Error('routineNoSteps')
  return list.map(r => normalizeRoutine(r, known))
}

const stepOut = s => (s.rest ? { rest: s.seconds, ...(s.name ? { exercise: s.name } : {}), ...(s.es ? { es: s.es } : {}) }
  : { exercise: s.name, ...(s.es ? { es: s.es } : {}), ...(s.seconds ? { seconds: s.seconds } : {}), ...(s.reps ? { repeats: s.reps } : {}), ...(s.note ? { note: s.note } : {}) })

/** A stored routine as a file that imports back as itself. */
export const exportRoutine = r => ({
  format: ROUTINE_FORMAT, version: 1, name: r.name, ...(r.names?.es ? { names: { es: r.names.es } } : {}),
  ...(r.link ? { link: r.link } : {}), ...(r.notes ? { notes: r.notes } : {}),
  prep: r.prep ?? 5, rounds: r.rounds ?? 1, restBetween: r.restBetween ?? 0, steps: r.steps.map(stepOut),
})

/** The whole library in one file. */
export const exportRoutines = list => ({ format: ROUTINE_FORMAT, version: 1, routines: list.map(exportRoutine).map(({ format, version, ...r }) => r) })

/** A blank routine to hand to an assistant, with the exercise names on this phone. */
export function routineTemplate(library = []) {
  return {
    _instructions: [
      'Fill in this interval routine (Tabata, HIIT, circuit) for the Sets app (aelena.com/sets) from what I tell you, and return only the JSON, same structure.',
      'Keep "format" and "version". "names.es" (Spanish name), "link" (a post or video it comes from) and "notes" are optional.',
      '"prep" is the get-ready countdown in seconds, "rounds" how many times the steps repeat, "restBetween" the rest in seconds between rounds.',
      'Each step: "exercise" (English name) and/or "es" (Spanish name), and "seconds" for a timed step or "repeats" for a step done by count. A rest anywhere is { "rest": 60 } (seconds).',
      'Use the exact names in "library" whenever the exercise is there. Leave "library" out of your answer.',
    ],
    format: ROUTINE_FORMAT,
    version: 1,
    name: '',
    names: { es: '' },
    link: '',
    notes: '',
    prep: 5,
    rounds: 3,
    restBetween: 60,
    steps: [
      { exercise: 'Mountain Climbers', es: 'Escaladores', seconds: 30 },
      { exercise: 'Burpees', seconds: 30 },
      { rest: 30 },
      { exercise: 'Crunches', es: 'Abdominales (crunch)', repeats: 20 },
    ],
    library: library.filter(e => !e.archived).map(e => (e.names?.es && e.names.es !== e.name ? `${e.name} · ${e.names.es}` : e.name)).sort((a, b) => a.localeCompare(b)),
  }
}
