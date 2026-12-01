<script lang="ts">
  import { Diamond, FoldVertical, Plus, UnfoldVertical, X } from '@lucide/svelte';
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
  const allFolded = $derived(p.wps.length > 0 && p.wps.every((w) => store.ui.collapsed.includes(w.id)));
  const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
  const summary = $derived(
    [complete || p.wps.length ? plural(p.wps.length, complete ? 'work package' : 'phase') : '', plural(p.tasks.length, 'task'), plural(p.milestones.length, complete ? 'milestone' : 'deadline')]
      .filter(Boolean)
      .join(' · '),
  );
</script>

<header class="sec">
  <div>
    <h1>Work plan</h1>
    <p class="num">{summary}</p>
  </div>
  <div class="end">
    {#if p.wps.length > 1}
      <button
        class="btn icon"
        aria-label={allFolded ? 'Unfold all' : 'Fold all to their spines'}
        title={allFolded ? 'Unfold all' : 'Fold all to their spines'}
        onclick={() => (store.ui.collapsed = allFolded ? [] : p.wps.map((w) => w.id))}
      >
        {#if allFolded}<UnfoldVertical size={18} />{:else}<FoldVertical size={18} />{/if}
      </button>
    {/if}
    <div class="segmented" role="group" aria-label="Chart type">
      <button class:on={!complete} aria-pressed={!complete} onclick={() => setMode(p, 'simple')}>Simple</button>
      <button class:on={complete} aria-pressed={complete} onclick={() => setMode(p, 'complete')}>Complete</button>
    </div>
    <Help
      text="Complete: work packages, numbered tasks, deliverables and milestones, as funders expect. Simple: a plain list of tasks and deadlines (optionally grouped in phases), ideal for PhD and final-year projects. You can switch at any time without losing anything."
    />
  </div>
</header>

{#if complete}
  {#each p.wps as wp, i (wp.id)}
    <WpCard {wp} index={i} />
  {/each}
  <button class="btn add wide" onclick={() => addWP(p)}><Plus size={16} />Work package</button>

  {#if loose.length}
    <section class="panel">
      <h2>Tasks without a work package</h2>
      {#each loose as t (t.id)}<TaskRow task={t} />{/each}
    </section>
  {/if}
  <section class="panel">
    <h2>Project milestones <Help text="Milestones that do not belong to one work package are drawn on a separate 'Milestones' row. To draw one on a work package row, add it inside that work package." /></h2>
    {#each looseMs as m (m.id)}<MilestoneRow ms={m} />{/each}
    <button class="btn quiet sm" onclick={() => addMilestone(p, null)}><Diamond size={14} />Milestone</button>
  </section>
{:else}
  <section class="panel">
    <h2>Tasks</h2>
    {#each loose as t (t.id)}<TaskRow task={t} />{/each}
    {#if !loose.length}<p class="hint empty">Tasks in a phase are listed under the phase below. Tasks here are drawn without a group.</p>{/if}
    <button class="btn quiet sm" onclick={() => addTask(p, null)}><Plus size={15} />Task</button>
  </section>
  <section class="panel">
    <h2>Deadlines and milestones <Help text="Proposal hand-in, interim report, viva, submission… Each gets its own row with a marker." /></h2>
    {#each looseMs as m (m.id)}<MilestoneRow ms={m} />{/each}
    <button class="btn quiet sm" onclick={() => addMilestone(p, null)}><Diamond size={14} />Deadline</button>
  </section>
  <h2 class="group">Phases <span class="muted">(optional)</span> <Help text="Group tasks into phases (e.g. Year 1, Literature, Experiments, Writing). Each phase gets a coloured bar." /></h2>
  {#each p.wps as wp, i (wp.id)}
    <WpCard {wp} index={i} />
  {/each}
  <button class="btn add wide" onclick={() => addWP(p)}><Plus size={16} />Phase</button>
  <section class="panel">
    <h2>Shaded periods <Help text="Shade holidays, semester breaks or exam weeks behind the chart." /></h2>
    {#each p.shaded as s, i (s.id)}
      <div class="item">
        <input class="grow" type="text" bind:value={s.label} placeholder="e.g. Exams" aria-label="Name of shaded period" />
        <PeriodSelect bind:value={s.start} label="From" /> <span class="muted">–</span> <PeriodSelect bind:value={s.end} min={s.start} label="To" />
        <button class="btn icon sm danger" aria-label="Delete {s.label || 'shaded period'}" title="Delete" onclick={() => p.shaded.splice(i, 1)}><X size={15} /></button>
      </div>
    {/each}
    <button class="btn quiet sm" onclick={() => p.shaded.push({ id: uid('s'), label: 'Break', start: 1, end: 1 })}><Plus size={15} />Shaded period</button>
  </section>
{/if}

{#if looseEvents.length || complete}
  <section class="panel">
    <h2>Meetings and events row <Help text="Markers that are not on a work package or task row, for example advisory board meetings. They share one row at the bottom." /></h2>
    {#each looseEvents as e (e.id)}
      <div class="item">
        <input type="text" bind:value={e.label} style="width: 5.5em" placeholder="AB" aria-label="Label" />
        <input class="grow" type="text" bind:value={e.title} placeholder="Meaning, for the legend" aria-label="Meaning" />
        <PeriodSelect bind:value={e.period} label="When" />
        <button class="btn icon sm danger" aria-label="Delete {e.label}" title="Delete" onclick={() => (p.events = p.events.filter((x) => x.id !== e.id))}><X size={15} /></button>
      </div>
    {/each}
    <button class="btn quiet sm" onclick={() => p.events.push({ id: uid('e'), label: 'M', title: 'meeting', period: 1, taskId: null, wpId: null, style: 'outline' })}><Plus size={15} />Event</button>
  </section>
{/if}

<style>
  .wide {
    width: 100%;
    height: 40px;
    margin: 2px 0 22px;
  }
  .item {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 6px;
  }
  .group {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 26px 0 12px;
    font-size: 15px;
    font-weight: 650;
  }
  .empty {
    margin-bottom: 8px;
  }
  .panel :global(.btn.quiet) {
    margin: 6px 0 0 -8px;
  }
</style>
