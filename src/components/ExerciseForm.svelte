<script>
  import { untrack } from 'svelte'
  import { t } from '../lib/i18n.js'
  import { groups } from '../lib/store.js'
  import { MUSCLES, MIN_SETS } from '../lib/seed.js'
  import { settings } from '../lib/settings.js'
  import { nameOf } from '../lib/names.js'
  import { fullBodyByName } from '../lib/summary.js'

  /** `exercise` null creates a new one. */
  let { exercise = null, onsave, oncancel, ondelete = null } = $props()
  // the form edits a copy; nothing is written until Save
  let f = $state(untrack(() => ({ name: '', type: 'reps', sets: MIN_SETS, reps: 10, seconds: 30, desc: '', link: '', ...exercise,
    kg: exercise?.kg ?? '', lifts: exercise?.lifts ?? '', bodyLoad: typeof exercise?.bodyLoad === 'boolean' ? exercise.bodyLoad : null, perSide: !!exercise?.perSide, muscles: [...(exercise?.muscles ?? [])], nameEs: exercise?.names?.es ?? '' })))
  const inGroups = $derived(exercise ? ($groups ?? []).filter(g => g.exerciseIds.includes(exercise.id)).map(g => nameOf(g, $settings.lang)) : [])

  // body weight in the kg totals: what the name says (pull-ups, dips) until the switch is touched
  const byName = $derived(fullBodyByName(f.name) || fullBodyByName(f.nameEs))
  const toggle = m => (f.muscles = f.muscles.includes(m) ? f.muscles.filter(x => x !== m) : [...f.muscles, m])

  const submit = e => {
    e.preventDefault()
    if (!f.name.trim()) return
    const { nameEs, ...rest } = f
    // the body-weight switch is stored only when it differs from what the name says
    const bodyLoad = f.bodyLoad == null || f.bodyLoad === byName ? null : f.bodyLoad
    onsave({ ...rest, bodyLoad, names: { ...exercise?.names, es: nameEs.trim() }, kg: f.kg === '' ? null : f.kg, lifts: f.lifts === '' ? null : f.lifts, reps: f.type === 'reps' ? f.reps : null, seconds: f.type === 'time' ? f.seconds : null })
  }
</script>

<form class="stack" onsubmit={submit}>
  <label>{$t('name')}<input bind:value={f.name} required /></label>
  <label>{$t('nameEs')}<input bind:value={f.nameEs} /></label>
  <div class="segmented" role="group" aria-label={$t('type')}>
    <button type="button" aria-pressed={f.type === 'reps'} onclick={() => (f.type = 'reps')}>{$t('typeReps')}</button>
    <button type="button" aria-pressed={f.type === 'time'} onclick={() => (f.type = 'time')}>{$t('typeTime')}</button>
  </div>
  <div class="row">
    <label class="grow">{$t('targetSets')}<input type="number" inputmode="numeric" min="1" bind:value={f.sets} /></label>
    {#if f.type === 'reps'}
      <label class="grow">{$t('targetReps')}<input type="number" inputmode="numeric" min="0" bind:value={f.reps} /></label>
    {:else}
      <label class="grow">{$t('targetSeconds')}<input type="number" inputmode="numeric" min="0" bind:value={f.seconds} /></label>
    {/if}
    <label class="grow">{$t('weight')}<input type="number" inputmode="decimal" min="0" step="0.5" bind:value={f.kg} placeholder="—" /></label>
  </div>
  <label class="check"><input type="checkbox" bind:checked={f.perSide} /> {$t('perSide')}</label>
  {#if f.perSide && f.type === 'reps'}<div class="muted small">{$t('perSideHint')}</div>{/if}
  {#if f.type === 'reps'}
    <label>{$t('lifts')}<input type="number" inputmode="numeric" min="1" step="1" bind:value={f.lifts} placeholder="1" /></label>
    <div class="muted small">{$t('liftsHint')}</div>
    <label class="check"><input type="checkbox" checked={f.bodyLoad ?? byName} onchange={e => (f.bodyLoad = e.currentTarget.checked)} /> {$t('bodyLoad')}</label>
    <div class="muted small">{$t('bodyLoadHint')}</div>
  {/if}
  <div class="stack tight">
    <span class="muted small">{$t('muscles')}</span>
    <div class="chips" role="group" aria-label={$t('muscles')}>
      {#each MUSCLES as m}
        <button type="button" class="chip" aria-pressed={f.muscles.includes(m)} onclick={() => toggle(m)}>{$t(`mu_${m}`)}</button>
      {/each}
    </div>
  </div>
  <label>{$t('description')}<textarea bind:value={f.desc}></textarea></label>
  <label>{$t('link')}<input type="url" inputmode="url" bind:value={f.link} placeholder="https://youtube.com/…" /></label>
  {#if inGroups.length}<div class="muted small">{$t('inGroups')}: {inGroups.join(', ')}</div>{/if}
  <div class="row">
    {#if ondelete}<button type="button" class="danger" onclick={ondelete}>{$t('delete')}</button>{/if}
    <span class="grow"></span>
    <button type="button" onclick={oncancel}>{$t('cancel')}</button>
    <button type="submit" class="primary">{$t('save')}</button>
  </div>
</form>

<style>
  .check { display: flex; align-items: center; gap: 8px; color: var(--fg); font-size: 15px; }
  .check input { width: 22px; min-height: 22px; }
  textarea { min-height: 80px; }
  .tight { gap: 6px; }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; }
  .chip { min-height: 36px; padding: 0 12px; border-radius: 999px; font-size: 14px; }
  .chip[aria-pressed='true'] { background: var(--fg); color: var(--bg); border-color: var(--fg); font-weight: 700; }
</style>
