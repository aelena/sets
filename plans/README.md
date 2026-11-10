# Training plans

Plans for the **Plan** tab of [Sets](https://aelena.com/sets/): a weekly routine run for a set number of days ("30-day challenge"). The app has no plan editor on purpose: a plan is a JSON file, written by hand or by an AI assistant, imported on the phone and started on the date you choose.

- [`plan-template.json`](plan-template.json): the blank plan, with instructions for an assistant and the names of every exercise in the built-in library. The app's **Plan → Download plan template…** gives the same file with *your* phone's exercises instead, which is the better one to hand over.
- [`examples/`](examples): finished plans, ready to import.

## Making a plan with ChatGPT (or any assistant)

1. Download the template from the app (or take `plan-template.json` from here).
2. Give it to the assistant with what you want: days per week, goals, equipment, how long. For example: *"Fill this in: 4 days a week for 6 weeks, full body, dumbbells and a pull-up bar at home."*
3. Save the JSON it returns as a file and open **Plan → Import plan (JSON)…** on the phone. Choose the start date and the name; the plan starts there, with no missed days before it.

The template's `library` lists exercise names so the plan reuses them (one history per exercise). Names the app does not know become new exercises on import. Matching ignores case and accents and accepts the English or the Spanish name.

## Reusing a plan

Imported plans stay on the phone. **Stop plan** puts the running one away; **Your plans → Start…** starts any of them again on a new date, under the same or a new name. **Edit** on the running plan changes its name and start date. To change the exercises, export the plan, edit the JSON (or have the assistant do it) and import it again under the same name: it replaces the old version.

## The format

```json
{
  "format": "sets/plan",
  "version": 1,
  "name": "30-day muscle gain",
  "names": { "es": "Masa muscular en 30 días" },
  "start": "",
  "days": 30,
  "goal": "Strength and muscle, legs first",
  "rules": ["Warm up 5-10 minutes", "Rest 90-120 s on the big lifts"],
  "phases": [{ "weeks": [1], "focus": "Settle into the routine", "es": "Adaptarse a la rutina" }],
  "week": {
    "mon": { "name": "Legs", "names": { "es": "Piernas" }, "items": [
      { "exercise": "Leg Press", "es": "Prensa", "sets": 3, "reps": [10, 12] },
      { "exercise": "Plank", "es": "Plancha", "sets": 3, "seconds": 30 },
      { "exercise": "Bulgarian Split Squat", "sets": 3, "reps": 10, "kg": 8, "perSide": true, "note": "slow down" }
    ] },
    "tue": { "rest": true, "name": "Rest" }
  },
  "overrides": { "2026-11-12": { "name": "Light day", "items": [{ "exercise": "Plank", "sets": 2, "seconds": 20 }] } }
}
```

| Field | Meaning |
|---|---|
| `start` | First day, `YYYY-MM-DD`. Usually empty: the app asks for it on import. |
| `days` | How many days the plan runs, rest days included. |
| `week` | `mon` … `sun`. A training day has `name` and `items`; a missing day or `{ "rest": true }` is a rest day. |
| item | `exercise` (English name), `es` (Spanish), `sets`, and `reps` or `seconds`: a number or `[min, max]`. Optional `kg`, `perSide`, `note`. |
| `rules`, `phases`, `goal` | Shown on the Plan tab. A phase gives its `weeks` a `focus`. |
| `overrides` | Replace the weekly template on given dates. |

Plans hold training only: no nutrition, no medical content. What was done is never written into the plan: a day is done, in part or missed according to the sets logged that date.

## Interval routines

Tabata, HIIT and circuits for **Train → Cardio & more → Intervals** are JSON files too, kept on the phone as a small library: **Import routines (JSON)…** adds them (a routine with a name already there replaces it), each one can be edited, duplicated and exported, and **Export all routines** gives the whole library in one file that imports back. [`intervals-template.json`](intervals-template.json) is the blank one for an assistant (the app's **Download routine template…** gives it with your phone's exercises).

```json
{
  "format": "sets/intervals",
  "version": 1,
  "name": "Core 1",
  "names": { "es": "Core 1" },
  "link": "https://www.instagram.com/p/…",
  "notes": "Rest as long as you need if your form goes",
  "prep": 5,
  "rounds": 3,
  "restBetween": 60,
  "steps": [
    { "exercise": "Mountain Climbers", "es": "Escaladores", "seconds": 30 },
    { "exercise": "Plancha alta", "seconds": 30 },
    { "rest": 60 },
    { "exercise": "Crunch Abdomen", "repeats": 50 }
  ]
}
```

| Field | Meaning |
|---|---|
| `link` | Free text: usually the post or video the routine comes from. A URL opens from the list. |
| `prep` | Get-ready countdown in seconds (default 5). |
| `rounds`, `restBetween` | How many times the steps repeat (default 1) and the rest in seconds between rounds (default 0). |
| step | `exercise` and/or `es`: one name is enough, in either language; names in the library are matched ignoring case and accents. `seconds` for a timed step, `repeats` for a step done by count: the timer waits for **Done, next**. |
| `{ "rest": 60 }` | A rest of that many seconds, anywhere in the list. |

Durations are always in seconds. A trailing comma, as hand-written JSON often has, is forgiven. A file may hold one routine, a list of them, or `{ "routines": [ … ] }`.
