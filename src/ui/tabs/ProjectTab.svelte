<script lang="ts">
  import { changeTimeUnit, clampAll } from '../../model/ops';
  import type { TimeUnit } from '../../model/types';
  import { projectDates } from '../../layout/time';
  import { store } from '../../store/project.svelte';
  import Help from '../controls/Help.svelte';

  const p = $derived(store.project);
  const dates = $derived(projectDates(p));
  const unitName = $derived(({ quarter: 'quarters', month: 'months', week: 'weeks' } as const)[p.timeUnit]);

  function setUnit(u: TimeUnit) {
    changeTimeUnit(p, u);
  }
  function setDuration(v: number) {
    if (!Number.isFinite(v) || v < 1) return;
    p.duration = Math.min(v, p.timeUnit === 'week' ? 156 : p.timeUnit === 'month' ? 120 : 40);
    clampAll(p);
  }
</script>

<div class="section stack">
  <h3>Project</h3>
  <label class="field">Title <input type="text" bind:value={p.meta.title} /></label>
  <div class="row">
    <label class="field" style="width: 10em">Acronym <input type="text" bind:value={p.meta.acronym} /></label>
    <label class="field grow">Principal investigator / student <input type="text" bind:value={p.meta.author} /></label>
  </div>
  <label class="field">Institution <input type="text" bind:value={p.meta.institution} /></label>
</div>

<div class="section stack">
  <h3>Timeline <Help text="Each column of the chart is one period. Proposals usually use quarters or months; student projects often use weeks or months." /></h3>
  <div class="row">
    <label class="field">Start month <input type="month" bind:value={p.meta.startDate} /></label>
    <label class="field">Columns are
      <select value={p.timeUnit} onchange={(e) => setUnit((e.currentTarget as HTMLSelectElement).value as TimeUnit)}>
        <option value="quarter">Quarters</option>
        <option value="month">Months</option>
        <option value="week">Weeks</option>
      </select>
    </label>
    <label class="field" style="width: 9em">Duration ({unitName})
      <input type="number" min="1" value={p.duration} onchange={(e) => setDuration(+(e.currentTarget as HTMLInputElement).value)} />
    </label>
  </div>
  <p class="hint">{dates.months} months: {dates.start} to {dates.end}. Changing the column unit converts all dates.</p>
</div>

<div class="section stack">
  <h3>Column headings</h3>
  <div class="row">
    <label class="field">Top row
      <select bind:value={p.header.top}>
        {#if p.timeUnit !== 'week'}<option value="projectYear">Project years (Year 1, Year 2…)</option>{/if}
        <option value="calendarYear">{p.timeUnit === 'week' ? 'Calendar months' : 'Calendar years'}</option>
        <option value="none">None</option>
      </select>
    </label>
    <label class="field">Bottom row
      <select bind:value={p.header.bottom}>
        <option value="index">Numbered ({p.timeUnit === 'quarter' ? 'Q1, Q2' : p.timeUnit === 'month' ? 'M1, M2' : 'W1, W2'}…)</option>
        <option value="calendar">Calendar ({p.timeUnit === 'week' ? 'week dates' : p.timeUnit === 'month' ? 'Jan, Feb' : 'Jan–Mar'}…)</option>
      </select>
    </label>
  </div>
  {#if p.header.top === 'projectYear' && p.timeUnit !== 'week'}
    <label class="check"><input type="checkbox" bind:checked={p.header.topDates} /> Show dates next to the year ("Year 1 (Oct 27 to Sep 28)")</label>
  {/if}
</div>
