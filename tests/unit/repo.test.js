import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach } from 'vitest'
import { createDb } from '../../src/lib/db.js'
import { createRepo, IDLE_CLOSE_MS } from '../../src/lib/repo.js'
import { setRows, activityRows } from '../../src/lib/export.js'
import { activityLabel } from '../../src/lib/activity.js'
import { recapData } from '../../src/lib/recap.js'
import { daily, metricsFor } from '../../src/lib/metrics.js'
import { countsBodyweight } from '../../src/lib/summary.js'

const L = { sets: 'sets', exercises: 'exercises', volume: 'volume', rest: 'Rest', total: 'total', avg: 'avg', longest: 'longest', autoClosed: 'auto-closed' }
let now, repo, n = 0
const at = ms => { now = ms }
const T0 = new Date(2026, 9, 16, 18, 0).getTime()
const MIN = 60_000

beforeEach(async () => {
  now = T0
  repo = createRepo(createDb(`test-${n++}`), () => now)
  await repo.seedIfEmpty()
})

describe('repo', () => {
  it('seeds once', async () => {
    expect(await repo.seedIfEmpty()).toBe(false)
    expect((await repo.library()).groups).toHaveLength(17)
  })

  it('logs ad-hoc sets with a date and no session', async () => {
    const id = await repo.logSet({ exerciseId: 'halos', groupId: 'kettlebell-supergroup', reps: 10, kg: 16 })
    const row = await repo.db.sets.get(id)
    expect(row).toMatchObject({ date: '2026-10-16', sessionId: null, reps: 10, kg: 16 })
  })

  it('a session collects its sets and rests into a summary, then drops the rests', async () => {
    const s = await repo.startSession()
    at(T0 + 1 * MIN); await repo.logSet({ exerciseId: 'halos', reps: 10, kg: 16 })
    await repo.startRest()
    at(T0 + 2.5 * MIN); await repo.stopRest()
    at(T0 + 3 * MIN); await repo.logSet({ exerciseId: 'halos', reps: 8, kg: 16 })
    at(T0 + 4 * MIN); await repo.logSet({ exerciseId: 'disc-routine', reps: 1, kg: 10 })
    at(T0 + 40 * MIN)
    const closed = await repo.stopSession(L)
    expect(closed.id).toBe(s.id)
    expect(closed.summary).toContain('18:00 → 18:40 · 40m 00s')
    expect(closed.summary).toContain('3 sets · 2 exercises · 388 kg volume') // the disc routine counts 10 lifts per rep
    expect(closed.summary).toContain('Rest: 1× · 1m 30s total')
    expect(closed.summary).toContain('Halos: 10 @16kg, 8 @16kg')
    expect(await repo.db.rests.count()).toBe(0)
    expect(await repo.activeSession()).toBeNull()
    expect((await repo.db.sessions.get(s.id)).stats).toEqual({ rests: 1, restMs: 1.5 * MIN, restLongest: 1.5 * MIN })
  })

  it('rests outside a session are not kept', async () => {
    await repo.startRest()
    at(T0 + MIN)
    const r = await repo.stopRest()
    expect(r.end - r.start).toBe(MIN)
    expect(await repo.db.rests.count()).toBe(0)
  })

  it('auto-closes a forgotten session at its last activity', async () => {
    await repo.startSession()
    at(T0 + 10 * MIN); await repo.logSet({ exerciseId: 'halos', reps: 10, kg: 16 })
    at(T0 + 10 * MIN + IDLE_CLOSE_MS - 1)
    expect(await repo.autoCloseStale(L)).toBeNull()
    at(T0 + 10 * MIN + IDLE_CLOSE_MS)
    const closed = await repo.autoCloseStale(L)
    expect(closed.end).toBe(T0 + 10 * MIN)
    expect(closed.summary).toContain('auto-closed')
  })

  it('archives exercises with history and removes them from groups', async () => {
    await repo.logSet({ exerciseId: 'halos', reps: 10, kg: 16 })
    await repo.deleteExercise('halos')
    await repo.deleteExercise('upright-row')
    expect((await repo.db.exercises.get('halos')).archived).toBe(true)
    expect(await repo.db.exercises.get('upright-row')).toBeUndefined()
    const kb = await repo.db.groups.get('kettlebell-supergroup')
    expect(kb.exerciseIds).not.toContain('halos')
    expect(kb.exerciseIds).toHaveLength(11)
  })

  it('backup restores to an identical store', async () => {
    await repo.startSession()
    await repo.logSet({ exerciseId: 'halos', reps: 10, kg: 16 })
    await repo.addNote('  felt strong  ')
    const file = await repo.backup({ userName: 'A' })
    const other = createRepo(createDb(`test-${n++}`), () => now)
    expect(await other.restore(JSON.parse(JSON.stringify(file)))).toEqual({ userName: 'A' })
    expect((await other.backup({ userName: 'A' }))).toEqual(file)
    expect((await other.db.notes.toArray())[0].text).toBe('felt strong')
  })

  it('exports flat rows with set numbers per day and exercise', async () => {
    await repo.logSet({ exerciseId: 'halos', groupId: 'kettlebell-supergroup', reps: 10, kg: 16 })
    at(T0 + MIN); await repo.logSet({ exerciseId: 'halos', groupId: 'kettlebell-supergroup', reps: 9, kg: 16 })
    at(T0 + 24 * 60 * MIN); await repo.logSet({ exerciseId: 'halos', reps: 10, kg: 20 })
    const data = await repo.exportData()
    const rows = setRows(data.sets, data)
    expect(rows.map(r => [r.date, r.set_no, r.volume_kg])).toEqual([['2026-10-16', 1, 160], ['2026-10-16', 2, 144], ['2026-10-17', 1, 200]])
    expect(rows[0]).toMatchObject({ exercise: 'Halos', group: 'Kettlebell Supergroup', time: '18:00' })
    expect(daily(data.sets).map(d => [d.date, d.volume, d.maxKg])).toEqual([['2026-10-16', 304, 16], ['2026-10-17', 200, 20]])
  })
})

