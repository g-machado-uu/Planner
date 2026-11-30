<script lang="ts">
  import { addMilestone, addTask, addWP, setMode } from '../../model/ops';
  import { uid } from '../../model/defaults';
  import { store } from '../../store/project.svelte';
  import Help from '../controls/Help.svelte';
  import PeriodSelect from '../controls/PeriodSelect.svelte';
  import MilestoneRow from './MilestoneRow.svelte';
  import TaskRow from './TaskRow.svelte';
  import WpCard from './WpCard.svelte';

  const p = $derived(store.project);
  const complete = $derived(p.mode === 'complete');
  const wpIds = $derived(new Set(p.wps.map((w) => w.id)));
  const loose = $derived(p.tasks.filter((t) => !t.wpId || !wpIds.has(t.wpId)));
  const looseMs = $derived(p.milestones.filter((m) => !m.wpId || !wpIds.has(m.wpId)));
  const looseEvents = $derived(p.events.filter((e) => !e.taskId && (!e.wpId || !wpIds.has(e.wpId))));
</script>

<div class="section">
  <h3>Chart type <Help text="Complete: work packages, numbered tasks, deliverables and milestones, as funders expect. Simple: a plain list of tasks and deadlines (optionally grouped in phases), ideal for PhD and final-year projects. You can switch at any time without losing data." /></h3>
  <div class="segmented" role="group" aria-label="Chart type">
    <button class:on={!complete} onclick={() => setMode(p, 'simple')}>Simple (students)</button>
    <button class:on={complete} onclick={() => setMode(p, 'complete')}>Complete (proposals)</button>
  </div>
</div>

{#if complete}
  {#each p.wps as wp, i (wp.id)}
    <WpCard {wp} index={i} />
  {/each}
  <button class="add wide" onclick={() => addWP(p)}>+ Work package</button>

  {#if loose.length}
    <div class="section">
      <h3>Tasks without a work package</h3>
      {#each loose as t (t.id)}<TaskRow task={t} />{/each}
    </div>
  {/if}
  <div class="section">
    <h3>Project-level milestones <Help text="Milestones that do not belong to one work package are drawn on a separate 'Milestones' row. To draw a milestone on a work package row, add it inside that work package." /></h3>
    {#each looseMs as m (m.id)}<MilestoneRow ms={m} />{/each}
    <button class="add" onclick={() => addMilestone(p, null)}>+ Milestone</button>
  </div>
{:else}
  <div class="section">
    <h3>Tasks</h3>
    {#each loose as t (t.id)}<TaskRow task={t} />{/each}
    <button class="add" onclick={() => addTask(p, null)}>+ Task</button>
  </div>
  <div class="section">
    <h3>Deadlines and milestones <Help text="Proposal hand-in, interim report, viva, submission… Each gets its own row with a marker." /></h3>
    {#each looseMs as m (m.id)}<MilestoneRow ms={m} />{/each}
    <button class="add" onclick={() => addMilestone(p, null)}>+ Deadline</button>
  </div>
  <div class="section">
    <h3>Phases (optional) <Help text="Group tasks into phases (e.g. Year 1, Literature, Experiments, Writing). Each phase gets a coloured bar." /></h3>
    {#each p.wps as wp, i (wp.id)}
      <WpCard {wp} index={i} />
    {/each}
    <button class="add" onclick={() => addWP(p)}>+ Phase</button>
  </div>
  <div class="section">
    <h3>Shaded periods <Help text="Shade holidays, semester breaks or exam weeks behind the chart." /></h3>
    {#each p.shaded as s, i (s.id)}
      <div class="row" style="align-items:center; margin-bottom:6px">
        <input class="grow" type="text" bind:value={s.label} placeholder="e.g. Exams" />
        <PeriodSelect bind:value={s.start} /> <span class="muted small">to</span> <PeriodSelect bind:value={s.end} min={s.start} />
        <button class="icon ghost danger" title="Delete" onclick={() => p.shaded.splice(i, 1)}>✕</button>
      </div>
    {/each}
    <button class="add" onclick={() => p.shaded.push({ id: uid('s'), label: 'Break', start: 1, end: 1 })}>+ Shaded period</button>
  </div>
{/if}

{#if looseEvents.length || complete}
  <div class="section">
    <h3>Meetings and events row <Help text="Markers that are not on a work package or task row, e.g. advisory board meetings. They share one row at the bottom." /></h3>
    {#each looseEvents as e (e.id)}
      <div class="row" style="align-items:center; margin-bottom:6px">
        <input type="text" bind:value={e.label} style="width: 6em" placeholder="AB" aria-label="Label" />
        <input class="grow" type="text" bind:value={e.title} placeholder="Meaning, for the legend" />
        <PeriodSelect bind:value={e.period} />
        <button class="icon ghost danger" title="Delete" onclick={() => (p.events = p.events.filter((x) => x.id !== e.id))}>✕</button>
      </div>
    {/each}
    <button class="add" onclick={() => p.events.push({ id: uid('e'), label: 'M', title: 'meeting', period: 1, taskId: null, wpId: null, style: 'outline' })}>+ Event</button>
  </div>
{/if}

<style>
  .wide {
    width: 100%;
    padding: 9px;
    margin-bottom: 12px;
  }
</style>
