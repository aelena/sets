import { normalizeConfig, mergeConfig, exportConfig, cleanExercise, BACKUP_FORMAT } from './config.js'
import { buildSummary, trainingTime } from './summary.js'
import { PACKS, CATALOG_MUSCLES } from './seed.js'
import { planPack, missingMuscles, missingNames, planCuration } from './packs.js'
import { ES_EXERCISES, ES_GROUPS, ES_ACTIVITIES } from './catalog.js'
import { dateKey, uid, slugify } from './time.js'
import { resolve, DEFAULT_ACTIVITIES } from './activity.js'
import { normalizePlan } from './plan.js'
import { readRoutines } from './routines.js'

export const IDLE_CLOSE_MS = 2 * 60 * 60 * 1000

/** All operations on the store, bound to one Dexie instance so tests can use their own. */
export const createRepo = (db, clock = () => Date.now()) => {
  const library = async () => ({ exercises: await db.exercises.toArray(), groups: await db.groups.orderBy('order').toArray() })

  const writeLibrary = ({ exercises, groups }) =>
    db.transaction('rw', db.exercises, db.groups, async () => {
      await db.exercises.bulkPut(exercises)
      await db.groups.clear()
      await db.groups.bulkPut(groups.map((g, i) => ({ ...g, order: i })))
    })

  const activeSession = async () =>
    (await db.sessions.orderBy('start').reverse().limit(5).toArray()).find(s => !s.end) ?? null

  const activeRest = async () => (await db.rests.orderBy('start').reverse().first()) ?? null

  /**
   * Add every built-in pack this phone has not had yet, then fill muscles where an exercise has none.
   * Add-only: whatever the user created, edited or removed stays as it is. Returns the ids applied now.
   */
  async function applyPacks(packs = PACKS) {
    return db.transaction('rw', [db.exercises, db.groups, db.meta, db.sets, db.partnerSets, db.activities], async () => {
      const applied = new Set((await db.meta.get('packs'))?.applied ?? [])
      const now = []
      for (const pack of packs.filter(p => !applied.has(p.id))) {
        const exercises = await db.exercises.toArray(), groups = await db.groups.orderBy('order').toArray()
        if (pack.kind === 'curate') {
          const setCounts = {}
          for (const m of pack.merges ?? []) setCounts[m.from] = (await db.sets.where('exerciseId').equals(m.from).count()) + (await db.partnerSets.where('exerciseId').equals(m.from).count())
          const plan = planCuration(pack, { exercises, groups, setCounts })
          for (const { id, changes } of plan.exerciseUpdates) await db.exercises.update(id, changes)
          for (const { id, changes } of plan.groupUpdates) await db.groups.update(id, changes)
          for (const { id, exerciseIds } of plan.regroup) await db.groups.update(id, { exerciseIds })
          for (const id of plan.archive) await db.exercises.update(id, { archived: true })
        } else if (pack.kind === 'activities') {
          const have = await db.activities.toArray()
          const missing = pack.activities.filter(a => !have.some(h => h.id === a.id || h.name.toLowerCase() === a.name.toLowerCase()))
          await db.activities.bulkAdd(missing)
        } else if (pack.kind === 'minSets') {
          // every live target with fewer sets than the floor goes to the floor, the user's own included
          for (const e of exercises.filter(x => !x.archived && (x.sets ?? 0) < pack.min)) await db.exercises.update(e.id, { sets: pack.min })
        } else {
          const plan = planPack(pack, { exercises, groups })
          const { addExercises, addGroups, append } = plan
          await db.exercises.bulkAdd(addExercises)
          await db.groups.bulkAdd(addGroups)
          if (append) await db.groups.update(append.id, { exerciseIds: append.exerciseIds })
          for (const { id, order } of plan.shift ?? []) await db.groups.update(id, { order })
        }
        applied.add(pack.id)
        now.push(pack.id)
      }
      // fill-only: muscles and Spanish names where missing, never replacing what is there
      for (const { id, muscles } of missingMuscles(await db.exercises.toArray(), CATALOG_MUSCLES)) await db.exercises.update(id, { muscles })
      for (const { id, names } of missingNames(await db.exercises.toArray(), ES_EXERCISES)) await db.exercises.update(id, { names })
      for (const { id, names } of missingNames(await db.groups.toArray(), ES_GROUPS)) await db.groups.update(id, { names })
      for (const { id, names } of missingNames(await db.activities.toArray(), ES_ACTIVITIES)) await db.activities.update(id, { names })
      await db.meta.put({ key: 'packs', applied: [...applied] })
      return now
    })
  }
  const seedIfEmpty = async () => (await applyPacks()).includes('base-1')

  /** Whose sets: the user's (`by` empty or 'me') or the training partner's ('partner'), each in their own table. */
  const setsOf = by => (by === 'partner' ? db.partnerSets : db.sets)
  /** A bodyweight set (no kg) carries the body weight known at the time, so its volume stays what it was. */
  const stamp = (kg, bw) => (kg == null && bw > 0 ? { bw } : {})

  /** `lifts`: the exercise's lifts per rep at the time (3 for a 3-phase curl), stamped when above one. */
  async function logSet({ exerciseId, groupId = null, reps = null, seconds = null, kg = null, bw = null, lifts = null, by = 'me' }) {
    const ts = clock()
    const session = await activeSession()
    return setsOf(by).add({ ts, date: dateKey(ts), exerciseId, groupId, sessionId: session?.id ?? null, reps, seconds, kg, ...stamp(kg, bw), ...(lifts > 1 ? { lifts } : {}) })
  }

  /** `bw` in the patch is only kept on a bodyweight set; with kg it is dropped. */
  const updateSet = (id, { bw, ...patch }, by = 'me') => setsOf(by).update(id, 'kg' in patch ? { ...patch, bw: stamp(patch.kg, bw).bw } : patch)
  const deleteSet = (id, by = 'me') => setsOf(by).delete(id)
  const restoreSet = (row, by = 'me') => setsOf(by).put(row)

  /** The partner's sets of one session, oldest first. */
  const partnerSetsOf = sessionId => db.partnerSets.where('sessionId').equals(sessionId).sortBy('ts')

  /** A session with partner sets keeps the partner's name of the time, for its recap and summary later on. */
  const partnerOf = (partnerSets, L) => (partnerSets.length ? { partner: { name: L.partner ?? 'Partner' } } : {})

  async function startSession() {
    const open = await activeSession()
    if (open) return open
    const session = { id: uid(), start: clock(), end: null, auto: false, summary: '' }
    await db.sessions.add(session)
    return session
  }

  async function stopSession(L, { end = clock(), auto = false } = {}) {
    const session = await activeSession()
    if (!session) return null
    const rest = await activeRest()
    if (rest && !rest.end) await db.rests.update(rest.id, { end: Math.min(end, clock()) })
    const [sets, rests, exercises, activityLogs, activities, partnerSets] = await Promise.all([
      db.sets.where('sessionId').equals(session.id).toArray(),
      db.rests.where('sessionId').equals(session.id).toArray(),
      db.exercises.toArray(),
      db.activityLogs.where('sessionId').equals(session.id).toArray(),
      db.activities.toArray(),
      partnerSetsOf(session.id),
    ])
    const done = rests.filter(r => r.end)
    // rests are dropped below; their count and time survive here for the recap image
    const closed = { ...session, end, auto, stats: { rests: done.length, restMs: done.reduce((a, r) => a + r.end - r.start, 0), restLongest: Math.max(0, ...done.map(r => r.end - r.start)) }, ...partnerOf(partnerSets, L) }
    closed.summary = buildSummary({
      session: closed, sets, rests, L, activityLogs, partnerSets,
      exercisesById: Object.fromEntries(exercises.map(e => [e.id, e])),
      activitiesById: Object.fromEntries(activities.map(a => [a.id, a])),
    })
    await db.transaction('rw', db.sessions, db.rests, async () => {
      await db.sessions.put(closed)
      await db.rests.where('sessionId').equals(session.id).delete()
    })
    return closed
  }

  /** Sets, activities and notes logged outside any session: what "Complete" files into its day's untimed session. */
  async function pendingAdHoc() {
    const loose = t => t.filter(r => !r.sessionId).toArray()
    const [sets, activityLogs, notes, partnerSets] = await Promise.all([loose(db.sets), loose(db.activityLogs), loose(db.notes), loose(db.partnerSets)])
    return { sets, activityLogs, notes, partnerSets, days: [...new Set([...sets, ...activityLogs, ...partnerSets].map(r => r.date))].sort() }
  }

  /**
   * Untimed sessions are one per day and live alongside any timed session that day. Each loose
   * row joins the untimed session of its own day (created when missing, extended when there is
   * one already), whose summary is then rebuilt from everything in it. Rows are only linked,
   * never copied or changed otherwise. Returns the sessions touched, oldest day first.
   */
  async function completeAdHoc(L, { before } = {}) {
    const pending = await pendingAdHoc()
    const { sets, activityLogs, notes, partnerSets } = pending
    const days = before ? pending.days.filter(d => d < before) : pending.days
    if (!days.length) return []
    const [exercises, activities, sessions] = await Promise.all([db.exercises.toArray(), db.activities.toArray(), db.sessions.toArray()])
    const exercisesById = Object.fromEntries(exercises.map(e => [e.id, e]))
    const activitiesById = Object.fromEntries(activities.map(a => [a.id, a]))
    const touched = []
    await db.transaction('rw', db.sessions, db.sets, db.activityLogs, db.notes, db.partnerSets, async () => {
      for (const day of days) {
        let session = sessions.find(x => x.untimed && dateKey(x.start) === day)
        if (!session) {
          session = { id: uid(), start: null, end: null, auto: false, untimed: true, stats: { rests: 0, restMs: 0 } }
          await db.sessions.add(session)
        }
        const link = (t, rows) => Promise.all(rows.filter(r => r.date === day).map(r => t.update(r.id, { sessionId: session.id })))
        await link(db.sets, sets)
        await link(db.activityLogs, activityLogs)
        await link(db.notes, notes)
        await link(db.partnerSets, partnerSets)
        const [mySets, myLogs, theirSets] = await Promise.all([
          db.sets.where('sessionId').equals(session.id).toArray(), db.activityLogs.where('sessionId').equals(session.id).toArray(),
          partnerSetsOf(session.id),
        ])
        const ts = [...mySets, ...myLogs, ...theirSets].map(r => r.ts)
        const updated = { ...session, start: Math.min(...ts), end: Math.max(...ts), ...partnerOf(theirSets, L) }
        updated.summary = buildSummary({ session: updated, sets: mySets, rests: [], L, activityLogs: myLogs, exercisesById, activitiesById, partnerSets: theirSets })
        await db.sessions.put(updated)
        touched.push(updated)
      }
    })
    return touched
  }

  /**
   * Once per phone (meta 'summaries-2'): timed sessions with bundled activities get their stored
   * summary rebuilt, so it shows the total training time. Nothing else in them changes.
   */
  async function refreshSummaries(L) {
    if (await db.meta.get('summaries-2')) return 0
    const [sessions, logs, sets, exercises, activities] = await Promise.all([
      db.sessions.toArray(), db.activityLogs.toArray(), db.sets.toArray(), db.exercises.toArray(), db.activities.toArray(),
    ])
    const exercisesById = Object.fromEntries(exercises.map(e => [e.id, e]))
    const activitiesById = Object.fromEntries(activities.map(a => [a.id, a]))
    let n = 0
    for (const s of sessions) {
      if (!trainingTime(s, logs).extra.length) continue
      const summary = buildSummary({
        session: s, sets: sets.filter(x => x.sessionId === s.id), rests: [], L,
        activityLogs: logs.filter(l => l.sessionId === s.id), exercisesById, activitiesById,
      })
      await db.sessions.update(s.id, { summary })
      n++
    }
    await db.meta.put({ key: 'summaries-2', at: clock() })
    return n
  }

  /** The title printed on a session's recap image ("Killer day"); empty removes it. */
  const setRecapTitle = (id, title) => db.sessions.update(id, { recapTitle: String(title ?? '').trim().slice(0, 60) })

  /** The latest finished timed session of a day, the one loose rows logged later that day can join. */
  async function timedSessionOn(day) {
    const all = await db.sessions.toArray()
    return all.filter(s => s.end && !s.untimed && dateKey(s.start) === day).sort((a, b) => b.start - a.start)[0] ?? null
  }

  /** Loose rows (outside any session) of the same day as a session: what could be bundled into it. */
  async function looseOnDayOf(id) {
    const session = await db.sessions.get(id)
    if (!session) return { sets: [], activityLogs: [], notes: [], partnerSets: [] }
    const day = dateKey(session.start)
    const { sets, activityLogs, notes, partnerSets } = await pendingAdHoc()
    const same = r => r.date === day
    return { sets: sets.filter(same), activityLogs: activityLogs.filter(same), notes: notes.filter(same), partnerSets: partnerSets.filter(same) }
  }

  /**
   * Bundle the day's loose rows into a finished timed session, so the day records as one: the rows
   * get linked to it and its summary is rebuilt. The session keeps its own start, end and rests.
   */
  async function bundleLoose(id, L) {
    const session = await db.sessions.get(id)
    if (!session?.end || session.untimed) return null
    const loose = await looseOnDayOf(id)
    if (!loose.sets.length && !loose.activityLogs.length && !loose.notes.length && !loose.partnerSets.length) return session
    await db.transaction('rw', db.sessions, db.sets, db.activityLogs, db.notes, db.partnerSets, async () => {
      for (const [t, rows] of [[db.sets, loose.sets], [db.activityLogs, loose.activityLogs], [db.notes, loose.notes], [db.partnerSets, loose.partnerSets]])
        await Promise.all(rows.map(r => t.update(r.id, { sessionId: id })))
    })
    const [sets, activityLogs, exercises, activities, partnerSets] = await Promise.all([
      db.sets.where('sessionId').equals(id).toArray(), db.activityLogs.where('sessionId').equals(id).toArray(),
      db.exercises.toArray(), db.activities.toArray(), partnerSetsOf(id),
    ])
    const updated = { ...session, bundled: (session.bundled ?? 0) + loose.sets.length + loose.activityLogs.length + loose.partnerSets.length, ...partnerOf(partnerSets, L) }
    updated.summary = buildSummary({
      session: updated, sets, rests: [], L, activityLogs, partnerSets,
      exercisesById: Object.fromEntries(exercises.map(e => [e.id, e])),
      activitiesById: Object.fromEntries(activities.map(a => [a.id, a])),
    })
    await db.sessions.put(updated)
    return updated
  }

  /** A session left running is closed at its last activity once it has been idle for two hours. */
  async function autoCloseStale(L, idle = IDLE_CLOSE_MS) {
    const session = await activeSession()
    if (!session) return null
    const lastSet = await db.sets.where('sessionId').equals(session.id).reverse().sortBy('ts').then(a => a[0])
    const lastRest = await activeRest()
    const lastActivity = await db.activityLogs.where('sessionId').equals(session.id).reverse().sortBy('ts').then(a => a[0])
    const lastPartner = await db.partnerSets.where('sessionId').equals(session.id).reverse().sortBy('ts').then(a => a[0])
    const last = Math.max(session.start, lastSet?.ts ?? 0, lastActivity?.ts ?? 0, lastPartner?.ts ?? 0, lastRest?.end ?? lastRest?.start ?? 0)
    if (clock() - last < idle) return null
    return stopSession(L, { end: last, auto: true })
  }

  async function startRest() {
    const open = await activeRest()
    if (open && !open.end) return open
    const session = await activeSession()
    const rest = { sessionId: session?.id ?? null, start: clock(), end: null }
    rest.id = await db.rests.add(rest)
    return rest
  }

  /** Returns the rest just ended. Outside a session it is not kept at all. */
  async function stopRest() {
    const rest = await activeRest()
    if (!rest || rest.end) return null
    const done = { ...rest, end: clock() }
    if (done.sessionId) await db.rests.put(done)
    else await db.rests.delete(rest.id)
    return done
  }

  async function addNote(text) {
    const ts = clock()
    const session = await activeSession()
    return db.notes.add({ ts, date: dateKey(ts), sessionId: session?.id ?? null, text: text.trim() })
  }
  /** "How did it go?" after a session: a note of that session, dated on its day, flagged as written after it. */
  async function addSessionNote(sessionId, text) {
    const session = await db.sessions.get(sessionId)
    if (!session || !text?.trim()) return null
    const ts = clock()
    return db.notes.add({ ts, date: dateKey(session.start ?? ts), sessionId, text: text.trim(), after: true })
  }
  const updateNote = (id, text) => db.notes.update(id, { text: text.trim() })
  const deleteNote = id => db.notes.delete(id)

  /** An activity by name: the existing one (case-insensitive, un-archived if needed) or a new one. */
  async function ensureActivity(name) {
    const clean = name.trim()
    const all = await db.activities.toArray()
    const hit = all.find(a => a.name.toLowerCase() === clean.toLowerCase())
    if (hit) { if (hit.archived) await db.activities.update(hit.id, { archived: false }); return { ...hit, archived: false } }
    const taken = new Set(all.map(a => a.id))
    let id = slugify(clean), n = 2
    while (taken.has(id)) id = `${slugify(clean)}-${n++}`
    const activity = { id, name: clean, archived: false }
    await db.activities.add(activity)
    return activity
  }

  /** Any two of minutes / km / pace; the third is derived. Returns the new log's id, or null when nothing was measured. */
  async function logActivity({ activityId, minutes, km, pace, notes = '', short = false }) {
    const values = resolve({ minutes, km, pace })
    if (values.minutes == null && values.km == null) return null
    const ts = clock()
    const session = await activeSession()
    return db.activityLogs.add({ ts, date: dateKey(ts), activityId, sessionId: session?.id ?? null, ...values, notes: notes.trim(), ...(short ? { short: true } : {}) })
  }
  /**
   * A run recorded elsewhere (parseGpx of a file from the watch or the running app), logged at its
   * own start time and date, so it lands on the right day. Loose (no session): the day's timed
   * session can take it in with bundleLoose, Complete files it into the day's untimed one.
   * A route without times is logged now, like a hand-typed activity. Throws 'gpxDuplicate' when
   * the same run (same activity, same start) is already in.
   */
  async function importGpx(run, { activityId, notes = '' }) {
    const ts = run.start ?? clock()
    if (run.start != null && await db.activityLogs.where('ts').equals(ts).filter(l => l.activityId === activityId && !!l.gpx).count())
      throw new Error('gpxDuplicate')
    const session = run.start == null ? await activeSession() : null
    const { minutes, km } = resolve({ minutes: run.minutes, km: run.km })
    return db.activityLogs.add({
      ts, date: dateKey(ts), activityId, sessionId: session?.id ?? null, minutes, km, notes: notes.trim(),
      gpx: { name: run.name ?? '', elapsed: run.elapsedMinutes ?? null, ascent: run.ascent ?? 0, track: run.track ?? [], points: run.points ?? 0 },
    })
  }
  const updateActivityLog = (id, { minutes, km, pace, notes = '' }) => db.activityLogs.update(id, { ...resolve({ minutes, km, pace }), notes: notes.trim() })
  const deleteActivityLog = id => db.activityLogs.delete(id)
  const restoreActivityLog = row => db.activityLogs.put(row)
  const renameActivity = async (id, name, es) => {
    if (!name?.trim()) return
    const a = await db.activities.get(id)
    await db.activities.update(id, { name: name.trim(), ...(es === undefined ? {} : { names: { ...a?.names, es: es.trim() } }) })
  }

  /** Like exercises: archived when it has history, deleted otherwise. */
  async function deleteActivity(id) {
    const used = await db.activityLogs.where('activityId').equals(id).count()
    return used ? db.activities.update(id, { archived: true }) : db.activities.delete(id)
  }

  /**
   * A plan file in, started on `start` (default today) under `name` (default the file's): exercises
   * it names that the phone lacks are added to the library (in no group), and it becomes the active
   * plan. The id follows the name, so importing a refined version under the same name replaces it;
   * every other plan stays stored, inactive, ready to start again. Returns { plan, created, warnings }.
   */
  async function importPlan(json, { start, name } = {}) {
    const known = await db.exercises.toArray()
    const today = dateKey(clock())
    const { plan, created, warnings } = normalizePlan(json, known, today)
    const renamed = name?.trim() && name.trim() !== plan.name
    const row = {
      ...plan, start: start || today, active: true, imported: clock(),
      ...(renamed ? { name: name.trim(), id: slugify(name.trim()), names: undefined } : {}),
    }
    if (renamed) delete row.names
    await db.transaction('rw', db.exercises, db.plans, async () => {
      if (created.length) await db.exercises.bulkAdd(created)
      await db.plans.toCollection().modify({ active: false })
      await db.plans.put(row)
    })
    return { plan: row, created, warnings: warnings.filter(w => !w.startsWith('no start date')) }
  }
  const activePlan = async () => (await db.plans.toArray()).find(p => p.active) ?? null
  /** Rename a plan and/or move its start date; a new name drops the file's Spanish name, which would hide it. */
  async function updatePlan(id, { name, start, ...patch } = {}) {
    const p = await db.plans.get(id)
    if (!p) return
    const next = { ...p, ...patch, ...(start ? { start } : {}) }
    if (name?.trim() && name.trim() !== p.name) { next.name = name.trim(); delete next.names }
    await db.plans.put(next)
  }
  /** A stored plan started again (or the active one restarted): new start date, optionally a new name. */
  async function startPlan(id, { start, name } = {}) {
    await db.transaction('rw', db.plans, async () => {
      await db.plans.toCollection().modify({ active: false })
      await updatePlan(id, { start: start || dateKey(clock()), name, active: true })
    })
  }
  /** Stop the active plan: kept, inactive, to start again later. */
  const stopPlan = id => db.plans.update(id, { active: false })
  const deletePlan = id => db.plans.delete(id)
  /** The user's own sets between two dates, as date → Set of exercise ids: what plan days are judged by. */
  async function loggedByDate(from, to) {
    const rows = await db.sets.where('date').between(from, to, true, true).toArray()
    const out = new Map()
    for (const s of rows) (out.get(s.date) ?? out.set(s.date, new Set()).get(s.date)).add(s.exerciseId)
    return out
  }

  const saveRoutine = async r => {
    const row = { ...r, id: r.id ?? uid(), name: String(r.name ?? '').trim() || 'Intervals' }
    await db.routines.put(row)
    return row
  }
  const deleteRoutine = id => db.routines.delete(id)
  /**
   * Routines from a `sets/intervals` file into the library: a new name is added, a name already
   * there (case and accents aside) replaces that routine, so a routine fixed outside the app and
   * imported again does not end up twice.
   */
  async function importRoutines(json) {
    const known = await db.exercises.toArray()
    const incoming = readRoutines(json, known)
    const have = await db.routines.toArray()
    const key = s => String(s ?? '').trim().normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    let added = 0, updated = 0
    const rows = incoming.map(r => {
      const same = have.find(h => key(h.name) === key(r.name))
      same ? updated++ : added++
      return { ...r, id: same?.id ?? uid(), imported: clock() }
    })
    await db.routines.bulkPut(rows)
    return { added, updated, routines: rows }
  }
  /** A copy to make a variant from, "Core 1 (copy)". */
  async function duplicateRoutine(id, suffix = 'copy') {
    const r = await db.routines.get(id)
    if (!r) return null
    const row = { ...r, id: uid(), name: `${r.name} (${suffix})`, ...(r.names?.es ? { names: { ...r.names, es: `${r.names.es} (${suffix})` } } : {}) }
    delete row.imported
    await db.routines.add(row)
    return row
  }
  /** A finished interval run, logged as the Intervals activity with the routine's name as its note. */
  async function logIntervals({ name, seconds }) {
    const have = await db.activities.get('intervals')
    if (!have) await db.activities.add({ id: 'intervals', name: 'Intervals', names: { es: 'Intervalos' }, archived: false })
    else if (have.archived) await db.activities.update('intervals', { archived: false })
    return logActivity({ activityId: 'intervals', minutes: Math.round((seconds / 60) * 10) / 10, notes: name ?? '' })
  }

  async function saveExercise(raw) {
    const known = await db.exercises.toArray()
    const taken = new Set(known.map(e => e.id))
    let id = raw.id
    if (!id) { id = slugify(raw.name); let n = 2; while (taken.has(id)) id = `${slugify(raw.name)}-${n++}` }
    const ex = cleanExercise({ ...raw, archived: false }, id)
    await db.exercises.put(ex)
    return ex
  }

  /** Exercises with history are archived so old sets keep their name; unused ones go. */
  async function deleteExercise(id) {
    await db.transaction('rw', db.exercises, db.groups, db.sets, db.partnerSets, async () => {
      const used = (await db.sets.where('exerciseId').equals(id).count()) + (await db.partnerSets.where('exerciseId').equals(id).count())
      if (used) await db.exercises.update(id, { archived: true })
      else await db.exercises.delete(id)
      await db.groups.toCollection().modify(g => { g.exerciseIds = g.exerciseIds.filter(x => x !== id) })
    })
  }

  async function saveGroup(group) {
    const groups = await db.groups.orderBy('order').toArray()
    const id = group.id ?? (() => {
      const taken = new Set(groups.map(g => g.id))
      let base = slugify(group.name), x = base, n = 2
      while (taken.has(x)) x = `${base}-${n++}`
      return x
    })()
    const order = group.order ?? groups.find(g => g.id === id)?.order ?? groups.length
    const saved = { exerciseIds: [], ...group, id, order }
    await db.groups.put(saved)
    return saved
  }

  const deleteGroup = id => db.groups.delete(id)

  async function moveGroup(id, delta) {
    const groups = await db.groups.orderBy('order').toArray()
    const i = groups.findIndex(g => g.id === id), j = i + delta
    if (i < 0 || j < 0 || j >= groups.length) return
    ;[groups[i], groups[j]] = [groups[j], groups[i]]
    await db.groups.bulkPut(groups.map((g, k) => ({ ...g, order: k })))
  }

  async function importConfig(json, mode = 'merge') {
    const current = await library()
    const incoming = normalizeConfig(json, current.exercises)
    await writeLibrary(mergeConfig(current, incoming, mode))
    return incoming
  }

  const configFile = async () => exportConfig(await library())

  const everything = async () => {
    const [lib, sets, sessions, notes, activities, activityLogs, partnerSets, plans, routines] = await Promise.all([
      library(), db.sets.toArray(), db.sessions.toArray(), db.notes.toArray(), db.activities.toArray(), db.activityLogs.toArray(), db.partnerSets.toArray(),
      db.plans.toArray(), db.routines.toArray(),
    ])
    const packs = (await db.meta.get('packs'))?.applied ?? []
    return { ...lib, sets, sessions, notes, activities, activityLogs, packs, ...(partnerSets.length ? { partnerSets } : {}), ...(plans.length ? { plans } : {}), ...(routines.length ? { routines } : {}) }
  }

  async function backup(settings = {}) {
    return { format: BACKUP_FORMAT, version: 2, exportedAt: new Date(clock()).toISOString(), settings, ...(await everything()) }
  }

  async function restore(json) {
    if (json?.format !== BACKUP_FORMAT) throw new Error('Not a full backup file')
    const tables = [db.exercises, db.groups, db.sets, db.sessions, db.rests, db.notes, db.activities, db.activityLogs, db.meta, db.partnerSets, db.plans, db.routines]
    await db.transaction('rw', tables, async () => {
      await Promise.all(tables.map(t => t.clear()))
      await db.exercises.bulkPut(json.exercises ?? [])
      await db.groups.bulkPut(json.groups ?? [])
      await db.sets.bulkPut(json.sets ?? [])
      await db.partnerSets.bulkPut(json.partnerSets ?? [])
      await db.sessions.bulkPut(json.sessions ?? [])
      await db.notes.bulkPut(json.notes ?? [])
      // v1 backups predate activities: keep the defaults rather than an empty list
      await db.activities.bulkPut(json.activities ?? DEFAULT_ACTIVITIES)
      await db.activityLogs.bulkPut(json.activityLogs ?? [])
      await db.plans.bulkPut(json.plans ?? [])
      await db.routines.bulkPut(json.routines ?? [])
      // the backup is the user's library as they left it: no built-in pack is re-added on top
      // backups made before packs were tracked: only the packs of that time count as applied
      await db.meta.put({ key: 'packs', applied: json.packs ?? ['base-1', 'classic-1'] })
    })
    return json.settings ?? {}
  }

  const exportData = everything

  /** One session's raw data, self-contained (names resolved), for Drive or Files. */
  async function sessionExport(id) {
    const session = await db.sessions.get(id)
    if (!session) return null
    const [sets, activityLogs, notes, exercises, activities, groups, partnerSets] = await Promise.all([
      db.sets.where('sessionId').equals(id).sortBy('ts'), db.activityLogs.where('sessionId').equals(id).sortBy('ts'),
      db.notes.where('sessionId').equals(id).sortBy('ts'), db.exercises.toArray(), db.activities.toArray(), db.groups.toArray(),
      partnerSetsOf(id),
    ])
    const name = (list, key) => Object.fromEntries(list.map(x => [x.id, x.name]))[key] ?? key
    const iso = ts => new Date(ts).toISOString()
    const setOut = s => ({ time: iso(s.ts), exerciseId: s.exerciseId, exercise: name(exercises, s.exerciseId),
      group: s.groupId ? name(groups, s.groupId) : null, reps: s.reps, seconds: s.seconds, kg: s.kg, ...(s.bw != null ? { bodyKg: s.bw } : {}) })
    return {
      format: 'sets/session', version: 1, exportedAt: iso(clock()),
      session: {
        id: session.id, start: iso(session.start), end: session.end ? iso(session.end) : null,
        minutes: session.end && !session.untimed ? Math.round((session.end - session.start) / 60000) : null, untimed: !!session.untimed,
        trainingMinutes: session.end && !session.untimed ? Math.round(trainingTime(session, activityLogs).ms / 60000) : null,
        auto: !!session.auto, stats: session.stats ?? null, summary: session.summary, title: session.recapTitle ?? '',
        ...(session.partner ? { partner: session.partner.name } : {}),
      },
      sets: sets.map(setOut),
      ...(partnerSets.length ? { partnerSets: partnerSets.map(setOut) } : {}),
      activities: activityLogs.map(l => ({ time: iso(l.ts), activity: name(activities, l.activityId), minutes: l.minutes, km: l.km, notes: l.notes,
        ...(l.gpx ? { gpx: { name: l.gpx.name, elapsedMinutes: l.gpx.elapsed, ascent: l.gpx.ascent, track: l.gpx.track } } : {}) })),
      notes: notes.map(n => ({ time: iso(n.ts), text: n.text, ...(n.after ? { after: true } : {}) })),
    }
  }

  return {
    db, library, seedIfEmpty, applyPacks, logSet, updateSet, deleteSet, restoreSet, partnerSetsOf,
    activeSession, startSession, stopSession, autoCloseStale,
    activeRest, startRest, stopRest, addNote, addSessionNote, updateNote, deleteNote,
    importPlan, activePlan, updatePlan, startPlan, stopPlan, deletePlan, loggedByDate, saveRoutine, deleteRoutine, importRoutines, duplicateRoutine, logIntervals,
    saveExercise, deleteExercise, saveGroup, deleteGroup, moveGroup,
    importConfig, configFile, backup, restore, exportData,
    setRecapTitle, refreshSummaries, sessionExport, pendingAdHoc, completeAdHoc, timedSessionOn, looseOnDayOf, bundleLoose, ensureActivity, logActivity, importGpx, updateActivityLog, deleteActivityLog, restoreActivityLog, renameActivity, deleteActivity,
  }
}