describe('activities', () => {
  it('seeds the defaults on a fresh database', async () => {
    expect((await repo.db.activities.toArray()).map(a => a.name)).toEqual(['Gym Bike', 'Rowing', 'Running', 'Sprints'])
  })

  it('logs running from duration and pace, lands in the session summary and the backup', async () => {
    const s = await repo.startSession()
    at(T0 + 5 * MIN)
    const id = await repo.logActivity({ activityId: 'running', minutes: 30, pace: "6'", notes: ' easy ' })
    expect(await repo.db.activityLogs.get(id)).toMatchObject({ minutes: 30, km: 5, sessionId: s.id, date: '2026-10-16', notes: 'easy' })
    expect(await repo.logActivity({ activityId: 'running', pace: '6' })).toBeNull()
    at(T0 + 40 * MIN)
    const closed = await repo.stopSession({ ...L, activities: 'activities' })
    expect(closed.summary).toContain('0 sets · 0 exercises · 1 activities')
    expect(closed.summary).toContain('Running: 30 min · 5 km · 6:00/km (easy)')
    const file = await repo.backup()
    expect(file.activityLogs).toHaveLength(1)
    expect(file.activities.map(a => a.id)).toContain('running')
  })

  it('reuses an activity by name, creates new ones, archives used ones on delete', async () => {
    expect((await repo.ensureActivity('  running ')).id).toBe('running')
    const swim = await repo.ensureActivity('Swimming')
    expect(swim).toEqual({ id: 'swimming', name: 'Swimming', archived: false })
    await repo.logActivity({ activityId: 'swimming', minutes: 40 })
    await repo.deleteActivity('swimming')
    await repo.deleteActivity('rowing')
    expect((await repo.db.activities.get('swimming')).archived).toBe(true)
    expect(await repo.db.activities.get('rowing')).toBeUndefined()
    expect((await repo.ensureActivity('swimming')).archived).toBe(false)
  })

  it('restores a v1 backup with the default activities', async () => {
    const v1 = { format: 'exercise-tracker/backup', version: 1, exercises: [], groups: [], sets: [], sessions: [], notes: [] }
    await repo.restore(v1)
    expect(await repo.db.activities.count()).toBe(3)
    expect(await repo.db.activityLogs.count()).toBe(0)
  })
})

describe('upgrade from v1', () => {
  it('keeps existing data and adds the default activities', async () => {
    const { default: Dexie } = await import('dexie')
    const name = `upgrade-${n++}`
    const v1 = new Dexie(name)
    v1.version(1).stores({ exercises: 'id, name', groups: 'id, order', sets: '++id, ts, date, exerciseId, sessionId, [exerciseId+date]', sessions: 'id, start', rests: '++id, sessionId, start', notes: '++id, ts, date, sessionId' })
    await v1.sets.add({ ts: T0, date: '2026-10-16', exerciseId: 'halos', reps: 10, kg: 16 })
    v1.close()
    const db = createDb(name)
    expect(await db.sets.count()).toBe(1)
    expect((await db.activities.toArray()).map(a => a.id)).toEqual(['gym-bike', 'rowing', 'running'])
  })
})

describe('session export', () => {
  it('is self-contained: names resolved, times as ISO', async () => {
    const s = await repo.startSession()
    at(T0 + MIN); await repo.logSet({ exerciseId: 'halos', groupId: 'kettlebell-supergroup', reps: 10, kg: 16 })
    await repo.logActivity({ activityId: 'running', minutes: 20, km: 4 })
    await repo.addNote('good one')
    at(T0 + 30 * MIN); await repo.stopSession({ ...L, activities: 'activities' })
    const x = await repo.sessionExport(s.id)
    expect(x).toMatchObject({ format: 'sets/session', session: { minutes: 30 } })
    expect(x.sets).toEqual([{ time: new Date(T0 + MIN).toISOString(), exerciseId: 'halos', exercise: 'Halos', group: 'Kettlebell Supergroup', reps: 10, seconds: null, kg: 16 }])
    expect(x.activities[0]).toMatchObject({ activity: 'Running', minutes: 20, km: 4 })
    expect(x.notes[0].text).toBe('good one')
    expect(await repo.sessionExport('nope')).toBeNull()
  })
})

