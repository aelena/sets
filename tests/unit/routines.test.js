import { describe, it, expect } from 'vitest'
import { parseLoose, normalizeRoutine, readRoutines, exportRoutine, exportRoutines, routineTemplate } from '../../src/lib/routines.js'

// written by hand, as people do: Spanish names in "exercise", rests as strings, a trailing comma
const FILE = `{
  "format": "sets/intervals",
  "version": 1,
  "name": "Rutina 1 core",
  "names": { "es": "Core 1" },
  "link": "https://example.com/p/abc/",
  "notes": "Descansa lo que necesites si pierdes la forma",
  "prep": 5,
  "rounds": 3,
  "restBetween": 60,
  "steps": [
    { "exercise": "Mountain Climbers", "es": "Escaladores", "seconds": 30 },
    { "exercise": "Cross Climbers", "es": "Escaladores Cruzados", "seconds": 30 },
    { "exercise": "Burpees", "seconds": 30 },
    { "rest": "60" },
    { "exercise": "Plancha alta", "seconds": 30 },
    { "es": "Plancha", "seconds": 30 },
    { "rest": "60" },
    { "exercise": "Crunch Abdomen", "repeats": 50 },
    { "exercise": "Abdomen Swipes", "seconds": 30 },
  ]
}`
const LIB = [
  { id: 'mountain-climbers', name: 'Mountain Climbers', names: { es: 'Escaladores' } },
  { id: 'burpees', name: 'Burpees', names: { es: 'Burpees' } },
  { id: 'plank', name: 'Plank', names: { es: 'Plancha' } },
]

describe('interval routine files', () => {
  it('reads the hand-written example: trailing comma, rests anywhere, either language, steps by reps', () => {
    const r = normalizeRoutine(parseLoose(FILE), LIB)
    expect(r).toMatchObject({ name: 'Rutina 1 core', names: { es: 'Core 1' }, link: 'https://example.com/p/abc/', prep: 5, rounds: 3, restBetween: 60 })
    expect(r.steps).toEqual([
      { name: 'Mountain Climbers', es: 'Escaladores', seconds: 30 },
      { name: 'Cross Climbers', es: 'Escaladores Cruzados', seconds: 30 },
      { name: 'Burpees', seconds: 30 },
      { name: '', seconds: 60, rest: true },
      { name: 'Plancha alta', seconds: 30 },
      { name: 'Plank', es: 'Plancha', seconds: 30 }, // only the Spanish name, found in the library
      { name: '', seconds: 60, rest: true },
      { name: 'Crunch Abdomen', reps: 50 },
      { name: 'Abdomen Swipes', seconds: 30 },
    ])
  })

  it('fills the defaults and refuses what is not a routine', () => {
    expect(normalizeRoutine({ steps: [{ exercise: 'A', seconds: 20 }] })).toEqual({ name: 'Intervals', prep: 5, rounds: 1, restBetween: 0, steps: [{ name: 'A', seconds: 20 }] })
    expect(() => normalizeRoutine({ format: 'sets/plan', steps: [] })).toThrow('routineFormat')
    expect(() => normalizeRoutine({ name: 'x', steps: [{ rest: 30 }, { exercise: 'no time' }] })).toThrow('routineNoSteps')
    expect(() => parseLoose('{ nope')).toThrow(SyntaxError)
  })

  it('exports a routine that imports back as itself, and a whole library in one file', () => {
    const r = normalizeRoutine(parseLoose(FILE), LIB)
    const out = exportRoutine(r)
    expect(out.steps[3]).toEqual({ rest: 60 })
    expect(out.steps[7]).toEqual({ exercise: 'Crunch Abdomen', repeats: 50 })
    expect(normalizeRoutine(JSON.parse(JSON.stringify(out)), LIB)).toEqual(r)
    const lib = exportRoutines([r, { ...r, name: 'Otra' }])
    expect(readRoutines(lib, LIB).map(x => x.name)).toEqual(['Rutina 1 core', 'Otra'])
    expect(readRoutines([out, out]).length).toBe(2)
  })

  it('has a template that is itself a valid routine', () => {
    const tpl = routineTemplate(LIB)
    expect(tpl.library).toContain('Mountain Climbers · Escaladores')
    expect(normalizeRoutine(tpl, LIB).steps).toHaveLength(4)
  })
})
