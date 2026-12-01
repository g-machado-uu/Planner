<script lang="ts">
  import { LockKeyhole, Plus, Trash2 } from '@lucide/svelte';
  import { changeTimeUnit, clampAll } from '../../model/ops';
  import { uid } from '../../model/defaults';
  import type { TimeUnit } from '../../model/types';
  import { projectDates } from '../../layout/time';
  import { fileSettingChanged } from '../../store/files';
  import { store } from '../../store/project.svelte';
  import Help from '../controls/Help.svelte';

  const p = $derived(store.project);
  const dates = $derived(projectDates(p));
  const unitName = $derived(({ quarter: 'quarters', month: 'months', week: 'weeks' } as const)[p.timeUnit]);

  function setDuration(v: number) {
    if (!Number.isFinite(v) || v < 1) return;
    p.duration = Math.min(Math.round(v), p.timeUnit === 'week' ? 156 : p.timeUnit === 'month' ? 120 : 40);
    clampAll(p);
  }

  function removePartner(id: string) {
    const pt = p.partners.find((x) => x.id === id);
    const used = p.wps.some((w) => (w.effort?.[id] ?? 0) > 0);
    store.removed(`Removed ${pt?.short || pt?.name || 'the partner'}${used ? ' and their person-months' : ''}.`, () => {
      p.partners = p.partners.filter((x) => x.id !== id);
      for (const w of p.wps) if (w.effort) delete w.effort[id];
    });
  }
</script>

<header class="sec">
  <div>
    <h1>Project</h1>
    <p>{dates.months} months, {dates.start} to {dates.end}</p>
  </div>
</header>

<section class="panel stack">
  <h2>About the project</h2>
  <label class="field">Title <input type="text" bind:value={p.meta.title} /></label>
  <div class="row">
    <label class="field" style="width: 10em">Acronym <span class="opt">(optional)</span><input type="text" bind:value={p.meta.acronym} /></label>
    <label class="field grow">Principal investigator or student <input type="text" bind:value={p.meta.author} /></label>
  </div>
  <label class="field">Institution <input type="text" bind:value={p.meta.institution} /></label>
</section>

<section class="panel stack">
  <h2>Timeline <Help text="Each column of the chart is one period. Proposals usually use quarters or months; student projects often use weeks or months." /></h2>
  <div class="row">
    <label class="field">Start month <input type="month" bind:value={p.meta.startDate} /></label>
    <label class="field">Columns are
      <select value={p.timeUnit} onchange={(e) => changeTimeUnit(p, (e.currentTarget as HTMLSelectElement).value as TimeUnit)}>
        <option value="quarter">Quarters</option>
        <option value="month">Months</option>
        <option value="week">Weeks</option>
      </select>
    </label>
    <label class="field" style="width: 9em">Length ({unitName})
      <input type="number" min="1" value={p.duration} onchange={(e) => setDuration(+(e.currentTarget as HTMLInputElement).value)} />
    </label>
  </div>
  <p class="hint">Changing the column unit converts every date in the plan.</p>
</section>

<section class="panel stack">
  <h2>Column headings</h2>
  <div class="row">
    <label class="field grow">Top row
      <select bind:value={p.header.top}>
        {#if p.timeUnit !== 'week'}<option value="projectYear">Project years (Year 1, Year 2…)</option>{/if}
        <option value="calendarYear">{p.timeUnit === 'week' ? 'Calendar months' : 'Calendar years'}</option>
        <option value="none">None</option>
      </select>
    </label>
    <label class="field grow">Bottom row
      <select bind:value={p.header.bottom}>
        <option value="index">Numbered ({p.timeUnit === 'quarter' ? 'Q1, Q2' : p.timeUnit === 'month' ? 'M1, M2' : 'W1, W2'}…)</option>
        <option value="calendar">Calendar ({p.timeUnit === 'week' ? 'week dates' : p.timeUnit === 'month' ? 'Jan, Feb' : 'Jan–Mar'}…)</option>
      </select>
    </label>
  </div>
  {#if p.header.top === 'projectYear' && p.timeUnit !== 'week'}
    <label class="check"><input type="checkbox" bind:checked={p.header.topDates} /> Show dates next to each year, as in “Year 1 (Oct 27 to Sep 28)”</label>
  {/if}
</section>

{#if p.mode === 'complete'}
  <section class="panel">
    <h2>Partners <Help text="The institutions and companies in the proposal. Their short names are offered as leads, and the person-months table has one column per partner." /></h2>
    {#if p.partners.length}
      <div class="partners">
        <span class="lab">Short name</span><span class="lab">Full name</span><span></span>
        {#each p.partners as pt (pt.id)}
          <input type="text" bind:value={pt.short} placeholder="UoS" aria-label="Short name" />
          <input type="text" bind:value={pt.name} placeholder="University of Somewhere" aria-label="Full name of {pt.short || 'partner'}" />
          <button class="btn icon sm danger" aria-label="Remove {pt.short || pt.name || 'partner'}" title="Remove partner" onclick={() => removePartner(pt.id)}><Trash2 size={15} /></button>
        {/each}
      </div>
    {:else}
      <p class="hint">Single-institution project? You can skip this and give each work package its person-months directly.</p>
    {/if}
    <button class="btn quiet sm add-partner" onclick={() => p.partners.push({ id: uid('pt'), short: '', name: '' })}><Plus size={15} />Partner</button>
  </section>
{/if}

<section class="panel stack">
  <h2>Privacy and storage</h2>
  <label class="check">
    <input type="checkbox" checked={store.ui.keepCopy} onchange={(e) => {
        store.setKeepCopy((e.currentTarget as HTMLInputElement).checked);
        fileSettingChanged();
      }} />
    Keep a working copy in this browser
    <Help
      text="On: Planner remembers your plan in this browser (also after updating Planner.html), so closing the tab loses nothing. Off: nothing about the plan is kept in the browser; only your saved file holds it, and Planner warns you before closing with unsaved changes. Turning it off deletes the copy now."
    />
  </label>
  {#if store.password}
    <p class="hint lockline"><LockKeyhole size={14} /> This project's file is protected with a password, so it is never kept in the browser. <button class="btn quiet sm" onclick={() => (store.askSaveName = true)}>Change or remove the password…</button></p>
  {:else}
    <p class="hint">Shared computer, or sensitive plans? Turn the copy off, and protect the file with a password in <button class="btn quiet sm inline" onclick={() => (store.askSaveName = true)}>Save as…</button></p>
  {/if}
</section>

<style>
  .partners {
    display: grid;
    grid-template-columns: 8em minmax(0, 1fr) 28px;
    gap: 6px;
    align-items: center;
  }
  .lab {
    font-size: 12.5px;
    font-weight: 560;
    color: var(--ink-2);
  }
  .lockline {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }
  .inline {
    height: auto;
    padding: 0 2px;
  }
  .add-partner {
    margin: 8px 0 0 -8px;
  }
</style>