describe('upgrade to v3', () => {
  it('appends the classic groups to an existing library without touching the user\'s', async () => {
    const { default: Dexie } = await import('dexie')
    const name = `v3-${n++}`
    const v2 = new Dexie(name)
    v2.version(1).stores({ exercises: 'id, name', groups: 'id, order', sets: '++id, ts, date, exerciseId, sessionId, [exerciseId+date]', sessions: 'id, start', rests: '++id, sessionId, start', notes: '++id, ts, date, sessionId' })
    v2.version(2).stores({ activities: 'id, name', activityLogs: '++id, ts, date, activityId, sessionId' })
    await v2.exercises.bulkAdd([
      { id: 'halos', name: 'Halos', type: 'reps', sets: 5, reps: 10, kg: 16 },
      { id: 'plank', name: 'Plank', type: 'time', sets: 4, seconds: 90, kg: null }, // the user's own plank
    ])
    await v2.groups.add({ id: 'mine', name: 'Mine', order: 0, exerciseIds: ['halos', 'plank'] })
    v2.close()

    const db = createDb(name)
    const groups = await db.groups.orderBy('order').toArray()
    expect(groups.map(g => g.name)).toEqual(['Mine', 'Biceps', 'Triceps', 'Shoulders', 'Leg Day', 'Core'])
    expect(groups[0].exerciseIds).toEqual(['halos', 'plank'])
    expect((await db.exercises.get('plank')).seconds).toBe(90)
    expect(groups.find(g => g.name === 'Core').exerciseIds[0]).toBe('plank')
    expect(await db.exercises.get('dips')).toMatchObject({ name: 'Dips', reps: 10, kg: null })
  })

  it('a fresh install seeds every group once', async () => {
    const groups = (await repo.library()).groups
    expect(groups.map(g => g.name)).toEqual(['Kettlebell Supergroup', 'My Warm up Routine', 'Biceps', 'Triceps', 'Shoulders', 'Leg Day', 'Core', 'Back', 'Push ups', 'Chest', 'Bodyweight', 'Military Calisthenics', 'Forearms', 'Functional', 'Landmine', 'Kegels · Men', 'Kegels · Women'])
  })
})

describe('untimed sessions: one per day, apart from timed ones', () => {
  const W = { ...L, activities: 'activities', untimed: 'untimed' }
  const DAY = 24 * 60 * MIN

  it('files loose rows into their own day, extends that day on a later Complete, leaves timed sessions alone', async () => {
    at(T0 - DAY); const y = await repo.logSet({ exerciseId: 'halos', reps: 10, kg: 16 }) // yesterday, at home
    at(T0 - 9 * 60 * MIN); const a = await repo.logSet({ exerciseId: 'chest-thrusts', reps: 50, kg: 16 }) // 09:00 this morning (T0 is 18:00)
    await repo.addNote('between meetings')
    at(T0); const gym = await repo.startSession() // the gym at 18:00
    at(T0 + 5 * MIN); const g = await repo.logSet({ exerciseId: 'halos', reps: 12, kg: 16 })
    at(T0 + 60 * MIN); await repo.stopSession(W)

    expect((await repo.pendingAdHoc()).days).toEqual(['2026-10-15', '2026-10-16'])
    const [yesterday, today] = await repo.completeAdHoc(W)
    expect(yesterday).toMatchObject({ untimed: true, start: T0 - DAY })
    expect(today).toMatchObject({ untimed: true, start: T0 - 9 * 60 * MIN, end: T0 - 9 * 60 * MIN })
    expect(today.summary.split('\n')[0]).toBe('2026-10-16 · untimed')
    expect((await repo.db.sets.get(y)).sessionId).toBe(yesterday.id)
    expect((await repo.db.sets.get(a)).sessionId).toBe(today.id)
    expect((await repo.db.sets.get(g)).sessionId).toBe(gym.id) // the gym session keeps its own
    expect((await repo.db.notes.toArray())[0].sessionId).toBe(today.id)
    expect((await repo.pendingAdHoc()).days).toEqual([])

    // later that evening, more at home: Complete adds to the same day's untimed session
    at(T0 + 4 * 60 * MIN); const b = await repo.logSet({ exerciseId: 'halos', reps: 9, kg: 16 })
    const [again] = await repo.completeAdHoc(W)
    expect(again.id).toBe(today.id)
    expect(again.end).toBe(T0 + 4 * 60 * MIN)
    expect(again.summary).toContain('2 sets · 2 exercises')
    expect((await repo.db.sets.get(b)).sessionId).toBe(today.id)
    expect(await repo.db.sessions.filter(s => s.untimed).count()).toBe(2)
    expect(await repo.completeAdHoc(W)).toEqual([])
  })

  it('exports untimed without minutes', async () => {
    await repo.logSet({ exerciseId: 'halos', reps: 10, kg: 16 })
    const [s] = await repo.completeAdHoc(W)
    expect((await repo.sessionExport(s.id)).session).toMatchObject({ untimed: true, minutes: null })
  })
})

describe('day roll-over', () => {
  const W = { ...L, activities: 'activities', untimed: 'untimed' }
  it('completes only days before the given one', async () => {
    at(T0 - 24 * 60 * MIN); const y = await repo.logSet({ exerciseId: 'halos', reps: 10, kg: 16 })
    at(T0); const t = await repo.logSet({ exerciseId: 'halos', reps: 10, kg: 16 })
    const rolled = await repo.completeAdHoc(W, { before: '2026-10-16' })
    expect(rolled.map(s => s.summary.split('\n')[0])).toEqual(['2026-10-15 · untimed'])
    expect((await repo.db.sets.get(y)).sessionId).toBe(rolled[0].id)
    expect((await repo.db.sets.get(t)).sessionId).toBeNull() // today stays open
    expect(await repo.completeAdHoc(W, { before: '2026-10-16' })).toEqual([])
  })
})

