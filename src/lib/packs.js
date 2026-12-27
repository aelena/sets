import { normalizeConfig } from './config.js'
import { slugify } from './time.js'
import { CLASH_LABEL } from './catalog.js'

/**
 * What applying a built-in pack adds to a library. Add-only, by design:
 * - an exercise the user already has (same id or same name) is reused and never changed;
 * - a pack group whose name the user already uses is added next to it as "Name (label)";
 * - nothing is ever deleted, renamed or overwritten.
 */
export function planPack(pack, { exercises, groups }) {
  const incoming = normalizeConfig({ groups: pack.groups }, exercises)
  const have = new Set(exercises.map(e => e.id))
  const addExercises = incoming.exercises.filter(e => !have.has(e.id))

  // `appendTo`: the pack's exercises go at the end of that group (missing ones only); without
  // that group on the phone, the pack's group is added as usual
  const targets = [pack.appendTo].flat().filter(Boolean)
  const target = targets.map(id => groups.find(g => g.id === id)).find(Boolean)
  if (pack.appendOnly && !target) return { addExercises: [], addGroups: [], append: null }
  if (target) {
    // `onlyNew`: an exercise the phone already had stays in the groups the user put it in
    const ids = incoming.groups.flatMap(g => g.exerciseIds).filter(id => !target.exerciseIds.includes(id) && !(pack.onlyNew && have.has(id)))
    return { addExercises, addGroups: [], append: { id: target.id, exerciseIds: [...target.exerciseIds, ...new Set(ids)] } }
  }

  const takenIds = new Set(groups.map(g => g.id))
  const takenNames = new Set(groups.map(g => g.name.toLowerCase()))
  const addGroups = incoming.groups.map((g, i) => {
    const label = CLASH_LABEL[pack.label] ?? { en: pack.label, es: pack.label }
    let name = g.name, names = g.names, n = 1
    while (takenNames.has(name.toLowerCase())) {
      const k = n === 1 ? '' : ` ${n}`
      n++
      name = `${g.name} (${label.en}${k})`
      if (g.names?.es) names = { ...g.names, es: `${g.names.es} (${label.es}${k})` }
    }
    let n2 = 2
    let id = takenIds.has(g.id) ? slugify(name) : g.id
    while (takenIds.has(id)) id = `${slugify(name)}-${n2++}`
    takenIds.add(id)
    takenNames.add(name.toLowerCase())
    return { ...g, id, name, ...(names ? { names } : {}), order: groups.length + i }
  })
  // `before`: slot the new groups in front of those (e.g. keep Kegels last); later groups move down
  const anchor = pack.before && groups.filter(g => pack.before.includes(g.id)).map(g => g.order)
  if (anchor?.length) {
    const at = Math.min(...anchor)
    addGroups.forEach((g, i) => (g.order = at + i))
    const shift = groups.filter(g => g.order >= at).map(g => ({ id: g.id, order: g.order + addGroups.length }))
    return { addExercises, addGroups, append: null, shift }
  }
  return { addExercises, addGroups, append: null }
}

/**
 * Muscles for exercises that have none yet, matched by name against the built-in catalog.
 * `muscles: []` means the user cleared them on purpose and is left alone.
 */
export const missingMuscles = (exercises, catalog) =>
  exercises.filter(e => e.muscles === undefined && catalog[e.name.toLowerCase()]).map(e => ({ id: e.id, muscles: catalog[e.name.toLowerCase()] }))

const norm = s => String(s ?? '').normalize('NFC').trim().toLowerCase()

/**
 * Spanish names for exercises, groups or activities that have none, by exact English name.
 * Never replaces a name the user wrote.
 */
export const missingNames = (items, es) =>
  items.filter(x => !x.names?.es && es[x.name]).map(x => ({ id: x.id, names: { ...x.names, es: es[x.name] } }))

const missingOnly = (e, fields = {}) => Object.fromEntries(Object.entries(fields).filter(([k]) => !e[k]))
const spanish = (e, u) => (u.es && (!e.names?.es || norm(e.names.es) === norm(u.wasEs)) ? { names: { ...e.names, es: u.es } } : {})
const cued = (e, u) => (u.cue && !/^EN:/im.test(e.desc ?? '') ? { desc: [u.cue, e.desc?.trim()].filter(Boolean).join('\n') } : {})

/**
 * What a curation pack changes: each entry applies only while the item still has its original
 * id and name, so it is a no-op elsewhere and never overrides a later edit. A merge folds a
 * never-used duplicate into the exercise that carries history: group references move, the
 * duplicate is archived. A duplicate with any sets of its own is left alone.
 * Besides `set`, an entry may carry `es` (used where the Spanish name is empty or still `wasEs`),
 * `cue` (EN/ES description put above the user's own note, unless one is there already) and `gaps`
 * (only fields the exercise does not have yet).
 */
export function planCuration(pack, { exercises, groups, setCounts = {} }) {
  const exById = new Map(exercises.map(e => [e.id, e]))
  const grById = new Map(groups.map(g => [g.id, g]))
  // `exercises`: renames under guard; `fill`: only fields the exercise does not have yet
  const exerciseUpdates = (pack.exercises ?? [])
    .filter(u => exById.has(u.id) && norm(exById.get(u.id).name) === norm(u.from))
    .map(u => ({ id: u.id, changes: { ...missingOnly(exById.get(u.id), u.gaps), ...u.set, ...spanish(exById.get(u.id), u), ...cued(exById.get(u.id), u) } }))
  for (const u of pack.fill ?? []) {
    const e = exById.get(u.id)
    if (!e || norm(e.name) !== norm(u.from)) continue
    const changes = missingOnly(e, u.set)
    if (Object.keys(changes).length) exerciseUpdates.push({ id: u.id, changes })
  }
  const groupUpdates = (pack.groups ?? [])
    .filter(u => grById.has(u.id) && norm(grById.get(u.id).name) === norm(u.from) && (!u.requires || grById.has(u.requires)))
    .map(u => ({ id: u.id, changes: u.set }))
  const folded = new Set() // a pair may be listed both ways round: only one side folds
  const merges = (pack.merges ?? []).filter(m => {
    const from = exById.get(m.from), into = exById.get(m.into)
    const ok = from && into && !from.archived && !folded.has(m.from) && !folded.has(m.into) && norm(from.name) === norm(m.fromName) &&
      (m.intoName === undefined || (!into.archived && norm(into.name) === norm(m.intoName))) && !(setCounts[m.from] > 0)
    if (ok) folded.add(m.from)
    return ok
  })
  const archive = merges.map(m => m.from)
  const regroup = groups
    .filter(g => merges.some(m => g.exerciseIds.includes(m.from)))
    .map(g => {
      let ids = g.exerciseIds
      for (const m of merges) ids = ids.map(x => (x === m.from ? m.into : x))
      return { id: g.id, exerciseIds: [...new Set(ids)] }
    })
  return { exerciseUpdates, groupUpdates, archive, regroup }
}
