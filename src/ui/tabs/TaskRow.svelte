<script lang="ts">
  import { ArrowDown, ArrowUp, ChevronRight, Copy, Plus, Trash2, TriangleAlert, X } from '@lucide/svelte';
  import { computeCodes } from '../../model/codes';
  import { addDeliverable, addEvent, deleteTask, duplicateTask, moveTask } from '../../model/ops';
  import { DELIVERABLE_TYPES } from '../../model/tables';
  import type { DeliverableType, Task } from '../../model/types';
  import { store } from '../../store/project.svelte';
  import DepsEditor from '../controls/DepsEditor.svelte';
  import Help from '../controls/Help.svelte';
  import PeriodSelect from '../controls/PeriodSelect.svelte';
  import RowMenu from '../controls/RowMenu.svelte';

  let { task }: { task: Task } = $props();
  let expanded = $state(false);
  let el: HTMLDivElement;
  const p = $derived(store.project);
  const codes = $derived(computeCodes(p));
  const code = $derived(codes.task.get(task.id) ?? '');
  const complete = $derived(p.mode === 'complete');
  const dels = $derived(p.deliverables.filter((d) => d.taskId === task.id));
  const evs = $derived(p.events.filter((e) => e.taskId === task.id));
  const backwards = $derived(task.segments.some((s) => s.start > s.end));
  const extras = $derived(dels.length + evs.length + task.deps.length + task.segments.length - 1);
  const selected = $derived(store.selected?.kind === 'task' && store.selected.id === task.id);
  const name = $derived(code || task.title || 'task');

  // Scroll into view when the page asks for this task.
  $effect(() => {
    if (store.reveal && selected) el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });

  function fixEnd() {
    for (const s of task.segments) if (s.end < s.start) s.end = s.start;
  }

  function onKey(e: KeyboardEvent) {
    if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault();
      moveTask(p, task.id, e.key === 'ArrowUp' ? -1 : 1);
    }
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div
  class="task"
  class:open={expanded}
  class:sel={selected}
  style:--code-w={complete ? '44px' : '16px'}
  bind:this={el}
  role="group"
  aria-label="Task {name}"
  onfocusin={() => store.select({ kind: 'task', id: task.id })}
  onkeydown={onKey}