describe('importing a run from a GPX file', () => {
  const W = { ...L, activities: 'activities', untimed: 'untimed', totalTime: 'total' }
  const morning = new Date(2026, 9, 16, 9, 0).getTime()
  const run = { name: 'Morning Run', start: morning, end: morning + 31 * MIN, km: 5.2, minutes: 30, elapsedMinutes: 31, ascent: 42, track: [[40, -3.7], [40.01, -3.7], [40.01, -3.69]], points: 900 }

  it('logs the run at its own time, loose, with the track; the label shows the climb; twice is refused', async () => {
    at(T0)
    const id = await repo.importGpx(run, { activityId: 'running', notes: ' easy ' })
    const row = await repo.db.activityLogs.get(id)
    expect(row).toMatchObject({ ts: morning, date: '2026-10-16', sessionId: null, minutes: 30, km: 5.2, notes: 'easy' })
    expect(row.gpx).toEqual({ name: 'Morning Run', elapsed: 31, ascent: 42, track: run.track, points: 900 })
    expect(activityLabel(row)).toBe('30 min · 5.2 km · 5:46/km · ↑42 m')
    await expect(repo.importGpx(run, { activityId: 'running' })).rejects.toThrow('gpxDuplicate')
    expect(await repo.importGpx(run, { activityId: 'rowing' })).not.toBe(id) // another activity at the same time is another log
    expect((await repo.pendingAdHoc()).days).toEqual(['2026-10-16'])
  })

  it('a route without times is logged now, in the running session', async () => {
    at(T0); const s = await repo.startSession()
    const id = await repo.importGpx({ ...run, start: null, end: null, minutes: null, elapsedMinutes: null }, { activityId: 'running' })
    expect(await repo.db.activityLogs.get(id)).toMatchObject({ ts: T0, sessionId: s.id, minutes: null, km: 5.2 })
  })

  it("joins the day's timed session like any loose row, and travels with the exports", async () => {
    at(T0); const gym = await repo.startSession()
    await repo.logSet({ exerciseId: 'halos', reps: 12, kg: 16 })
    at(T0 + 60 * MIN); await repo.stopSession(W)
    at(T0 + 120 * MIN); await repo.importGpx(run, { activityId: 'running' })
    const s = await repo.bundleLoose(gym.id, W)
    expect(s.summary).toContain('Running: 30 min · 5.2 km · 5:46/km · ↑42 m')
    expect(s.summary.split('\n')[0]).toContain('total 1h 30m')
    const x = await repo.sessionExport(gym.id)
    expect(x.activities[0]).toMatchObject({ activity: 'Running', km: 5.2, gpx: { name: 'Morning Run', elapsedMinutes: 31, ascent: 42, track: run.track } })
    const rows = activityRows(await repo.db.activityLogs.toArray(), await repo.exportData())
    expect(rows[0]).toMatchObject({ date: '2026-10-16', time: '09:00', activity: 'Running', km: 5.2, pace_min_km: '5:46', ascent_m: 42 })
    const data = recapData({ session: s, sets: await repo.db.sets.toArray(), exercisesById: {}, activityLogs: await repo.db.activityLogs.toArray(), activitiesById: {} })
    expect(data.route).toEqual(run.track)
    expect((await repo.backup()).activityLogs[0].gpx.track).toEqual(run.track) // the backup carries the route
  })
})

