<script>
  import { untrack } from 'svelte'
  import Sheet from './Sheet.svelte'
  import { repo, notify } from '../lib/store.js'
  import { settings } from '../lib/settings.js'
  import { t } from '../lib/i18n.js'
  import { nameOf } from '../lib/names.js'
  import { parseSteps, schedule, totalSeconds, stepsText, keepNames, stepName, byReps } from '../lib/intervals.js'
  import { exportRoutine } from '../lib/routines.js'
  import { deliver, jsonBlob } from '../lib/export.js'
  import { slugify } from '../lib/time.js'

  /**
   * An interval routine: its steps written as text ("30 s climbers - 50 reps crunch - 60 rest"),
   * parsed as you type, plus rounds, rests, get-ready, and a free link/notes field.
   * Imported routines open with their steps as text in the UI language; left untouched, the
   * steps are kept exactly as imported.
   */
  let { routine = null, onclose, onrun } = $props()

  const lang = untrack(() => $settings.lang)
  const init = untrack(() => routine ?? {})
  const initText = init.steps?.length ? (init.text ?? stepsText(init.steps, lang)) : ''
  let name = $state(init.name ? nameOf(init, lang) : '')
  let text = $state(initText)
  let link = $state(init.link ?? '')
  let notes = $state(init.notes ?? '')
  let prep = $state(init.prep ?? 5)
  let rounds = $state(init.rounds ?? 1)
  let restBetween = $state(init.restBetween ?? 0)

  const parsed = $derived(parseSteps(text))
  // "x3" or "3 rounds" in the text sets the rounds field
  $effect(() => { if (parsed.rounds) rounds = parsed.rounds })
  const steps = $derived(text === initText && init.steps?.length ? init.steps : keepNames(parsed.steps, init.steps))
  const timed = $derived(totalSeconds(schedule({ steps, rounds: +rounds || 1, restBetween: +restBetween || 0, prep: 0 })))
  const repsCount = $derived(steps.filter(byReps).length * Math.max(1, +rounds || 1))
  const mmss = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

  function row() {
    const n = name.trim()
    // the name field shows the name in the UI language: write it back where it came from
    const names = init.names?.es && lang === 'es' ? { ...init.names, es: n } : init.names
    // a plain copy: the routine arrives through $state (a proxy), which IndexedDB cannot store
    return $state.snapshot({
      ...init, ...(routine?.id ? { id: routine.id } : {}),
      name: init.names?.es && lang === 'es' ? init.name : n, ...(names ? { names } : {}),
      text, steps, link: link.trim(), notes: notes.trim(),
      prep: Math.max(0, Math.round(+prep || 0)), rounds: Math.max(1, Math.round(+rounds || 1)), restBetween: Math.max(0, Math.round(+restBetween || 0)),
    })
  }
  async function save(andRun = false) {
    if (!steps.length) return
    const saved = await repo.saveRoutine(row())
    if (andRun) return onrun(saved)
    notify($t('saved'))
    onclose()
  }
  async function remove() {
    if (!confirm($t('confirmDeleteRoutine'))) return
    await repo.deleteRoutine(routine.id)
    onclose()
  }
  async function duplicate() {
    await repo.saveRoutine(row())
    const copy = await repo.duplicateRoutine(routine.id, $t('copyWord'))
    notify(nameOf(copy, lang))
    onclose()
  }
  const exportIt = () => deliver(jsonBlob(exportRoutine(row())), `sets-intervals-${slugify(name) || 'routine'}.json`)
</script>

<Sheet title={routine ? nameOf(routine, lang) : $t('newRoutine')} {onclose}>
  <form class="stack" onsubmit={e => { e.preventDefault(); save() }}>
    <label>{$t('routineName')}<input bind:value={name} placeholder="Core blast" /></label>
    <label>{$t('routineSteps')}
      <textarea bind:value={text} rows="6" placeholder="30 s climbers - 30 s burpees - 60 rest - 50 reps crunch"></textarea>
    </label>
    <div class="muted small">{$t('routineStepsHint')}</div>
    <div class="row">
      <label class="grow">{$t('rounds')}<input type="number" inputmode="numeric" min="1" bind:value={rounds} /></label>
      <label class="grow">{$t('restBetween')}<input type="number" inputmode="numeric" min="0" bind:value={restBetween} /></label>
      <label class="grow">{$t('prepSeconds')}<input type="number" inputmode="numeric" min="0" bind:value={prep} /></label>
    </div>
    {#if steps.length}
      <ol class="steps card" data-testid="routine-steps">
        {#each steps as s}<li class:rest={s.rest}>{#if byReps(s)}<span class="sec">{s.reps} {$t('repsWord')}</span>{:else}<span class="sec">{s.seconds} s</span>{/if} {(s.rest ? stepName(s, lang) || $t('restStep') : stepName(s, lang)) || '—'}</li>{/each}
      </ol>
      <div class="muted small center" data-testid="routine-total">
        {repsCount
          ? $t('routineTotalReps', { n: steps.length * Math.max(1, +rounds || 1), t: mmss(timed), r: repsCount })
          : $t('routineTotal', { n: steps.length * Math.max(1, +rounds || 1), t: mmss(timed) })}
      </div>
    {/if}
    <label>{$t('routineLink')}<input bind:value={link} placeholder="https://…" autocapitalize="off" /></label>
    {#if /^https?:\/\/\S+$/i.test(link.trim())}<a class="small link" href={link.trim()} target="_blank" rel="noopener noreferrer">{link.trim()}</a>{/if}
    <label>{$t('notes')}<textarea bind:value={notes} rows="2"></textarea></label>
    {#if routine}
      <div class="row">
        <button type="button" class="danger" onclick={remove}>{$t('delete')}</button>
        <button type="button" class="grow" onclick={duplicate}>{$t('duplicate')}</button>
        <button type="button" class="grow" onclick={exportIt}>{$t('exportRoutine')}</button>
      </div>
    {/if}
    <div class="row">
      <button type="submit" class="grow" disabled={!steps.length}>{$t('save')}</button>
      <button type="button" class="primary grow" disabled={!steps.length} onclick={() => save(true)}>{$t('run')}</button>
    </div>
  </form>
</Sheet>

<style>
  textarea { min-height: 110px; font-size: 16px; }
  label textarea[rows='2'] { min-height: 60px; }
  .steps { margin: 0; padding: 8px 8px 8px 36px; display: grid; gap: 4px; font-size: 15px; }
  .steps .rest { color: var(--muted); }
  .sec { font-variant-numeric: tabular-nums; font-weight: 700; }
  .center { text-align: center; }
  .link { color: var(--accent); overflow-wrap: anywhere; margin-top: -6px; }
</style>
