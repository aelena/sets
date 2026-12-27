import 'fake-indexeddb/auto'
import { describe, it, expect } from 'vitest'
import Dexie from 'dexie'
import { planPack, missingMuscles } from '../../src/lib/packs.js'
import { PACKS, BACK_GROUPS, CATALOG_MUSCLES } from '../../src/lib/seed.js'
import { createDb } from '../../src/lib/db.js'
import { createRepo } from '../../src/lib/repo.js'

let n = 0
const back = PACKS.find(p => p.id === 'back-1')

describe('planPack', () => {
  const mine = {
    exercises: [
      { id: 'deadlift', name: 'Deadlift', type: 'reps', sets: 5, reps: 3, kg: 140 }, // the user's own, heavier
      { id: 'face-pull', name: 'Face Pull', type: 'reps', sets: 3, reps: 15, kg: 15 },
    ],
    groups: [{ id: 'back', name: 'Back', order: 0, exerciseIds: ['deadlift'] }],
  }

  it('reuses the user\'s exercises, never changes them, adds the rest', () => {
    const { addExercises } = planPack(back, mine)
    expect(addExercises.map(e => e.id)).not.toContain('deadlift')
    expect(addExercises.map(e => e.id)).not.toContain('face-pull')
    expect(addExercises.map(e => e.id)).toContain('lat-pulldown')
  })

  it('adds a clashing group next to the user\'s instead of replacing it', () => {
    const { addGroups } = planPack(back, mine)
    expect(addGroups).toHaveLength(1)
    expect(addGroups[0]).toMatchObject({ name: 'Back (classic)', order: 1 })
    expect(addGroups[0].id).not.toBe('back')
    expect(addGroups[0].exerciseIds[0]).toBe('deadlift') // the user's deadlift, by name
    expect(addGroups[0].exerciseIds).toContain('face-pull')
  })

  it('a brand-new library just gets the pack', () => {
    const { addExercises, addGroups } = planPack(back, { exercises: [], groups: [] })
    expect(addGroups.map(g => g.name)).toEqual(['Back'])
    expect(addExercises).toHaveLength(BACK_GROUPS[0].exercises.length - 1) // Face Pull is a name reference, not in this pack
  })
})

describe('missingMuscles', () => {
  it('fills only exercises that never had muscles', () => {
    const out = missingMuscles([
      { id: 'a', name: 'Plank' },
      { id: 'b', name: 'Dips', muscles: [] }, // cleared on purpose
      { id: 'c', name: 'Halos' }, // not in the catalog
    ], CATALOG_MUSCLES)
    expect(out).toEqual([{ id: 'a', muscles: ['core'] }])
  })
})

