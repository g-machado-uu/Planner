<script lang="ts">
  import { computeCodes } from '../../model/codes';
  import { addDeliverable, addEvent, deleteTask, moveTask } from '../../model/ops';
  import type { Task } from '../../model/types';
  import { store } from '../../store/project.svelte';
  import DepsEditor from '../controls/DepsEditor.svelte';
  import Help from '../controls/Help.svelte';
  import PeriodSelect from '../controls/PeriodSelect.svelte';

  let { task }: { task: Task } = $props();
  let expanded = $state(false);
  const p = $derived(store.project);
  const codes = $derived(computeCodes(p));
  const complete = $derived(p.mode === 'complete');
  const dels = $derived(p.deliverables.filter((d) => d.taskId === task.id));
  const evs = $derived(p.events.filter((e) => e.taskId === task.id));
  const issues = $derived(task.segments.some((s) => s.start > s.end));
  const extras = $derived(dels.length + evs.length + task.deps.length + task.segments.length - 1);

  function fixEnd() {
    const s = task.segments[0];
    if (s.end < s.start) s.end = s.start;
  }
</script>

<div class="task" class:open={expanded}>
  <div class="line">
    {#if codes.task.get(task.id)}<span class="code">{codes.task.get(task.id)}</span>{/if}
    <input class="grow title" type="text" bind:value={task.title} placeholder="Task title" aria-label="Task title" />
    <PeriodSelect bind:value={task.segments[0].start} title="Start" />
    <span class="muted small">to</span>
    <PeriodSelect bind:value={task.segments[0].end} min={task.segments[0].start} title="End" />
    <button class="icon ghost more" title="More: deliverables, dependencies, short title…" aria-expanded={expanded} onclick={() => (expanded = !expanded)}>
      {expanded ? '▾' : '▸'}{#if extras > 0 && !expanded}<span class="badge">{extras}</span>{/if}
    </button>
    <button class="icon ghost" title="Move up" onclick={() => moveTask(p, task.id, -1)}>↑</button>
    <button class="icon ghost" title="Move down" onclick={() => moveTask(p, task.id, 1)}>↓</button>
    <button class="icon ghost danger" title="Delete task" onclick={() => deleteTask(p, task.id)}>✕</button>
  </div>
  {#if issues}<p class="hint warn" role="alert">The end is before the start. <button class="ghost small" onclick={fixEnd}>Fix</button></p>{/if}

  {#if expanded}
    <div class="details">
      <div class="row">
        <label class="field grow">Short title <span class="muted">(used when space is tight)</span>
          <input type="text" bind:value={task.shortTitle} placeholder={task.title} />
        </label>
        {#if complete}
          <label class="field" style="width: 9em">Code
            <input
              type="text"
              value={task.code ?? ''}
              placeholder={codes.task.get(task.id) || 'auto'}
              oninput={(e) => {
                const v = (e.currentTarget as HTMLInputElement).value;
                task.code = v === '' ? undefined : v;
              }}
            />
          </label>
          <label class="field" style="width: 9em">Lead
            <input type="text" bind:value={task.lead} placeholder="Partner" />
          </label>
        {/if}
      </div>

      <div class="sub">
        <div class="small muted head">Active periods <Help text="Most tasks run continuously. If a task pauses and restarts (e.g. two field campaigns), add another period: it is drawn on the same row." /></div>
        {#each task.segments.slice(1) as seg, i (i)}
          <div class="row">
            <PeriodSelect bind:value={seg.start} /> <span class="muted small">to</span> <PeriodSelect bind:value={seg.end} min={seg.start} />
            <button class="icon ghost danger" title="Remove this period" onclick={() => task.segments.splice(i + 1, 1)}>✕</button>
          </div>
        {/each}
        <div><button class="add small" onclick={() => task.segments.push({ start: Math.min(p.duration, task.segments[task.segments.length - 1].end + 1), end: p.duration })}>+ Add another active period</button></div>
      </div>

      {#if complete}
        <div class="sub">
          <div class="small muted head">Deliverables on this task <Help text="Drawn as a coloured cell in the period it is due, labelled with its code (D1.1, D1.2…). Codes are numbered automatically within the work package by due date." /></div>
          {#each dels as d (d.id)}
            <div class="row item">
              <span class="code">{codes.deliverable.get(d.id)}</span>
              <input class="grow" type="text" bind:value={d.title} placeholder="Deliverable title" />
              <PeriodSelect bind:value={d.period} title="Due" />
              <select bind:value={d.type} title="Type">
                <option value="report">Report</option>
                <option value="software">Software</option>
                <option value="dataset">Dataset</option>
                <option value="publication">Publication</option>
                <option value="prototype">Prototype</option>
                <option value="other">Other</option>
              </select>
              <button class="icon ghost danger" title="Delete deliverable" onclick={() => (p.deliverables = p.deliverables.filter((x) => x.id !== d.id))}>✕</button>
            </div>
          {/each}
          <div><button class="add small" onclick={() => addDeliverable(p, task.id, null)}>+ Deliverable</button></div>
        </div>
      {/if}

      <div class="sub">
        <div class="small muted head">Labels on this row <Help text="Short markers such as papers (J1, C2), outreach events or a website launch. Explain abbreviations in Style & page → Legend." /></div>
        {#each evs as e (e.id)}
          <div class="row item">
            <input type="text" bind:value={e.label} style="width: 6em" placeholder="J1" aria-label="Label" />
            <input class="grow" type="text" bind:value={e.title} placeholder="Meaning, for the legend (optional)" />
            <PeriodSelect bind:value={e.period} />
            <select bind:value={e.style} title="Look">
              <option value="filled">Filled</option>
              <option value="outline">Outline</option>
            </select>
            <button class="icon ghost danger" title="Delete" onclick={() => (p.events = p.events.filter((x) => x.id !== e.id))}>✕</button>
          </div>
        {/each}
        <div><button class="add small" onclick={() => addEvent(p, { taskId: task.id })}>+ Label</button></div>
      </div>

      <div class="sub"><DepsEditor ownerId={task.id} bind:deps={task.deps} /></div>
    </div>
  {/if}
</div>

<style>
  .task {
    border-top: 1px solid var(--line);
    padding: 6px 0;
  }
  .line {
    display: flex;
    gap: 6px;
    align-items: center;
  }
  .title {
    min-width: 8em;
  }
  .code {
    font-weight: 700;
    font-size: 12px;
    min-width: 3.2em;
    color: var(--muted);
  }
  .details {
    margin: 8px 0 4px 10px;
    padding: 10px;
    background: var(--panel-2);
    border-radius: 6px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .sub {
    display: flex;
    flex-direction: column;
    gap: 5px;
  }
  .head {
    display: flex;
    gap: 4px;
    align-items: center;
  }
  .item {
    align-items: center;
  }
  .more {
    position: relative;
  }
  .badge {
    font-size: 10px;
    background: var(--accent-soft);
    color: var(--accent);
    border-radius: 999px;
    padding: 0 5px;
    margin-left: 2px;
  }
  .warn {
    color: var(--warn);
  }
</style>