describe("bundling the day's loose rows into a timed session", () => {
  const W = { ...L, activities: 'activities', untimed: 'untimed' }
  it("links the same day's loose rows, keeps duration and rests, leaves other days alone", async () => {
    at(T0 - 24 * 60 * MIN); const yesterday = await repo.logSet({ exerciseId: 'halos', reps: 10, kg: 16 })
    at(T0 - 9 * 60 * MIN); const run = await repo.logActivity({ activityId: 'running', minutes: 45, km: 8.5 }) // 09:00 run
    at(T0); const gym = await repo.startSession()
    at(T0 + 5 * MIN); await repo.logSet({ exerciseId: 'halos', reps: 12, kg: 16 })
    await repo.startRest(); at(T0 + 7 * MIN); await repo.stopRest()
    at(T0 + 60 * MIN); const closed = await repo.stopSession(W)
    expect(closed.summary).toContain('Rest: 1×')

    const loose = await repo.looseOnDayOf(gym.id)
    expect(loose.activityLogs.map(l => l.id)).toEqual([run])
    expect(loose.sets).toHaveLength(0) // yesterday's set is another day

    const s = await repo.bundleLoose(gym.id, W)
    expect((await repo.db.activityLogs.get(run)).sessionId).toBe(gym.id)
    expect((await repo.db.sets.get(yesterday)).sessionId).toBeNull()
    expect(s).toMatchObject({ start: T0, end: T0 + 60 * MIN })
    expect(s.summary.split('\n')[0]).toContain('18:00 → 19:00 · 1h 00m')
    expect(s.summary).toContain('1 sets · 1 exercises · 1 activities')
    expect(s.summary).toContain('Rest: 1× · 2m 00s total · avg 2m 00s · longest 2m 00s')
    expect(s.summary).toContain('Running: 45 min · 8.5 km')
    expect(s.summary.split('\n')[0]).toBe('2026-10-16 18:00 → 19:00 · 1h 00m · total 1h 45m') // gym + the morning run
    expect((await repo.sessionExport(gym.id)).session).toMatchObject({ minutes: 60, trainingMinutes: 105 })
    expect((await repo.sessionExport(gym.id)).activities).toHaveLength(1)
    expect(await repo.bundleLoose(gym.id, W)).toMatchObject({ id: gym.id }) // nothing left: unchanged
  })

  it('a run logged after the gym session joins it later: the day has one timed session to join', async () => {
    expect(await repo.timedSessionOn('2026-10-16')).toBeNull()
    at(T0); const gym = await repo.startSession()
    await repo.logSet({ exerciseId: 'halos', reps: 12, kg: 16 })
    at(T0 + 60 * MIN); await repo.stopSession(W)
    expect((await repo.timedSessionOn('2026-10-16')).id).toBe(gym.id)
    expect(await repo.timedSessionOn('2026-10-17')).toBeNull()
    at(T0 + 90 * MIN); const run = await repo.logActivity({ activityId: 'running', minutes: 30, km: 5 }) // home, then out for a run
    expect((await repo.pendingAdHoc()).days).toEqual(['2026-10-16'])
    const s = await repo.bundleLoose(gym.id, W)
    expect((await repo.db.activityLogs.get(run)).sessionId).toBe(gym.id)
    expect(s.summary.split('\n')[0]).toBe('2026-10-16 18:00 → 19:00 · 1h 00m · total 1h 30m')
    expect(s.summary).toContain('Running: 30 min · 5 km')
    expect((await repo.pendingAdHoc()).days).toEqual([]) // the loose bar is gone
    // a second timed session the same day is the one later rows join
    at(T0 + 120 * MIN); const late = await repo.startSession(); at(T0 + 150 * MIN); await repo.stopSession(W)
    expect((await repo.timedSessionOn('2026-10-16')).id).toBe(late.id)
  })
})

describe('training time', async () => {
  const { trainingTime } = await import('../../src/lib/summary.js')
  const W = { ...L, activities: 'activities', untimed: 'untimed', totalTime: 'total' }

  it('adds bundled activities, not the ones logged during the session', () => {
    const session = { id: 's', start: 1000, end: 1000 + 60 * MIN }
    const logs = [
      { sessionId: 's', ts: 500, minutes: 45 }, // before: bundled
      { sessionId: 's', ts: 2000, minutes: 20 }, // during: already counted
      { sessionId: 'x', ts: 500, minutes: 30 }, // another session
    ]
    const t = trainingTime(session, logs)
    expect(t).toMatchObject({ sessionMs: 60 * MIN, ms: 105 * MIN })
    expect(t.extra).toHaveLength(1)
    expect(trainingTime({ ...session, untimed: true }, logs).ms).toBeNull()
  })

  it('rebuilds stored summaries of sessions that already had a bundled run, once', async () => {
    const run = await repo.logActivity({ activityId: 'running', minutes: 45, km: 8.5 }) // at T0
    at(T0 + 3 * 60 * MIN); const gym = await repo.startSession()
    await repo.logSet({ exerciseId: 'halos', reps: 10, kg: 16 })
    at(T0 + 4 * 60 * MIN); await repo.stopSession(W)
    // as on a phone before 0.10.1: linked, but the summary was written without the total
    await repo.db.activityLogs.update(run, { sessionId: gym.id })
    await repo.db.sessions.update(gym.id, { summary: 'old text' })
    expect(await repo.refreshSummaries(W)).toBe(1)
    expect((await repo.db.sessions.get(gym.id)).summary.split('\n')[0]).toBe('2026-10-16 21:00 → 22:00 · 1h 00m · total 1h 45m')
    await repo.db.sessions.update(gym.id, { summary: 'edited later' })
    expect(await repo.refreshSummaries(W)).toBe(0) // once per phone
    expect((await repo.db.sessions.get(gym.id)).summary).toBe('edited later')
  })
})