describe('applyPacks', () => {
  it('fresh phone: all packs once, nothing on the second start', async () => {
    const repo = createRepo(createDb(`packs-${n++}`))
    expect(await repo.applyPacks()).toEqual(PACKS.map(p => p.id))
    expect(await repo.applyPacks()).toEqual([])
    const { groups } = await repo.library()
    expect(groups.map(g => g.name)).toEqual(['Kettlebell Supergroup', 'My Warm up Routine', 'Biceps', 'Triceps', 'Shoulders', 'Leg Day', 'Core', 'Back', 'Push ups', 'Chest', 'Bodyweight', 'Military Calisthenics', 'Forearms', 'Functional', 'Landmine', 'Kegels · Men', 'Kegels · Women'])
    const leg = groups.find(g => g.id === 'leg-day').exerciseIds
    expect(leg.indexOf('glute-bridge')).toBe(leg.indexOf('barbell-hip-thrust') + 1) // appended in order, no new group
    expect(leg.indexOf('seated-calf-raise')).toBeGreaterThan(leg.indexOf('glute-bridge')) // then the review additions
    expect(leg).toContain('sumo-deadlift') // then the 0.20.0 gym additions
    const byName = Object.fromEntries((await repo.library()).exercises.map(e => [e.id, e.name]))
    const pushups = groups.find(g => g.name === 'Push ups').exerciseIds
    expect(byName[pushups.at(-1)]).toBe('Burpees') // no Functional group on a fresh phone
    const core = groups.find(g => g.id === 'core').exerciseIds.map(id => byName[id])
    expect(core.slice(-10, -7)).toEqual(['Lateral Crunch', 'Scissor Kicks', 'Cross Scissors'])
    expect(core.slice(-7, -2)).toEqual(['Lying Leg Raises', 'Sit-ups', 'Reverse Crunches', 'V-ups', 'Flutter Kicks']) // core-3, reusing the Bodyweight ones
    const landmine = groups.find(g => g.id === 'landmine').exerciseIds
    expect(landmine).toHaveLength(16)
    expect(landmine).toEqual(expect.arrayContaining(['one-arm-landmine-press', 'landmine-row', 'coil-landmine-press'])) // shared with Shoulders, Back, Functional
    // 0.15.0: the two bodyweight groups sit before the Kegels, each Kegels group grew, every target is 4+ sets
    expect(groups.find(g => g.id === 'military-calisthenics').exerciseIds).toHaveLength(40)
    expect(groups.find(g => g.id === 'bodyweight').exerciseIds).toHaveLength(33)
    expect(groups.find(g => g.id === 'kegels-men').exerciseIds).toHaveLength(22)
    expect(groups.find(g => g.id === 'kegels-women').exerciseIds).toHaveLength(19)
    const all = (await repo.library()).exercises
    expect(all.filter(e => !e.archived && e.sets < 4)).toEqual([])
    expect(all.find(e => e.id === 'chest-thrusts').sets).toBe(4) // was 2 in the starter config
    expect(all.find(e => e.id === 'halos').sets).toBe(5) // more than the floor: untouched
    expect(all.find(e => e.id === 'air-squats')).toMatchObject({ names: { es: 'Sentadillas sin peso' }, sets: 4, reps: 20 })
  })

  it('the 4-set floor is applied once and leaves later edits alone', async () => {
    const repo = createRepo(createDb(`packs-${n++}`))
    await repo.applyPacks()
    await repo.db.exercises.update('halos', { sets: 2 })
    expect(await repo.applyPacks()).toEqual([])
    expect((await repo.db.exercises.get('halos')).sets).toBe(2)
  })

  it('curate-5 to 7: renames the hand-made exercises under guard, fills only gaps, lifts per rep, rows kept apart', async () => {
    const repo = createRepo(createDb(`packs-${n++}`))
    const mine = ['curate-5', 'curate-6', 'curate-7', 'back-rows-1', 'biceps-3', 'shoulders-3']
    await repo.db.meta.put({ key: 'packs', applied: PACKS.map(p => p.id).filter(id => !mine.includes(id)) })
    await repo.importConfig({ groups: [{ id: 'nuevo-grupo', name: 'Back', exercises: [
      { id: 'curl-barra-agarre-prono-y-subida-hombros', name: 'Curl barra agarre prono y subida hombros', sets: 3, reps: 8, kg: 25 },
      { id: 'curl-prone-grip', name: 'Curl prone grip', sets: 3, reps: 12, kg: 20, muscles: ['forearms'] },
      { id: 'curl-with-wrist-twist', name: 'Curl with a twist', sets: 3, reps: 12 }, // renamed by the user: left alone
      { id: 'seated-row', name: 'Seated row', sets: 4, reps: 10, kg: 40, archived: true }, // folded by curate-5 on a phone that got it
      { id: 'remo-sentado', name: 'Seated Cable Row', sets: 4, reps: 12, kg: 35 },
      { id: 'abductor', name: 'Abductor', sets: 3, reps: 10, kg: 39, desc: 'mine' },
      { id: '3-phase-supercurl', name: '3-phase supercurl', sets: 3, reps: 5, kg: 16 },
      { id: 'barra-estrecha-curl-reverso', name: 'Barra estrecha curl reverso', names: { es: 'Barra estrecha a rodillas' }, sets: 3, reps: 15, kg: 40 },
    ] }, { id: 'biceps', name: 'Biceps', exercises: [] }] })
    await repo.db.groups.update('nuevo-grupo', { exerciseIds: (await repo.db.groups.get('nuevo-grupo')).exerciseIds.filter(id => id !== 'seated-row') })
    expect(await repo.applyPacks()).toEqual(mine)
    const ex = Object.fromEntries((await repo.db.exercises.toArray()).map(e => [e.id, e]))
    expect(ex['curl-prone-grip']).toMatchObject({ name: 'Reverse Curl', names: { es: 'Curl inverso' }, kg: 20, sets: 3 })
    // curate-5 read it as a shrug, curate-6 corrects it in the same run; the user's wording stays as the last line
    expect(ex['curl-barra-agarre-prono-y-subida-hombros']).toMatchObject({ name: 'Reverse Curl and Press', kg: 25 })
    expect(ex['curl-barra-agarre-prono-y-subida-hombros'].desc.split('\n').at(-1)).toBe('Curl barra agarre prono y subida hombros')
    expect(ex['curl-with-wrist-twist']).toMatchObject({ name: 'Curl with a twist' })
    expect(ex['curl-with-wrist-twist'].desc).toBe('')
    expect(ex['abductor'].desc).toBe('mine') // fill never replaces
    expect(ex['abductor'].link).toContain('hip+abduction')
    // curate-7
    expect(ex['3-phase-supercurl']).toMatchObject({ lifts: 3, kg: 16, sets: 3 })
    expect(ex['barra-estrecha-curl-reverso']).toMatchObject({ name: 'Straight-arm Pulldown (narrow bar)', names: { es: 'Jalón con brazos rectos (barra estrecha)' }, kg: 40 })
    expect(ex['seated-row'].archived).toBe(false)
    expect((await repo.db.groups.get('nuevo-grupo')).exerciseIds).toContain('seated-row') // back in its group
    expect((await repo.db.groups.get('biceps')).exerciseIds).toEqual(['zottman-curl'])
    expect(await repo.db.groups.get('shoulders')).toBeUndefined() // appendOnly: no Shoulders group here, none created
  })

  it('phone with hand-made content from v3: only back-1 is added, nothing of the user\'s changes', async () => {
    const name = `packs-${n++}`
    const old = new Dexie(name)
    old.version(1).stores({ exercises: 'id, name', groups: 'id, order', sets: '++id, ts, date, exerciseId, sessionId, [exerciseId+date]', sessions: 'id, start', rests: '++id, sessionId, start', notes: '++id, ts, date, sessionId' })
    old.version(2).stores({ activities: 'id, name', activityLogs: '++id, ts, date, activityId, sessionId' })
    old.version(3).stores({})
    await old.exercises.bulkAdd([
      { id: 'halos', name: 'Halos', type: 'reps', sets: 5, reps: 10, kg: 16 },
      { id: 'my-row', name: 'Barbell Row', type: 'reps', sets: 5, reps: 5, kg: 70, muscles: [] },
    ])
    await old.groups.bulkAdd([
      { id: 'kettlebell-supergroup', name: 'Kettlebell Supergroup', order: 0, exerciseIds: ['halos'] },
      { id: 'my-back', name: 'Back', order: 1, exerciseIds: ['my-row'] },
    ])
    old.close()

    const repo = createRepo(createDb(name))
    expect(await repo.applyPacks()).toEqual(PACKS.slice(2).map(p => p.id)) // curate-1 onwards
    const { groups, exercises } = await repo.library()
    expect(groups.map(g => g.name)).toEqual(['Kettlebell Supergroup', 'Back', 'Back (classic)', 'Push ups', 'Hip thrust', 'Chest', 'Bodyweight', 'Military Calisthenics', 'Forearms', 'Functional', 'Landmine', 'Kegels · Men', 'Kegels · Women'])
    expect(groups[1].exerciseIds).toEqual(['my-row'])
    expect(exercises.find(e => e.id === 'my-row')).toMatchObject({ kg: 70, muscles: [] })
    expect(groups[2].exerciseIds).toContain('my-row') // their Barbell Row, by name
    expect(exercises.find(e => e.id === 'halos').muscles).toBeUndefined()
  })

  it('a backup from before packs gets only the packs added since; one that lists its packs gets none', async () => {
    const repo = createRepo(createDb(`packs-${n++}`))
    const mine = { format: 'exercise-tracker/backup', version: 1, exercises: [], groups: [{ id: 'x', name: 'Only mine', order: 0, exerciseIds: [] }], sets: [], sessions: [], notes: [] }
    await repo.restore(mine)
    expect(await repo.applyPacks()).toEqual(PACKS.slice(2).map(p => p.id)) // curate-1 onwards
    expect((await repo.library()).groups.map(g => g.name)).toEqual(['Only mine', 'Back', 'Push ups', 'Hip thrust', 'Chest', 'Bodyweight', 'Military Calisthenics', 'Forearms', 'Functional', 'Landmine', 'Kegels · Men', 'Kegels · Women'])
    await repo.restore({ ...mine, packs: PACKS.map(p => p.id) })
    expect(await repo.applyPacks()).toEqual([])
    expect((await repo.library()).groups.map(g => g.name)).toEqual(['Only mine'])
  })
})

