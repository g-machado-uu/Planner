<script lang="ts">
  import { computeCodes } from '../../model/codes';
  import { deleteMilestone } from '../../model/ops';
  import type { Milestone } from '../../model/types';
  import { store } from '../../store/project.svelte';
  import DepsEditor from '../controls/DepsEditor.svelte';
  import PeriodSelect from '../controls/PeriodSelect.svelte';

  let { ms }: { ms: Milestone } = $props();
  let expanded = $state(false);
  const p = $derived(store.project);
  const codes = $derived(computeCodes(p));
</script>

<div class="ms">
  <div class="line">
    <span class="diamond" aria-hidden="true">◆</span>
    {#if codes.milestone.get(ms.id)}<span class="code">{codes.milestone.get(ms.id)}</span>{/if}
    <input class="grow" type="text" bind:value={ms.title} placeholder={p.mode === 'complete' ? 'What is achieved' : 'Deadline or milestone'} aria-label="Milestone" />
    <PeriodSelect bind:value={ms.period} title="Due" />
    <button class="icon ghost" title="More" aria-expanded={expanded} onclick={() => (expanded = !expanded)}>{expanded ? '▾' : '▸'}</button>
    <button class="icon ghost danger" title="Delete milestone" onclick={() => deleteMilestone(p, ms.id)}>✕</button>
  </div>
  {#if expanded}
    <div class="details">
      <div class="row">
        {#if p.wps.length}
          <label class="field">Shown on
            <select bind:value={ms.wpId}>
              <option value={null}>{p.mode === 'complete' ? 'Milestones row' : 'Own row (no phase)'}</option>
              {#each p.wps as w (w.id)}
                <option value={w.id}>{[codes.wp.get(w.id), w.title].filter(Boolean).join(' ')}</option>
              {/each}
            </select>
          </label>
        {/if}
        <label class="field" style="width: 8em">Code
          <input
            type="text"
            value={ms.code ?? ''}
            placeholder={codes.milestone.get(ms.id) || 'none'}
            oninput={(e) => {
              const v = (e.currentTarget as HTMLInputElement).value;
              ms.code = v === '' ? undefined : v;
            }}
          />
        </label>
        <label class="check small"><input type="checkbox" bind:checked={ms.gate} /> Go/no-go decision point</label>
      </div>
      {#if p.mode === 'complete'}
        <label class="field">Means of verification <input type="text" bind:value={ms.verification} placeholder="e.g. prototype measured within 1 dB of simulation" /></label>
      {/if}
      <DepsEditor ownerId={ms.id} bind:deps={ms.deps} />
    </div>
  {/if}
</div>

<style>
  .ms {
    border-top: 1px solid var(--line);
    padding: 6px 0;
  }
  .line {
    display: flex;
    gap: 6px;
    align-items: center;
  }
  .diamond {
    color: #c00000;
    font-size: 12px;
  }
  .code {
    font-weight: 700;
    font-size: 12px;
    color: var(--muted);
  }
  .details {
    margin: 8px 0 4px 10px;
    padding: 10px;
    background: var(--panel-2);
    border-radius: 6px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
</style>