describe('body weight on bodyweight sets', async () => {
  const { volume } = await import('../../src/lib/summary.js')
  const { recapData } = await import('../../src/lib/recap.js')

  it('a bodyweight set carries the body weight of the moment and counts reps x body weight only where the whole body is lifted', async () => {
    await repo.startSession()
    const a = await repo.logSet({ exerciseId: 'pull-ups', reps: 8, bw: 80 })
    const b = await repo.logSet({ exerciseId: 'halos', reps: 10, kg: 16, bw: 80 })
    const c = await repo.logSet({ exerciseId: 'pull-ups', reps: 6 }) // no body weight known: nothing to count
    const p = await repo.logSet({ exerciseId: 'push-ups', reps: 20, bw: 80 }) // stamped, but push-ups lift part of the body: no kg
    expect((await repo.db.sets.get(a)).bw).toBe(80)
    expect((await repo.db.sets.get(b)).bw).toBeUndefined()
    expect((await repo.db.sets.get(c)).bw).toBeUndefined()
    expect((await repo.db.sets.get(p)).bw).toBe(80)
    at(T0 + 10 * MIN)
    const closed = await repo.stopSession(L)
    expect(closed.summary).toContain('4 sets · 3 exercises · 800 kg volume')
    expect(closed.summary).toContain('Pull ups: 8, 6')
    const sets = await repo.db.sets.toArray()
    const byId = Object.fromEntries((await repo.db.exercises.toArray()).map(e => [e.id, e]))
    expect(volume(sets, byId)).toBe(800)
    expect(setRows(sets, await repo.exportData()).map(r => [r.kg, r.body_kg, r.volume_kg])).toEqual([[null, 80, 640], [16, null, 160], [null, null, null], [null, 80, null]])
    expect(daily(sets.filter(s => s.exerciseId === 'pull-ups'), byId['pull-ups'])[0]).toMatchObject({ volume: 640, maxKg: null })
    expect(daily(sets.filter(s => s.exerciseId === 'push-ups'), byId['push-ups'])[0]).toMatchObject({ volume: 0, reps: 20 })
    expect(metricsFor(byId['push-ups'], sets.filter(s => s.exerciseId === 'push-ups'))).toEqual(['reps', 'sets'])
    const d = recapData({ session: closed, sets, exercisesById: byId })
    expect(d.volume).toBe(800)
  })

  it('a "per side" exercise counts its kg twice: 10 reps of 10 kg per side are 200 kg, past sets included', async () => {
    const { volume, setVolume } = await import('../../src/lib/summary.js')
    const row = { id: 'one-arm-row', name: 'One-arm Dumbbell Row', perSide: true }
    const s = { exerciseId: 'one-arm-row', reps: 10, kg: 10 }
    expect(setVolume(s, row)).toBe(200)
    expect(setVolume(s, { ...row, perSide: false })).toBe(100)
    expect(setVolume({ ...s, lifts: 3 }, row)).toBe(600) // with lifts per rep too
    expect(setVolume({ exerciseId: 'side-plank', seconds: 30 }, { perSide: true })).toBe(0) // timed: no kg
    expect(volume([s, { exerciseId: 'halos', reps: 10, kg: 16 }], { 'one-arm-row': row, halos: { id: 'halos', name: 'Halos' } })).toBe(360)
  })

  it('which exercises count the body weight: pull-ups, chin-ups and dips by name, or its own switch', () => {
    const yes = ['Pull ups', 'Chin ups', 'Burpee Pull ups', 'Dips', 'Chest Dips', 'Dominadas', 'Dominadas supinas', 'Fondos', 'Pull-up negativas']
    const no = ['Push ups', 'Crunches', 'Bench Dips', 'Fondos en banco', 'Air Squats', 'Plank', 'Inverted Row', 'Hanging Leg Raise', 'Lat Pulldown']
    expect(yes.filter(name => !countsBodyweight({ name }))).toEqual([])
    expect(no.filter(name => countsBodyweight({ name }))).toEqual([])
    expect(countsBodyweight({ name: 'Mi ejercicio', names: { es: 'Dominadas australianas' } })).toBe(true)
    expect(countsBodyweight({ name: 'Pistol Squats', bodyLoad: true })).toBe(true)
    expect(countsBodyweight({ name: 'Pull ups', bodyLoad: false })).toBe(false)
    expect(countsBodyweight(undefined)).toBe(false)
  })

  it('editing a set keeps the body weight only while it stays a bodyweight set', async () => {
    const id = await repo.logSet({ exerciseId: 'pull-ups', reps: 8, bw: 80 })
    await repo.updateSet(id, { reps: 9 })
    expect(await repo.db.sets.get(id)).toMatchObject({ reps: 9, bw: 80 })
    await repo.updateSet(id, { reps: 9, kg: 10, bw: 80 }) // weighted now
    expect((await repo.db.sets.get(id)).bw).toBeUndefined()
    await repo.updateSet(id, { reps: 9, kg: null, bw: 82 }) // back to bodyweight, at the weight of the day
    expect((await repo.db.sets.get(id)).bw).toBe(82)
  })
})