describe('curate-1 on a library like the first hand-built one', () => {
  it('renames under guard, translates, merges the unused Face Pull, keeps every id and set', async () => {
    const repo = createRepo(createDb(`curate-${n++}`))
    await repo.applyPacks(PACKS.filter(p => ['base-1', 'classic-1'].includes(p.id)))
    const db = repo.db
    await db.exercises.bulkAdd([
      { id: 'polea-alta-al-pecho', name: 'Polea alta al pecho', type: 'reps', sets: 4, reps: 12, kg: 52, desc: 'De 52 en adelante' },
      { id: 'polea-ajustable-hacia-la-cabeza', name: 'Polea Ajustable hacia la cabeza', type: 'reps', sets: 3, reps: 10, kg: 32 },
      { id: 'dominadas', name: 'Dominadas', type: 'reps', sets: 2, reps: 12, kg: null },
      { id: 'remo-sentado', name: 'Remo Sentado', type: 'reps', sets: 4, reps: 12, kg: 35 },
      { id: 'curl-muneca-sentado', name: 'Curl mu\u00f1eca sentado', type: 'reps', sets: 4, reps: 12, kg: 25 },
      { id: 'renamed-by-me', name: 'My own row', type: 'reps', sets: 3, reps: 10, kg: 40 },
    ])
    await db.groups.bulkAdd([
      { id: 'nuevo-grupo', name: 'Espalda', order: 7, exerciseIds: ['polea-alta-al-pecho', 'polea-ajustable-hacia-la-cabeza', 'remo-sentado'] },
      { id: 'nuevo-grupo-3', name: 'Amtebrazos', order: 8, exerciseIds: ['curl-muneca-sentado'] },
    ])
    await db.sets.bulkAdd([
      { ts: 1, date: '2026-10-16', exerciseId: 'polea-alta-al-pecho', reps: 12, kg: 52, sessionId: 's' },
      { ts: 2, date: '2026-10-16', exerciseId: 'polea-ajustable-hacia-la-cabeza', reps: 10, kg: 32, sessionId: 's' },
    ])
    const setsBefore = await db.sets.toArray()

    expect(await repo.applyPacks()).toEqual(PACKS.slice(2).map(p => p.id)) // curate-1 onwards
    const ex = id => db.exercises.get(id)
    expect(await ex('polea-alta-al-pecho')).toMatchObject({ name: 'Lat Pulldown', names: { es: 'Jal\u00f3n al pecho' }, kg: 52, sets: 4 })
    expect((await ex('polea-alta-al-pecho')).desc).toMatch(/^EN: .+\nES: .+\nDe 52 en adelante\.$/)
    expect(await ex('curl-muneca-sentado')).toMatchObject({ name: 'Seated Barbell Wrist Curl', muscles: ['forearms'] })
    expect((await ex('renamed-by-me')).name).toBe('My own row')

    // Face Pull: the built-in one had no sets, so it folds into the user's
    expect((await ex('face-pull')).archived).toBe(true)
    const shoulders = await db.groups.get('shoulders')
    expect(shoulders.exerciseIds).toContain('polea-ajustable-hacia-la-cabeza')
    expect(shoulders.exerciseIds).not.toContain('face-pull')

    const groups = await db.groups.orderBy('order').toArray()
    expect(groups.find(g => g.id === 'nuevo-grupo')).toMatchObject({ name: 'Back', names: { es: 'Espalda' } })
    expect(groups.find(g => g.id === 'nuevo-grupo-3')).toMatchObject({ name: 'Forearms', names: { es: 'Antebrazos' } })
    // the Back pack arrives as its own group and reuses the user's renamed exercises
    const classic = groups.find(g => g.name === 'Back (classic)')
    expect(classic).toMatchObject({ name: 'Back (classic)', names: { es: 'Espalda (cl\u00e1sico)' } })
    expect(classic.exerciseIds).toEqual(expect.arrayContaining(['polea-alta-al-pecho', 'remo-sentado', 'dominadas', 'polea-ajustable-hacia-la-cabeza']))
    expect(await db.exercises.where('name').equals('Lat Pulldown').count()).toBe(1)

    // built-ins got Spanish names, user data untouched
    expect((await ex('barbell-curl')).names).toEqual({ es: 'Curl con barra' })
    expect(await db.sets.toArray()).toEqual(setsBefore)
  })
})

