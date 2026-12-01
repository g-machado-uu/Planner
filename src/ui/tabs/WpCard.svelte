<script lang="ts">
  import { ArrowDown, ArrowUp, Diamond, Plus, Settings2, Trash2, X } from '@lucide/svelte';
  import { computeCodes, periodLabel } from '../../model/codes';
  import { addEvent, addMilestone, addTask, deleteWP, moveItem } from '../../model/ops';
  import { wpSpan } from '../../model/spans';
  import { fmtPM } from '../../model/doc-table';
  import { wpEffort } from '../../model/tables';
  import type { WorkPackage } from '../../model/types';
  import { wpColour } from '../../layout/gantt-layout';
  import { textOn } from '../../themes/colour';
  import { store } from '../../store/project.svelte';
  import ColourInput from '../controls/ColourInput.svelte';
  import Help from '../controls/Help.svelte';
  import PeriodSelect from '../controls/PeriodSelect.svelte';
  import RowMenu from '../controls/RowMenu.svelte';
  import MilestoneRow from './MilestoneRow.svelte';
  import TaskRow from './TaskRow.svelte';

  let { wp, index }: { wp: WorkPackage; index: number } = $props();
  const p = $derived(store.project);
  const complete = $derived(p.mode === 'complete');
  const codes = $derived(computeCodes(p));
  const code = $derived(codes.wp.get(wp.id) ?? '');
  const tasks = $derived(p.tasks.filter((t) => t.wpId === wp.id));
  const ms = $derived(p.milestones.filter((m) => m.wpId === wp.id));
  const evs = $derived(p.events.filter((e) => e.wpId === wp.id && !e.taskId));
  const colour = $derived(wpColour(p, index, wp.colour));
  const span = $derived(wpSpan(p, wp));
  const pm = $derived(wpEffort(p, wp));
  const noun = $derived(complete ? 'work package' : 'phase');
  const name = $derived(code || wp.title || noun);
  const folded = $derived(store.ui.collapsed.includes(wp.id));
  const selected = $derived(store.selected?.kind === 'wp' && store.selected.id === wp.id);
  let settings = $state(false);
  let el: HTMLElement;

  const facts = $derived(
    [
      span ? `${periodLabel(p, span.start)}–${periodLabel(p, span.end)}` : 'No dates yet',
      complete && wp.lead ? `lead ${wp.lead}` : '',
      complete && pm ? `${fmtPM(pm)} person-months` : '',
      `${tasks.length} task${tasks.length === 1 ? '' : 's'}`,
      ms.length ? `${ms.length} milestone${ms.length === 1 ? '' : 's'}` : '',
    ]
      .filter(Boolean)
      .join(' · '),
  );

  function fold(on: boolean) {
    store.ui.collapsed = on ? [...store.ui.collapsed, wp.id] : store.ui.collapsed.filter((x) => x !== wp.id);
  }

  // Opening a task from the page unfolds its work package.
  $effect(() => {
    const s = store.selected;
    if (!store.reveal || !s) return;
    const mine =
      (s.kind === 'task' && p.tasks.some((t) => t.id === s.id && t.wpId === wp.id)) ||
      (s.kind === 'milestone' && p.milestones.some((m) => m.id === s.id && m.wpId === wp.id));
    if (mine && store.ui.collapsed.includes(wp.id)) fold(false);
    if (s.kind === 'wp' && s.id === wp.id) el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });

  function remove() {
    const n = tasks.length;
    store.removed(`Deleted ${name}${n ? ` and its ${n} task${n === 1 ? '' : 's'}` : ''}.`, () => deleteWP(p, wp.id));
  }

  function setEffort(partnerId: string, v: number) {
    wp.effort = { ...(wp.effort ?? {}), [partnerId]: Number.isFinite(v) && v > 0 ? v : 0 };
  }
</script>