describe('training with a partner', () => {
  const P = { ...L, partner: 'Ana' }

  it("logs the partner's sets apart: not in the user's history, in the session summary as a block of their own", async () => {
    await repo.startSession()
    await repo.logSet({ exerciseId: 'halos', reps: 10, kg: 16 })
    at(T0 + MIN); await repo.logSet({ exerciseId: 'halos', reps: 12, kg: 8, by: 'partner' })
    at(T0 + 2 * MIN); await repo.logSet({ exerciseId: 'pull-ups', reps: 5, bw: 60, by: 'partner' })
    expect(await repo.db.sets.count()).toBe(1)
    expect(await repo.db.partnerSets.count()).toBe(2)
    at(T0 + 30 * MIN)
    const closed = await repo.stopSession(P)
    expect(closed.partner).toEqual({ name: 'Ana' })
    expect(closed.summary).toContain('1 sets · 1 exercises · 160 kg volume')
    expect(closed.summary).toContain('— Ana —\n2 sets · 2 exercises · 396 kg volume\nHalos: 12 @8kg\nPull ups: 5')
    expect(await repo.partnerSetsOf(closed.id)).toHaveLength(2)
    const file = await repo.sessionExport(closed.id)
    expect(file.session.partner).toBe('Ana')
    expect(file.partnerSets.map(s => s.exercise)).toEqual(['Halos', 'Pull ups'])
    expect(file.partnerSets[1].bodyKg).toBe(60)
  })

  it('without partner sets a session has no partner and the summary no block', async () => {
    await repo.startSession()
    await repo.logSet({ exerciseId: 'halos', reps: 10, kg: 16 })
    const closed = await repo.stopSession(P)
    expect(closed.partner).toBeUndefined()
    expect(closed.summary).not.toContain('Ana')
  })

  it("loose partner sets complete into the day's untimed session with the user's, and bundle into a timed one", async () => {
    await repo.logSet({ exerciseId: 'halos', reps: 10, kg: 16 })
    at(T0 + MIN); await repo.logSet({ exerciseId: 'halos', reps: 8, kg: 8, by: 'partner' })
    const pending = await repo.pendingAdHoc()
    expect(pending.partnerSets).toHaveLength(1)
    const [day] = await repo.completeAdHoc(P)
    expect(day.untimed).toBe(true)
    expect(day.partner).toEqual({ name: 'Ana' })
    expect(day.summary).toContain('— Ana —\n1 sets · 1 exercises · 64 kg volume\nHalos: 8 @8kg')
    expect((await repo.db.partnerSets.toArray())[0].sessionId).toBe(day.id)
    // only the partner logs something loose: the day still completes
    at(T0 + 24 * 60 * MIN + 10 * MIN); await repo.logSet({ exerciseId: 'halos', reps: 8, kg: 8, by: 'partner' })
    expect((await repo.pendingAdHoc()).days).toEqual(['2026-10-17'])
    expect(await repo.completeAdHoc(P)).toHaveLength(1)

    // a timed session, then a loose partner set the same day joins it
    at(T0 + 48 * 60 * MIN); await repo.startSession()
    await repo.logSet({ exerciseId: 'halos', reps: 10, kg: 16 })
    at(T0 + 48 * 60 * MIN + 30 * MIN); const gym = await repo.stopSession(P)
    at(T0 + 48 * 60 * MIN + 40 * MIN); await repo.logSet({ exerciseId: 'pull-ups', reps: 5, by: 'partner' })
    expect((await repo.looseOnDayOf(gym.id)).partnerSets).toHaveLength(1)
    const joined = await repo.bundleLoose(gym.id, P)
    expect(joined.bundled).toBe(1)
    expect(joined.summary).toContain('— Ana —\n1 sets · 1 exercises\nPull ups: 5')
  })

  it("the partner's history keeps an exercise archived on delete, travels in backups, and holds a forgotten session open", async () => {
    await repo.logSet({ exerciseId: 'upright-row', reps: 10, kg: 8, by: 'partner' })
    await repo.deleteExercise('upright-row')
    expect((await repo.db.exercises.get('upright-row')).archived).toBe(true)

    const file = await repo.backup({})
    expect(file.partnerSets).toHaveLength(1)
    const other = createRepo(createDb(`test-${n++}`), () => now)
    await other.restore(JSON.parse(JSON.stringify(file)))
    expect(await other.db.partnerSets.count()).toBe(1)
    expect(await other.backup({})).toEqual(file)

    await repo.startSession()
    at(T0 + 90 * MIN); await repo.logSet({ exerciseId: 'halos', reps: 10, kg: 8, by: 'partner' })
    at(T0 + 150 * MIN)
    expect(await repo.autoCloseStale(P)).toBeNull() // the partner's set an hour ago keeps it alive
    at(T0 + 90 * MIN + IDLE_CLOSE_MS)
    expect((await repo.autoCloseStale(P)).end).toBe(T0 + 90 * MIN)
  })

  it('a backup without partner sets restores to an empty partner table', async () => {
    const file = await repo.backup({})
    expect(file.partnerSets).toBeUndefined()
    await repo.restore(JSON.parse(JSON.stringify(file)))
    expect(await repo.db.partnerSets.count()).toBe(0)
  })
})

describe('lifts per rep on compound moves', async () => {
  const { volume } = await import('../../src/lib/summary.js')
  const { weekly } = await import('../../src/lib/overview.js')

  it('a set carries the lifts of the moment; sets from before follow the exercise; every kg total multiplies', async () => {
    await repo.db.exercises.update('3-phase-supercurl', { lifts: 3 })
    const ex = Object.fromEntries((await repo.db.exercises.toArray()).map(e => [e.id, e]))
    await repo.startSession()
    const old = await repo.logSet({ exerciseId: '3-phase-supercurl', reps: 5, kg: 16 }) // logged without lifts: as before the feature
    at(T0 + MIN); const now = await repo.logSet({ exerciseId: '3-phase-supercurl', reps: 5, kg: 16, lifts: 3 })
    at(T0 + 2 * MIN); const plain = await repo.logSet({ exerciseId: 'halos', reps: 10, kg: 16, lifts: 1 })
    expect((await repo.db.sets.get(old)).lifts).toBeUndefined()
    expect((await repo.db.sets.get(now)).lifts).toBe(3)
    expect((await repo.db.sets.get(plain)).lifts).toBeUndefined()
    const sets = await repo.db.sets.toArray()
    expect(volume(sets)).toBe(80 + 240 + 160) // without the library only the stamped set multiplies
    expect(volume(sets, ex)).toBe(240 + 240 + 160)
    at(T0 + 10 * MIN)
    const closed = await repo.stopSession(L)
    expect(closed.summary).toContain('3 sets · 2 exercises · 640 kg volume')
    const data = await repo.exportData()
    expect(setRows(data.sets, data).map(r => [r.lifts, r.volume_kg])).toEqual([[3, 240], [3, 240], [1, 160]])
    expect(daily(sets.filter(s => s.exerciseId === '3-phase-supercurl'), ex['3-phase-supercurl'])[0].volume).toBe(480)
    expect(weekly({ sessions: [closed], sets, exercisesById: ex, now: T0 })[11].volume).toBe(640)
  })
})