describe('curate-2 fill-only', () => {
  it('writes a description or link only where the exercise has none', async () => {
    const { planCuration } = await import('../../src/lib/packs.js')
    const { CURATE_2 } = await import('../../src/lib/catalog2.js')
    const plan = planCuration(CURATE_2, {
      exercises: [
        { id: 'halos', name: 'Halos', desc: 'my own note' },
        { id: 'chest-thrusts', name: 'Chest Thrusts' },
        { id: 'torso-twists', name: 'My twists' }, // renamed by the user: left alone
      ],
      groups: [],
    })
    const by = Object.fromEntries(plan.exerciseUpdates.map(u => [u.id, u.changes]))
    expect(Object.keys(by.halos)).toEqual(['link'])
    expect(by['chest-thrusts']).toEqual({ link: 'https://www.youtube.com/results?search_query=kettlebell+Chest+Thrusts' })
    expect(by['torso-twists']).toBeUndefined()
  })
})

describe('chest-1 goes before the Kegels groups', () => {
  it('slots in front of them and moves them down', async () => {
    const chest = PACKS.find(p => p.id === 'chest-1')
    const groups = [
      { id: 'mine', name: 'Mine', order: 0, exerciseIds: [] },
      { id: 'kegels-men', name: 'Kegels · Men', order: 1, exerciseIds: [] },
      { id: 'kegels-women', name: 'Kegels · Women', order: 2, exerciseIds: [] },
    ]
    const plan = planPack(chest, { exercises: [], groups })
    expect(plan.addGroups.map(g => [g.name, g.order])).toEqual([['Chest', 1]])
    expect(plan.shift).toEqual([{ id: 'kegels-men', order: 2 }, { id: 'kegels-women', order: 3 }])
    expect(planPack(chest, { exercises: [], groups: groups.slice(0, 1) }).shift).toBeUndefined() // no Kegels: appended
  })
})

