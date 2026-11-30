<script lang="ts">
  import { computeCodes } from '../../model/codes';
  import { addEvent, addMilestone, addTask, deleteWP, moveItem } from '../../model/ops';
  import { wpSpan } from '../../model/spans';
  import type { WorkPackage } from '../../model/types';
  import { wpColour } from '../../layout/gantt-layout';
  import { store } from '../../store/project.svelte';
  import ColourInput from '../controls/ColourInput.svelte';
  import Help from '../controls/Help.svelte';
  import PeriodSelect from '../controls/PeriodSelect.svelte';
  import MilestoneRow from './MilestoneRow.svelte';
  import TaskRow from './TaskRow.svelte';

  let { wp, index }: { wp: WorkPackage; index: number } = $props();
  const p = $derived(store.project);
  const complete = $derived(p.mode === 'complete');
  const codes = $derived(computeCodes(p));
  const tasks = $derived(p.tasks.filter((t) => t.wpId === wp.id));
  const ms = $derived(p.milestones.filter((m) => m.wpId === wp.id));
  const evs = $derived(p.events.filter((e) => e.wpId === wp.id && !e.taskId));
  const colour = $derived(wpColour(p, index, wp.colour));
  const span = $derived(wpSpan(p, wp));
  let expanded = $state(false);
  let collapsed = $state(false);
  const noun = $derived(complete ? 'work package' : 'phase');

  function remove() {
    if (tasks.length && !confirm(`Delete “${wp.title}” and its ${tasks.length} task(s)?`)) return;
    deleteWP(p, wp.id);
  }
</script>

<div class="card" style="--wp: #{colour}">
  <div class="head">
    <button class="icon ghost" title={collapsed ? 'Expand' : 'Collapse'} onclick={() => (collapsed = !collapsed)}>{collapsed ? '▸' : '▾'}</button>
    {#if codes.wp.get(wp.id)}<span class="code">{codes.wp.get(wp.id)}</span>{/if}
    <input class="grow title" type="text" bind:value={wp.title} placeholder="{noun} title" aria-label="{noun} title" />
    <ColourInput bind:value={wp.colour} auto={colour} />
    <button class="icon ghost" title="Settings" aria-expanded={expanded} onclick={() => (expanded = !expanded)}>⚙</button>
    <button class="icon ghost" title="Move up" onclick={() => moveItem(p.wps, wp.id, -1)}>↑</button>
    <button class="icon ghost" title="Move down" onclick={() => moveItem(p.wps, wp.id, 1)}>↓</button>
    <button class="icon ghost danger" title="Delete {noun}" onclick={remove}>✕</button>
  </div>
  {#if expanded}
    <div class="details">
      <div class="row">
        <label class="field grow">Short title <input type="text" bind:value={wp.shortTitle} placeholder={wp.title} /></label>
        {#if complete}
          <label class="field" style="width: 7em">Code
            <input
              type="text"
              value={wp.code ?? ''}
              placeholder={codes.wp.get(wp.id) || 'auto'}
              oninput={(e) => {
                const v = (e.currentTarget as HTMLInputElement).value;
                wp.code = v === '' ? undefined : v;
              }}
            />
          </label>
          <label class="field" style="width: 7em">Objective <input type="text" bind:value={wp.objective} placeholder="(O1)" /></label>
        {/if}
      </div>
      {#if complete}
        <div class="row">
          <label class="field grow">Lead partner <input type="text" bind:value={wp.lead} /></label>
          <label class="field" style="width: 8em">Person-months <input type="number" min="0" step="0.5" bind:value={wp.personMonths} /></label>
          <label class="check small">
            <input type="checkbox" checked={wp.code === ''} onchange={(e) => (wp.code = (e.currentTarget as HTMLInputElement).checked ? '' : undefined)} />
            No number (e.g. management)
          </label>
        </div>
      {/if}
      <div class="row">
        <label class="check small">
          <input type="checkbox" checked={!!wp.span} onchange={(e) => (wp.span = (e.currentTarget as HTMLInputElement).checked ? { ...(span ?? { start: 1, end: p.duration }) } : undefined)} />
          Set the bar's dates by hand <Help text="By default the {noun} bar spans all of its tasks." />
        </label>
        {#if wp.span}
          <PeriodSelect bind:value={wp.span.start} /> <span class="muted small">to</span> <PeriodSelect bind:value={wp.span.end} min={wp.span.start} />
        {/if}
      </div>
      <div class="stack">
        <div class="small muted">Markers on the {noun} row (meetings, kick-off…)</div>
        {#each evs as e (e.id)}
          <div class="row" style="align-items:center">
            <input type="text" bind:value={e.label} style="width: 6em" placeholder="KO" aria-label="Label" />
            <input class="grow" type="text" bind:value={e.title} placeholder="Meaning, for the legend" />
            <PeriodSelect bind:value={e.period} />
            <select bind:value={e.style}><option value="outline">Outline</option><option value="filled">Filled</option></select>
            <button class="icon ghost danger" title="Delete" onclick={() => (p.events = p.events.filter((x) => x.id !== e.id))}>✕</button>
          </div>
        {/each}
        <div><button class="add small" onclick={() => addEvent(p, { wpId: wp.id })}>+ Marker</button></div>
      </div>
    </div>
  {/if}

  {#if !collapsed}
    <div class="body">
      {#each tasks as t (t.id)}
        <TaskRow task={t} />
      {/each}
      {#each ms as m (m.id)}
        <MilestoneRow ms={m} />
      {/each}
      <div class="actions">
        <button class="add" onclick={() => addTask(p, wp.id)}>+ Task</button>
        <button class="add" onclick={() => addMilestone(p, wp.id)}>+ {complete ? 'Milestone' : 'Milestone / deadline'}</button>
      </div>
    </div>
  {:else}
    <div class="small muted collapsed">{tasks.length} task(s), {ms.length} milestone(s)</div>
  {/if}
</div>

<style>
  .card {
    background: var(--panel);
    border: 1px solid var(--line);
    border-left: 5px solid var(--wp);
    border-radius: var(--radius);
    padding: 8px 10px;
    margin-bottom: 10px;
    box-shadow: var(--shadow);
  }
  .head {
    display: flex;
    gap: 6px;
    align-items: center;
  }
  .title {
    font-weight: 600;
  }
  .code {
    font-weight: 700;
    color: var(--muted);
    font-size: 12px;
  }
  .details {
    margin: 8px 0;
    padding: 10px;
    background: var(--panel-2);
    border-radius: 6px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .body {
    margin-top: 6px;
  }
  .actions {
    display: flex;
    gap: 8px;
    padding-top: 8px;
    border-top: 1px solid var(--line);
  }
  .collapsed {
    padding: 4px 0 0 32px;
  }
</style>
