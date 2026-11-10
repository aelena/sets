<script>
  import { onMount, onDestroy } from 'svelte'
  import Icon from './Icon.svelte'
  import { repo, notify } from '../lib/store.js'
  import { settings } from '../lib/settings.js'
  import { t } from '../lib/i18n.js'
  import { nameOf } from '../lib/names.js'
  import { schedule, totalSeconds, position, runMs, pause, resume, goTo, beeper, intervalRunning, stepName, byReps } from '../lib/intervals.js'

  /**
   * Full-screen interval timer: the current step and its countdown big, the next step below.
   * The last 5 seconds of a step flash; three short beeps count down and a long one marks each
   * change. A step by reps ("50 crunches") has no countdown: the time spent counts up and the
   * person taps "Done, next". The end of the routine gets a small congratulations screen.
   * The screen stays on while it runs (App holds the wake lock for it).
   */
  let { routine, onclose } = $props()

  const lang = $derived($settings.lang)
  const title = $derived(nameOf(routine, lang))
  const plan = $derived(schedule({ steps: routine.steps, rounds: routine.rounds, restBetween: routine.restBetween ?? 0, prep: routine.prep ?? 5 }))
  const prepMs = $derived(plan[0]?.prep ? plan[0].seconds * 1000 : 0)
  const workSeconds = $derived(totalSeconds(plan.filter(s => !s.prep)))
  const repsSteps = $derived(plan.filter(byReps).length)
  let run = $state(null) // { start, pausedAt, pausedMs, index, stepAt }
  let finished = $state(null) // { seconds, complete } once it ends
  let tick = $state(Date.now())
  let beep = null

  onMount(() => {
    let raf
    const loop = () => { tick = Date.now(); raf = requestAnimationFrame(loop) }
    loop()
    return () => cancelAnimationFrame(raf)
  })
  onDestroy(() => intervalRunning.set(false))

  const pos = $derived(run ? position(run, plan, runMs(run, tick)) : { index: 0, left: byReps(plan[0]) ? null : plan[0].seconds * 1000, spent: 0, done: false })
  const step = $derived(plan[pos.index])
  const manual = $derived(byReps(step))
  const next = $derived(plan.slice(pos.index + 1).find(s => !s.prep) ?? null)
  const secs = $derived(manual ? null : Math.ceil(pos.left / 1000))
  const flash = $derived(!!run && !run.pausedAt && !pos.done && !manual && secs <= 5)
  const label = s => (s.prep ? $t('getReady') : s.rest ? stepName(s, lang) || $t('restStep') : stepName(s, lang) || '—')
  const amount = s => (byReps(s) ? `${s.reps} ${$t('repsWord')}` : `${s.seconds} s`)
  const workIndex = $derived(plan.slice(0, pos.index + 1).filter(s => !s.prep).length)
  const workCount = $derived(plan.filter(s => !s.prep).length)
  const fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
  const isLast = $derived(pos.index >= plan.length - 1)
  const link = $derived(/^https?:\/\/\S+$/i.test(routine.link?.trim() ?? '') ? routine.link.trim() : null)

  // sound: 3-2-1 short, a long one on every change, a longer one at the end
  let lastSec = null, lastIndex = 0
  $effect(() => {
    if (!run || run.pausedAt) return
    if (pos.done) { if (finished == null) { beep?.(1320, 600); end(Math.round((pos.stepAt - prepMs) / 1000), true) } return }
    if (pos.index !== lastIndex) { lastIndex = pos.index; lastSec = null; beep?.(1100, 350) }
    if (secs !== lastSec) { lastSec = secs; if (secs != null && secs <= 3 && secs >= 1) beep?.(660, 120) }
  })

  function start() {
    beep = beeper() // created on the tap: iOS only plays sound started by a gesture
    run = { start: Date.now(), pausedAt: null, pausedMs: 0, index: 0, stepAt: 0 }
    lastIndex = 0
    intervalRunning.set(true)
  }
  const toggle = () => { run = run.pausedAt ? resume(run) : pause(run) }
  /** Skip, or "Done" on a step by reps: past the last step the routine is complete. */
  const advance = () => { run = goTo(run, pos.index + 1) }
  function end(seconds, complete = false) {
    finished = { seconds: seconds ?? Math.max(0, Math.round((runMs(run, Date.now()) - prepMs) / 1000)), complete }
    run = run ? pause(run) : run
    intervalRunning.set(false)
  }
  async function log() {
    await repo.logIntervals({ name: title, seconds: finished.seconds })
    notify(`${$t('logged')} · ${title} ${fmt(finished.seconds)}`)
    onclose()
  }
</script>

