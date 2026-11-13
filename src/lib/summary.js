import { duration, hhmm, dateKey } from './time.js'
import { activityLabel } from './activity.js'
import { nameById } from './names.js'

/**
 * A timed session's training time: its own duration plus the minutes of activities bundled into it,
 * i.e. its activities logged outside its start..end (a morning run joined to the evening gym).
 * Activities logged during the session are already inside its duration. Untimed: null.
 * Returns { ms, sessionMs, extra: [log, ...] }.
 */
export function trainingTime(session, activityLogs = []) {
  if (session.untimed || !session.end) return { ms: null, sessionMs: null, extra: [] }
  const sessionMs = session.end - session.start
  const extra = activityLogs.filter(l => l.sessionId === session.id && (l.ts < session.start || l.ts > session.end) && l.minutes)
  return { ms: sessionMs + extra.reduce((a, l) => a + l.minutes * 60000, 0), sessionMs, extra }
}

/** What one logged set amounts to, in the exercise's own unit. */
export const setLabel = s =>
  `${s.seconds != null ? `${s.seconds}s` : s.reps}${s.kg != null ? ` @${s.kg}kg` : ''}`

// the whole body hangs or is held up by the arms: pull-ups, chin-ups and dips, not bench dips
const FULL_BODY = /\b(pull|chin)[\s-]?ups?\b|\bdominadas?\b|\bdips\b|\bfondos\b/i
const PARTIAL = /\bbench\b|\bbanco\b/i
/** True when the exercise's name says the whole body is lifted (pull-ups, chin-ups, dips). */
export const fullBodyByName = name => FULL_BODY.test(name ?? '') && !PARTIAL.test(name ?? '')
/**
 * Whether a bodyweight set of this exercise counts the body weight in the kg totals: only where the
 * whole body is lifted against gravity (pull-ups, chin-ups, dips). Push-ups, crunches, squats and the
 * like move part of it, so they count no kg. The exercise's own `bodyLoad` (set in its form) wins.
 */
export const countsBodyweight = exercise => (typeof exercise?.bodyLoad === 'boolean' ? exercise.bodyLoad
  : !!exercise && [exercise.name, exercise.names?.es].some(fullBodyByName))

/** The weight a set moved: its kg, or the body weight stamped on a bodyweight set (`bw`) when the exercise lifts the whole body. */
export const loadOf = (s, exercise) => s.kg ?? (s.bw != null && countsBodyweight(exercise) ? s.bw : null)

/**
 * How many times one rep lifts the weight: stamped on the set when logged (`lifts`), else the
 * exercise's current setting (sets logged before it had one), else once. A 3-phase curl is 3.
 */
export const liftsOf = (s, exercise) => s.lifts ?? exercise?.lifts ?? 1

/** A "per side" exercise is logged as the reps of one side: both sides lifted the load, so its kg count twice. */
export const sidesOf = exercise => (exercise?.perSide ? 2 : 1)

/** One set's kg: load × reps × lifts per rep × sides; 0 for timed sets or when no load is known. */
export const setVolume = (s, exercise) => (loadOf(s, exercise) != null && s.reps != null ? loadOf(s, exercise) * s.reps * liftsOf(s, exercise) * sidesOf(exercise) : 0)

/** kg over the sets; `exercisesById` supplies the lifts per rep for sets logged before it was stamped. */
export const volume = (sets, exercisesById = {}) => sets.reduce((a, s) => a + setVolume(s, exercisesById[s.exerciseId]), 0)

/**
 * The small text kept with each session once it is stopped.
 * `L` holds the localized words so the summary is written in the UI language of the moment.
 */
const totalPart = (session, logs, L) => {
  const t = trainingTime({ ...session, end: session.end ?? Date.now() }, logs)
  return t.extra.length ? ` · ${L.totalTime ?? 'total'} ${duration(t.ms)}` : ''
}

/** Sets grouped by exercise in the order each was first done: [[exerciseId, sets], ...]. */
const byExercise = sets => {
  const order = []
  const byEx = new Map()
  for (const s of [...sets].sort((a, b) => a.ts - b.ts)) {
    if (!byEx.has(s.exerciseId)) { byEx.set(s.exerciseId, []); order.push(s.exerciseId) }
    byEx.get(s.exerciseId).push(s)
  }
  return order.map(id => [id, byEx.get(id)])
}

/**
 * `partnerSets`: the training partner's sets of the same session, written as a block of their own
 * after the user's lines, headed with the partner's name (`L.partner`).
 */
export function buildSummary({ session, sets, rests, exercisesById, L, activityLogs = [], activitiesById = {}, partnerSets = [] }) {
  const end = session.end ?? Date.now()
  const grouped = byExercise(sets)
  const order = grouped.map(([id]) => id)
  const byEx = new Map(grouped)
  const done = rests.filter(r => r.end)
  const restMs = done.map(r => r.end - r.start)
  const total = restMs.reduce((a, b) => a + b, 0)
  const vol = volume(sets, exercisesById)

  const lines = [
    session.untimed
      ? `${dateKey(session.start)} · ${L.untimed}`
      : `${dateKey(session.start)} ${hhmm(session.start)} → ${hhmm(end)} · ${duration(end - session.start)}${session.auto ? ` (${L.autoClosed})` : ''}${totalPart(session, activityLogs, L)}`,
    [`${sets.length} ${L.sets}`, `${order.length} ${L.exercises}`, activityLogs.length ? `${activityLogs.length} ${L.activities}` : null, vol ? `${Math.round(vol)} kg ${L.volume}` : null].filter(Boolean).join(' · '),
  ]
  if (done.length)
    lines.push(`${L.rest}: ${done.length}× · ${duration(total)} ${L.total} · ${L.avg} ${duration(total / done.length)} · ${L.longest} ${duration(Math.max(...restMs))}`)
  else if (session.stats?.rests) { // rebuilt later (e.g. bundling): the rest rows are gone, their stats are not
    const { rests: n, restMs: ms, restLongest } = session.stats
    lines.push(`${L.rest}: ${n}× · ${duration(ms)} ${L.total} · ${L.avg} ${duration(ms / n)}${restLongest ? ` · ${L.longest} ${duration(restLongest)}` : ''}`)
  }
  for (const id of order) {
    const list = byEx.get(id)
    lines.push(`${nameById(exercisesById, id, L.lang)}: ${list.map(setLabel).join(', ')}`)
  }
  for (const a of [...activityLogs].sort((x, y) => x.ts - y.ts))
    lines.push(`${nameById(activitiesById, a.activityId, L.lang)}: ${activityLabel(a)}${a.notes ? ` (${a.notes})` : ''}`)
  if (partnerSets.length) {
    const theirs = byExercise(partnerSets)
    const pv = volume(partnerSets, exercisesById)
    lines.push(`— ${L.partner ?? 'Partner'} —`)
    lines.push([`${partnerSets.length} ${L.sets}`, `${theirs.length} ${L.exercises}`, pv ? `${Math.round(pv)} kg ${L.volume}` : null].filter(Boolean).join(' · '))
    for (const [id, list] of theirs) lines.push(`${nameById(exercisesById, id, L.lang)}: ${list.map(setLabel).join(', ')}`)
  }
  return lines.join('\n')
}