describe('curate-8 and the gym packs (0.20.0)', () => {
  const mine = PACKS.map(p => p.id).filter(id => id === 'curate-8' || id.startsWith('gym-'))
  const phone = async (exercises, groups = []) => {
    const repo = createRepo(createDb(`gym-${n++}`))
    await repo.db.meta.put({ key: 'packs', applied: PACKS.map(p => p.id).filter(id => !mine.includes(id)) })
    await repo.db.exercises.bulkAdd(exercises.map(e => ({ type: 'reps', sets: 3, reps: 8, kg: 30, ...e })))
    await repo.db.groups.bulkAdd(groups.map((g, order) => ({ order, ...g })))
    return repo
  }
  const all = async repo => Object.fromEntries((await repo.db.exercises.toArray()).map(e => [e.id, e]))

  it('names the hand-added exercises, keeps targets and the user\'s note, respects a Spanish name of their own', async () => {
    const repo = await phone([
      { id: 'bar-rise', name: 'Bar rise', names: { es: '' }, desc: 'mi nota', muscles: ['shoulders'] },
      { id: 'adductor', name: 'Adductor', names: { es: 'Adductor' } },
      { id: 'vertical-chest-press', name: 'Vertical Chest Press', names: { es: 'Mi press' } },
      { id: 'high-row', name: 'My high row' },
    ])
    expect(await repo.applyPacks()).toEqual(mine)
    const ex = await all(repo)
    expect(ex['bar-rise']).toMatchObject({ name: 'Barbell Press from the Chin', names: { es: 'Press con barra desde el mentón' }, sets: 3, reps: 8, kg: 30, muscles: ['shoulders'] })
    expect(ex['bar-rise'].desc).toMatch(/^EN: .+\nES: .+\nmi nota$/)
    expect(ex.adductor.names.es).toBe('Aductor')
    expect(ex['vertical-chest-press'].names.es).toBe('Mi press')
    expect(ex['high-row']).toMatchObject({ name: 'My high row' })
  })

  it('folds the never-used one of a pair, whichever it is; two used ones both stay', async () => {
    const pair = [{ id: 'prone-curl', name: 'Prone Curl' }, { id: 'curl-prone-grip', name: 'Reverse Curl' }]
    const g = [{ id: 'nuevo-grupo-3', name: 'Forearms', exerciseIds: ['prone-curl', 'curl-prone-grip'] }]
    const set = (exerciseId, ts) => ({ ts, date: '2026-12-01', exerciseId, reps: 8, kg: 20, sessionId: 's' })
    const result = async (used, partner = []) => {
      const repo = await phone(pair, g)
      await repo.db.sets.bulkAdd(used.map(set))
      await repo.db.partnerSets.bulkAdd(partner.map(set))
      await repo.applyPacks()
      expect(await repo.db.sets.count()).toBe(used.length)
      const ex = await all(repo)
      const ids = (await repo.db.groups.get('nuevo-grupo-3')).exerciseIds
      return pair.map(e => e.id).filter(id => !ex[id].archived && ids.includes(id))
    }
    expect(await result([])).toEqual(['curl-prone-grip'])
    expect(await result(['curl-prone-grip'])).toEqual(['curl-prone-grip'])
    expect(await result(['prone-curl'])).toEqual(['prone-curl'])
    expect(await result([], ['prone-curl'])).toEqual(['prone-curl']) // the partner's sets count as use
    expect(await result(['prone-curl', 'curl-prone-grip'])).toEqual(['prone-curl', 'curl-prone-grip'])
  })

  it('onlyNew: an exercise the phone already has is not put into another group', async () => {
    const repo = await phone([{ id: 'military-press', name: 'Military Press' }],
      [{ id: 'nuevo-grupo-4', name: 'Chest', exerciseIds: ['military-press'] }, { id: 'shoulders', name: 'Shoulders', exerciseIds: [] }])
    await repo.applyPacks()
    const ids = (await repo.db.groups.get('shoulders')).exerciseIds
    expect(ids).not.toContain('military-press')
    expect(ids).toContain('machine-lateral-raise')
  })

  it('every new exercise has both names, both descriptions, a link, known muscles and 4 sets', async () => {
    const { MUSCLES } = await import('../../src/lib/seed.js')
    for (const e of PACKS.filter(p => p.id.startsWith('gym-')).flatMap(p => p.groups[0].exercises).filter(e => typeof e === 'object')) {
      expect(e.names.es, e.name).toBeTruthy()
      expect(e.desc, e.name).toMatch(/^EN: .+\nES: .+$/)
      expect(e.link, e.name).toContain('https://')
      expect(e.muscles.length > 0 && e.muscles.every(m => MUSCLES.includes(m)), e.name).toBe(true)
      expect(e.sets, e.name).toBe(4)
    }
  })

  it('a fresh phone has no two live exercises with the same name in either language', async () => {
    const repo = createRepo(createDb(`gym-${n++}`))
    await repo.applyPacks()
    const live = (await repo.db.exercises.toArray()).filter(e => !e.archived)
    for (const names of [live.map(e => e.name.toLowerCase()), live.map(e => e.names?.es?.toLowerCase()).filter(Boolean)])
      expect(names.filter((x, i) => names.indexOf(x) !== i)).toEqual([])
  })
})