<div class="runner" class:rest={!finished && (step.rest || step.prep)} class:flash role="dialog" aria-modal="true" aria-label={title}>
  <div class="top">
    <strong class="grow">{title}</strong>
    <button class="icon ghost" aria-label={$t('close')} onclick={onclose}><Icon name="x" /></button>
  </div>

  {#if finished}
    <div class="center grow" class:congrats={finished.complete} data-testid="interval-end">
      {#if finished.complete}
        <div class="party" aria-hidden="true">🎉</div>
        <div class="name">{$t('congrats')}</div>
        <div class="sub">{$t('congratsDone', { name: title })}</div>
      {:else}
        <div class="name">{$t('intervalsDone')}</div>
      {/if}
      <div class="time" data-testid="interval-total">{fmt(finished.seconds)}</div>
      {#if finished.complete}<div class="muted">{$t('congratsStats', { s: workCount, r: Math.max(1, routine.rounds ?? 1) })}</div>{/if}
    </div>
    <div class="buttons">
      <button class="big" onclick={onclose}>{$t('close')}</button>
      <button class="big primary" onclick={log} disabled={!finished.seconds}>{$t('logIt')}</button>
    </div>
  {:else}
    <div class="meta small">
      {#if !step.prep}<span>{workIndex}/{workCount}</span>{/if}
      {#if routine.rounds > 1}<span>{$t('round', { r: step.round, n: routine.rounds })}</span>{/if}
    </div>
    <div class="center grow">
      <div class="name" data-testid="interval-name">{label(step)}</div>
      {#if !run}
        <div class="time" data-testid="interval-time">{fmt(workSeconds)}</div>
        {#if repsSteps}<div class="muted">+ {repsSteps} × {$t('repsWord')}</div>{/if}
        {#if routine.notes}<div class="muted notes">{routine.notes}</div>{/if}
        {#if link}<a class="small link" href={link} target="_blank" rel="noopener noreferrer">{link}</a>{/if}
      {:else if manual}
        <div class="time" data-testid="interval-time">{step.reps}</div>
        <div class="reps-word">{$t('repsWord')} · <span class="up" data-testid="interval-spent">{fmt(Math.floor(pos.spent / 1000))}</span></div>
      {:else}
        <div class="time" data-testid="interval-time">{secs}</div>
      {/if}
      {#if next}<div class="next" data-testid="interval-next"><span class="muted">{$t('next')}:</span> {label(next)} · {amount(next)}</div>{/if}
    </div>
    <div class="buttons">
      {#if !run}
        <button class="big" onclick={onclose}>{$t('cancel')}</button>
        <button class="big primary" onclick={start}>{$t('start')}</button>
      {:else if manual}
        <button class="big primary wide" onclick={advance} disabled={!!run.pausedAt}>{isLast ? $t('doneFinish') : $t('doneNext')}</button>
        <button class="big" onclick={toggle}>{run.pausedAt ? $t('resume') : $t('pauseRun')}</button>
        <button class="big danger" onclick={() => end()}>{$t('finish')}</button>
      {:else}
        <button class="big" onclick={toggle}>{run.pausedAt ? $t('resume') : $t('pauseRun')}</button>
        <button class="big" onclick={advance}>{$t('skipStep')}</button>
        <button class="big danger wide" onclick={() => end()}>{$t('finish')}</button>
      {/if}
    </div>
  {/if}
</div>

<style>
  .runner {
    position: fixed; inset: 0; z-index: 30; background: var(--bg); display: flex; flex-direction: column; gap: 12px;
    padding: calc(env(safe-area-inset-top) + 12px) 16px calc(env(safe-area-inset-bottom) + 16px);
  }
  .runner.rest { background: var(--soft); }
  .top { display: flex; align-items: center; gap: 8px; font-size: 17px; }
  .meta { display: flex; justify-content: space-between; color: var(--muted); font-variant-numeric: tabular-nums; }
  .center { display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; gap: 12px; }
  .name { font-size: min(10vw, 52px); font-weight: 700; line-height: 1.1; overflow-wrap: anywhere; }
  .time { font-size: min(42vw, 220px); font-weight: 700; font-variant-numeric: tabular-nums; line-height: 1; letter-spacing: -0.03em; }
  .flash .time { color: var(--flame); animation: blink 0.5s steps(1) infinite; }
  .next { font-size: 20px; }
  .buttons { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  .big { min-height: 64px; font-size: 18px; border-radius: 999px; }
  .wide { grid-column: 1 / -1; }
  .reps-word { font-size: 22px; font-weight: 700; color: var(--muted); }
  .up { font-variant-numeric: tabular-nums; }
  .notes { max-width: 32em; white-space: pre-line; }
  .link { color: var(--accent); overflow-wrap: anywhere; }
  .sub { font-size: 20px; }
  .party { font-size: 72px; line-height: 1; }
  .congrats .party { animation: pop 0.6s ease-out both; }
  .congrats .time { color: var(--ok); }
  @keyframes blink { 50% { opacity: 0.25; } }
  @keyframes pop { 0% { transform: scale(0.2) rotate(-20deg); opacity: 0; } 70% { transform: scale(1.2) rotate(8deg); opacity: 1; } 100% { transform: scale(1) rotate(0); } }
  @media (prefers-reduced-motion: reduce) { .flash .time, .congrats .party { animation: none; } }
</style>