describe('plans, routines and the after-session note', () => {
  const file = {
    format: 'sets/plan', name: 'Challenge', start: '2026-10-16', days: 30,
    week: { fri: { name: 'Kettlebells', items: [{ exercise: 'Halos', sets: 3, reps: 12 }, { exercise: 'Banded Glute Kickback', es: 'Patada de glúteo', sets: 3, reps: 15 }] } },
  }

  it('imports a plan as the active one, adds the missing exercises, replaces it on re-import', async () => {
    const { plan, created } = await repo.importPlan(file)
    expect(created.map(e => e.id)).toEqual(['banded-glute-kickback'])
    expect(await repo.db.exercises.get('banded-glute-kickback')).toMatchObject({ name: 'Banded Glute Kickback', names: { es: 'Patada de glúteo' } })
    expect((await repo.activePlan()).id).toBe(plan.id)
    expect(plan.week.fri.items[0].exerciseId).toBe('halos')

    const again = await repo.importPlan({ ...file, days: 28 }) // the refined version
    expect(again.created).toEqual([]) // the kickback is in the library now
    expect(await repo.db.plans.count()).toBe(1)
    expect((await repo.activePlan()).days).toBe(28)
    await repo.importPlan({ ...file, name: 'Another' })
    expect((await repo.db.plans.toArray()).map(p => [p.id, p.active])).toEqual([['another', true], ['challenge', false]])

    await repo.logSet({ exerciseId: 'halos', reps: 12, kg: 16 })
    await repo.logSet({ exerciseId: 'halos', reps: 12, kg: 16 })
    const by = await repo.loggedByDate('2026-10-01', '2026-10-31')
    expect([...by.get('2026-10-16')]).toEqual(['halos'])

    const file2 = await repo.backup()
    expect(file2.plans).toHaveLength(2)
    await repo.deletePlan('another')
    await repo.restore(file2)
    expect(await repo.db.plans.count()).toBe(2)
  })

  it('stores routines and logs a finished run as the Intervals activity', async () => {
    const r = await repo.saveRoutine({ name: ' Core blast ', text: '30 s climbers', steps: [{ name: 'climbers', seconds: 30 }], rounds: 4, restBetween: 15 })
    expect(r).toMatchObject({ name: 'Core blast', rounds: 4 })
    const id = await repo.logIntervals({ name: 'Core blast', seconds: 165 })
    expect(await repo.db.activityLogs.get(id)).toMatchObject({ activityId: 'intervals', minutes: 2.8, notes: 'Core blast' })
    expect(await repo.db.activities.get('intervals')).toMatchObject({ name: 'Intervals', names: { es: 'Intervalos' } })
    expect((await repo.backup()).routines).toHaveLength(1)
    await repo.deleteRoutine(r.id)
    expect(await repo.db.routines.count()).toBe(0)
  })

  it('imports routines into a library: new names added, the same name replaced, copies to vary', async () => {
    const one = { format: 'sets/intervals', name: 'Core 1', steps: [{ exercise: 'Plank', seconds: 30 }, { exercise: 'Crunch', repeats: 50 }] }
    expect(await repo.importRoutines(one)).toMatchObject({ added: 1, updated: 0 })
    expect(await repo.importRoutines([{ ...one, name: 'core 1', rounds: 4 }, { ...one, name: 'Core 2' }])).toMatchObject({ added: 1, updated: 1 })
    const all = await repo.db.routines.toArray()
    expect(all.map(r => r.name).sort()).toEqual(['Core 2', 'core 1'])
    expect(all.find(r => r.name === 'core 1')).toMatchObject({ rounds: 4, steps: [{ name: 'Plank', seconds: 30 }, { name: 'Crunch', reps: 50 }] })
    const copy = await repo.duplicateRoutine(all[0].id, 'copia')
    expect(copy.name).toBe(`${all[0].name} (copia)`)
    expect(await repo.db.routines.count()).toBe(3)
    await expect(repo.importRoutines({ format: 'sets/plan' })).rejects.toThrow('routineFormat')
    for (const r of await repo.db.routines.toArray()) await repo.deleteRoutine(r.id)
  })

  it('keeps "how did it go" as a note of the session, on its day', async () => {
    const s = await repo.startSession()
    await repo.logSet({ exerciseId: 'halos', reps: 12, kg: 16 })
    at(T0 + 60 * MIN); const closed = await repo.stopSession(L)
    at(T0 + 6 * 60 * MIN) // written after midnight would still belong to the session's day
    const id = await repo.addSessionNote(closed.id, '  Strong today, left knee a bit stiff  ')
    expect(await repo.db.notes.get(id)).toMatchObject({ sessionId: s.id, date: '2026-10-16', text: 'Strong today, left knee a bit stiff', after: true })
    expect((await repo.sessionExport(s.id)).notes).toEqual([expect.objectContaining({ text: 'Strong today, left knee a bit stiff', after: true })])
    expect(await repo.addSessionNote(closed.id, '   ')).toBeNull()
  })
})