>
  <div class="line">
    <span class="code num">{code}</span>
    <input class="title" type="text" bind:value={task.title} placeholder="Task title" aria-label="Title of task {code}" />
    <span class="when">
      <PeriodSelect bind:value={task.segments[0].start} label="Start of {name}" />
      <span class="dash" aria-hidden="true">–</span>
      <PeriodSelect bind:value={task.segments[0].end} min={task.segments[0].start} label="End of {name}" />
    </span>
    <button
      class="btn icon sm more"
      aria-expanded={expanded}
      aria-label="{expanded ? 'Hide' : 'Show'} details of {name}{extras ? ` (${extras} more)` : ''}"
      title="Deliverables, dependencies, short title…"
      onclick={() => (expanded = !expanded)}
    >
      {#if extras > 0 && !expanded}<span class="count num" aria-hidden="true">{extras}</span>{/if}
      <ChevronRight size={16} />
    </button>
    <span class="tools">
      <RowMenu
        label="Actions for {name}"
        items={[
          { label: 'Move up', icon: ArrowUp, hint: 'Alt+↑', run: () => moveTask(p, task.id, -1) },
          { label: 'Move down', icon: ArrowDown, hint: 'Alt+↓', run: () => moveTask(p, task.id, 1) },
          { label: 'Duplicate', icon: Copy, run: () => duplicateTask(p, task.id) },
          { label: 'Delete task', icon: Trash2, danger: true, run: () => store.removed(`Deleted ${name}.`, () => deleteTask(p, task.id)) },
        ]}
      />
    </span>
  </div>
  {#if backwards}
    <p class="warn" role="alert"><TriangleAlert size={15} /> The end is before the start. <button class="btn quiet sm" onclick={fixEnd}>Fix it</button></p>
  {/if}

  {#if expanded}
    <div class="details">
      <div class="row">
        <label class="field grow">Short title <span class="opt">(used when space is tight)</span>
          <input type="text" bind:value={task.shortTitle} placeholder={task.title} />
        </label>
        {#if complete}
          <label class="field" style="width: 7.5em">Code
            <input
              type="text"
              value={task.code ?? ''}
              placeholder={code || 'auto'}
              oninput={(e) => {
                const v = (e.currentTarget as HTMLInputElement).value;
                task.code = v === '' ? undefined : v;
              }}
            />
          </label>
          <label class="field" style="width: 7.5em">Lead
            <input type="text" bind:value={task.lead} placeholder="Partner" list="planner-partners" />
          </label>
        {/if}
      </div>

      <div class="sub">
        <div class="head">Active periods <Help text="Most tasks run continuously. If a task pauses and restarts (e.g. two field campaigns), add another period: it is drawn on the same row." /></div>
        {#each task.segments.slice(1) as seg, i (i)}
          <div class="item">
            <PeriodSelect bind:value={seg.start} label="Start of period {i + 2}" />
            <span class="dash" aria-hidden="true">–</span>
            <PeriodSelect bind:value={seg.end} min={seg.start} label="End of period {i + 2}" />
            <button class="btn icon sm danger" aria-label="Remove period {i + 2}" title="Remove this period" onclick={() => task.segments.splice(i + 1, 1)}><X size={15} /></button>
          </div>
        {/each}
        <div>
          <button class="btn add sm" onclick={() => task.segments.push({ start: Math.min(p.duration, task.segments[task.segments.length - 1].end + 1), end: p.duration })}
            ><Plus size={15} />Another active period</button
          >
        </div>
      </div>

      {#if complete}
        <div class="sub">
          <div class="head">Deliverables <Help text="Drawn as a coloured cell in the period it is due, labelled with its code (D1.1, D1.2…). Codes are numbered within the work package by due date. They also make up the deliverables table." /></div>
          {#each dels as d (d.id)}
            <div class="deliv">
              <div class="item">
                <span class="code num">{codes.deliverable.get(d.id)}</span>
                <input class="grow" type="text" bind:value={d.title} placeholder="Deliverable title" aria-label="Deliverable title" />
                <PeriodSelect bind:value={d.period} label="Due" />
                <button class="btn icon sm danger" aria-label="Delete deliverable {codes.deliverable.get(d.id)}" title="Delete deliverable" onclick={() => (p.deliverables = p.deliverables.filter((x) => x.id !== d.id))}
                  ><Trash2 size={15} /></button
                >
              </div>
              <div class="item meta">
                <select bind:value={d.type} aria-label="Type">
                  {#each Object.entries(DELIVERABLE_TYPES) as [k, v] (k)}<option value={k as DeliverableType}>{v}</option>{/each}
                </select>
                <select bind:value={d.dissemination} aria-label="Dissemination" title="Dissemination level">
                  <option value="PU">Public (PU)</option>
                  <option value="SEN">Sensitive (SEN)</option>
                  <option value="">Not stated</option>
                </select>
                <input class="grow" type="text" bind:value={d.lead} placeholder={task.lead || 'Lead partner'} aria-label="Lead partner" list="planner-partners" />
              </div>
            </div>
          {/each}
          <div><button class="btn add sm" onclick={() => addDeliverable(p, task.id, null)}><Plus size={15} />Deliverable</button></div>
        </div>
      {/if}

      <div class="sub">
        <div class="head">Labels on this row <Help text="Short markers such as papers (J1, C2), outreach events or a website launch. Explain abbreviations in Style & page → Legend." /></div>
        {#each evs as e (e.id)}
          <div class="item">
            <input type="text" bind:value={e.label} style="width: 5.5em" placeholder="J1" aria-label="Label" />
            <input class="grow" type="text" bind:value={e.title} placeholder="Meaning, for the legend (optional)" aria-label="Meaning" />
            <PeriodSelect bind:value={e.period} label="When" />
            <select bind:value={e.style} aria-label="Look">
              <option value="filled">Filled</option>
              <option value="outline">Outline</option>
            </select>
            <button class="btn icon sm danger" aria-label="Delete label {e.label}" title="Delete" onclick={() => (p.events = p.events.filter((x) => x.id !== e.id))}><X size={15} /></button>
          </div>
        {/each}
        <div><button class="btn add sm" onclick={() => addEvent(p, { taskId: task.id })}><Plus size={15} />Label</button></div>
      </div>

      <div class="sub"><DepsEditor ownerId={task.id} bind:deps={task.deps} /></div>
    </div>
  {/if}
</div>

<style>
  .task {
    container-type: inline-size;
    border-radius: var(--r-1);
    margin: 0 -6px;
    padding: 4px 6px;
    transition: background-color 150ms var(--ease);
  }
  .task + :global(.task),
  .task + :global(.ms) {
    margin-top: 1px;
  }
  .task.sel {
    background: var(--gilt-wash);
  }
  .line {
    display: grid;
    grid-template-columns: var(--code-w) minmax(0, 1fr) auto 40px 28px;
    gap: 6px;
    align-items: center;
  }
  .code {
    font-size: 12.5px;
    font-weight: 700;
    color: var(--ink-3);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  /* Narrow (phones): the dates move under the title. */
  @container (max-width: 380px) {
    .line {
      grid-template-columns: var(--code-w) minmax(0, 1fr) 40px 28px;
      row-gap: 4px;
    }
    .when {
      grid-column: 2 / -1;
      grid-row: 2;
    }
  }
  .title {
    width: 100%;
    border-color: transparent;
    background: transparent;
  }
  .title:hover {
    border-color: var(--rule-2);
    background: var(--well);
  }
  .when {
    display: inline-flex;
    align-items: center;
    gap: 3px;
  }
  .dash {
    color: var(--ink-3);
  }
  .btn.icon.more {
    width: 100%;
    justify-content: flex-end;
    gap: 1px;
    padding: 0 4px;
  }
  .more :global(svg) {
    transition: transform 180ms var(--ease);
  }
  .more[aria-expanded='true'] :global(svg) {
    transform: rotate(90deg);
  }
  .count {
    font-size: 12px;
    font-weight: 650;
    color: var(--ink-3);
  }
  /* Focus reveals: the row's actions show only when you point at or work in it. */
  .tools {
    opacity: 0;
    transition: opacity 150ms var(--ease);
  }
  .task:hover .tools,
  .task:focus-within .tools,
  .task.sel .tools {
    opacity: 1;
  }
  .warn {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 4px 0 2px calc(var(--code-w) + 6px);
    font-size: 12.5px;
    color: var(--warn);
  }
  .details {
    margin: 8px 0 6px calc(var(--code-w) + 6px);
    padding: 14px;
    border-radius: var(--r-2);
    background: var(--endpaper);
    box-shadow: inset 0 0 0 1px var(--rule);
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
  .sub {
    display: flex;
    flex-direction: column;
    gap: 7px;
  }
  .head {
    display: flex;
    gap: 4px;
    align-items: center;
    font-size: 12.5px;
    font-weight: 600;
    color: var(--ink-2);
  }
  .item {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .deliv {
    display: flex;
    flex-direction: column;
    gap: 5px;
    padding-bottom: 8px;
    border-bottom: 1px solid var(--rule);
  }
  .deliv .meta {
    padding-left: 50px;
  }
  .deliv .meta select {
    height: 28px;
    font-size: 13px;
  }
  .deliv .meta input {
    height: 28px;
    font-size: 13px;
  }
  .deliv .code {
    width: 44px;
  }
</style>