<article class="wp" class:folded class:sel={selected} bind:this={el} style="--wp:#{colour}; --wp-ink:#{textOn(colour)}" aria-label="{complete ? 'Work package' : 'Phase'} {name}">
  <button class="spine" aria-expanded={!folded} aria-label="{folded ? 'Unfold' : 'Fold'} {name}" title={folded ? 'Unfold' : 'Fold to the spine'} onclick={() => fold(!folded)}>
    <span class="stamp">{code || (complete ? '' : `P${index + 1}`)}</span>
  </button>
  <div class="body">
    <div class="head" onfocusin={() => store.select({ kind: 'wp', id: wp.id })}>
      <input class="title" type="text" bind:value={wp.title} placeholder="{noun} title" aria-label="Title of {name}" />
      <ColourInput bind:value={wp.colour} auto={colour} label="Colour of {name}" />
      <button class="btn icon sm" class:on={settings} aria-expanded={settings} aria-label="Settings of {name}" title="Code, lead, person-months, dates, markers" onclick={() => (settings = !settings)}
        ><Settings2 size={16} /></button
      >
      <RowMenu
        label="Actions for {name}"
        items={[
          { label: 'Move up', icon: ArrowUp, disabled: index === 0, run: () => moveItem(p.wps, wp.id, -1) },
          { label: 'Move down', icon: ArrowDown, disabled: index === p.wps.length - 1, run: () => moveItem(p.wps, wp.id, 1) },
          { label: `Delete ${noun}`, icon: Trash2, danger: true, run: remove },
        ]}
      />
    </div>
    <p class="facts num">{facts}</p>

    {#if settings}
      <div class="settings">
        <div class="row">
          <label class="field grow">Short title <input type="text" bind:value={wp.shortTitle} placeholder={wp.title} /></label>
          {#if complete}
            <label class="field" style="width: 6.5em">Code
              <input
                type="text"
                value={wp.code ?? ''}
                placeholder={code || 'auto'}
                oninput={(e) => {
                  const v = (e.currentTarget as HTMLInputElement).value;
                  wp.code = v === '' ? undefined : v;
                }}
              />
            </label>
            <label class="field" style="width: 6.5em">Objective <input type="text" bind:value={wp.objective} placeholder="(O1)" /></label>
          {/if}
        </div>
        {#if complete}
          <div class="row">
            <label class="field grow">Lead partner <input type="text" bind:value={wp.lead} list="planner-partners" /></label>
            {#if !p.partners.length}
              <label class="field" style="width: 9em">Person-months <input type="number" min="0" step="0.5" bind:value={wp.personMonths} /></label>
            {/if}
          </div>
          {#if p.partners.length}
            <div class="sub">
              <div class="lab">Person-months by partner <Help text="Effort each partner puts into this work package. They add up to the person-months table (Tables section)." /></div>
              <div class="effort">
                {#each p.partners as pt (pt.id)}
                  <label class="field">{pt.short || pt.name}
                    <input type="number" min="0" step="0.5" value={wp.effort?.[pt.id] ?? ''} oninput={(e) => setEffort(pt.id, +(e.currentTarget as HTMLInputElement).value)} />
                  </label>
                {/each}
                <span class="total num">= {fmtPM(pm) || '0'}</span>
              </div>
            </div>
          {/if}
          <label class="check small">
            <input type="checkbox" checked={wp.code === ''} onchange={(e) => (wp.code = (e.currentTarget as HTMLInputElement).checked ? '' : undefined)} />
            No number (for example management)
          </label>
        {/if}
        <div class="row center">
          <label class="check small">
            <input type="checkbox" checked={!!wp.span} onchange={(e) => (wp.span = (e.currentTarget as HTMLInputElement).checked ? { ...(span ?? { start: 1, end: p.duration }) } : undefined)} />
            Set the bar's dates by hand
          </label>
          <Help text="By default the {noun} bar spans all of its tasks." />
          {#if wp.span}
            <PeriodSelect bind:value={wp.span.start} label="Bar start" /> <span class="muted">–</span> <PeriodSelect bind:value={wp.span.end} min={wp.span.start} label="Bar end" />
          {/if}
        </div>
        <div class="sub">
          <div class="lab">Markers on the {noun} row <span class="muted">(meetings, kick-off…)</span></div>
          {#each evs as e (e.id)}
            <div class="item">
              <input type="text" bind:value={e.label} style="width: 5.5em" placeholder="KO" aria-label="Label" />
              <input class="grow" type="text" bind:value={e.title} placeholder="Meaning, for the legend" aria-label="Meaning" />
              <PeriodSelect bind:value={e.period} label="When" />
              <select bind:value={e.style} aria-label="Look"><option value="outline">Outline</option><option value="filled">Filled</option></select>
              <button class="btn icon sm danger" aria-label="Delete marker {e.label}" title="Delete" onclick={() => (p.events = p.events.filter((x) => x.id !== e.id))}><X size={15} /></button>
            </div>
          {/each}
          <div><button class="btn add sm" onclick={() => addEvent(p, { wpId: wp.id })}><Plus size={15} />Marker</button></div>
        </div>
      </div>
    {/if}

    {#if !folded}
      <div class="rows">
        {#each tasks as t (t.id)}
          <TaskRow task={t} />
        {/each}
        {#each ms as m (m.id)}
          <MilestoneRow ms={m} {colour} />
        {/each}
      </div>
      <div class="adds">
        <button class="btn quiet sm" onclick={() => addTask(p, wp.id)}><Plus size={15} />Task</button>
        <button class="btn quiet sm" onclick={() => addMilestone(p, wp.id)}><Diamond size={14} />{complete ? 'Milestone' : 'Milestone or deadline'}</button>
      </div>
    {/if}
  </div>
</article>

<style>
  .wp {
    display: grid;
    grid-template-columns: 34px minmax(0, 1fr);
    margin-bottom: 12px;
    border-radius: var(--r-2);
    background: var(--leaf);
    box-shadow: var(--lift);
    overflow: clip;
    transition: box-shadow 180ms var(--ease);
  }
  .wp.sel {
    box-shadow:
      0 0 0 2px var(--gilt-ring),
      var(--lift);
  }
  /* The spine: cloth in the WP colour, stamped with its code. */
  .spine {
    display: flex;
    align-items: flex-start;
    justify-content: center;
    padding: 14px 0;
    border: 0;
    background: var(--wp);
    color: var(--wp-ink);
    cursor: pointer;
    transition: filter 150ms var(--ease);
  }
  .spine:hover {
    filter: brightness(1.08) saturate(1.05);
  }
  .spine:focus-visible {
    outline-offset: -4px;
    outline-color: var(--wp-ink);
  }
  .stamp {
    writing-mode: vertical-rl;
    transform: rotate(180deg);
    font-size: 11.5px;
    font-weight: 750;
    letter-spacing: 0.16em;
    text-transform: uppercase;
    white-space: nowrap;
  }
  .wp.folded .spine {
    align-items: center;
    padding: 0;
  }
  .wp.folded .stamp {
    writing-mode: horizontal-tb;
    transform: none;
    font-size: 10.5px;
    letter-spacing: 0.08em;
  }
  .body {
    min-width: 0;
    padding: 10px 12px 8px 12px;
  }
  .wp.folded .body {
    padding-bottom: 10px;
  }
  .head {
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .title {
    flex: 1;
    min-width: 0;
    height: 34px;
    margin-left: -6px;
    padding: 0 6px;
    border-color: transparent;
    background: transparent;
    font-size: 15.5px;
    font-weight: 650;
    letter-spacing: -0.005em;
  }
  .title:hover {
    border-color: var(--rule-2);
    background: var(--well);
  }
  .btn.on {
    background: var(--action-wash);
    color: var(--ink);
  }
  .facts {
    margin: 0 0 6px;
    font-size: 12.5px;
    color: var(--ink-3);
  }
  .wp.folded .facts {
    margin: 0;
  }
  .rows {
    margin-top: 4px;
  }
  .adds {
    display: flex;
    gap: 4px;
    margin: 6px -6px 0;
    padding-top: 6px;
    border-top: 1px solid var(--rule);
  }
  .settings {
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin: 6px 0 10px;
    padding: 14px;
    border-radius: var(--r-2);
    background: var(--endpaper);
    box-shadow: inset 0 0 0 1px var(--rule);
  }
  .sub {
    display: flex;
    flex-direction: column;
    gap: 7px;
  }
  .lab {
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 12.5px;
    font-weight: 600;
    color: var(--ink-2);
  }
  .item {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .effort {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: 8px;
  }
  .effort input {
    width: 5.5em;
  }
  .total {
    height: 32px;
    line-height: 32px;
    font-weight: 650;
  }
</style>
