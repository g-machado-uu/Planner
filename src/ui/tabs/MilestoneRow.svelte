<script lang="ts">
  import { ArrowDown, ArrowUp, ChevronRight, Copy, Diamond, Trash2 } from '@lucide/svelte';
  import { computeCodes } from '../../model/codes';
  import { deleteMilestone, duplicateMilestone, moveItem } from '../../model/ops';
  import type { Milestone } from '../../model/types';
  import { store } from '../../store/project.svelte';
  import DepsEditor from '../controls/DepsEditor.svelte';
  import PeriodSelect from '../controls/PeriodSelect.svelte';
  import RowMenu from '../controls/RowMenu.svelte';

  let { ms, colour = '' }: { ms: Milestone; colour?: string } = $props();
  let expanded = $state(false);
  let el: HTMLDivElement;
  const p = $derived(store.project);
  const codes = $derived(computeCodes(p));
  const code = $derived(codes.milestone.get(ms.id) ?? '');
  const complete = $derived(p.mode === 'complete');
  const selected = $derived(store.selected?.kind === 'milestone' && store.selected.id === ms.id);
  const name = $derived(code || ms.title || 'milestone');

  $effect(() => {
    if (store.reveal && selected) el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });

  /** Move among the milestones shown in the same list. */
  function move(d: number) {
    const same = p.milestones.filter((m) => m.wpId === ms.wpId);
    const k = same.indexOf(ms) + d;
    if (k < 0 || k >= same.length) return;
    const other = same[k];
    moveItem(p.milestones, ms.id, p.milestones.indexOf(other) - p.milestones.indexOf(ms));
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div
  class="ms"
  class:sel={selected}
  style:--code-w={complete ? '44px' : '16px'}
  bind:this={el}
  role="group"
  aria-label="Milestone {name}"
  onfocusin={() => store.select({ kind: 'milestone', id: ms.id })}
  onkeydown={(e) => {
    if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault();
      move(e.key === 'ArrowUp' ? -1 : 1);
    }
  }}
>
  <div class="line">
    <span class="code num"><span class="mark" style={colour ? `color:#${colour}` : ''}><Diamond size={13} aria-hidden="true" /></span>{code}</span>
    <input class="title" type="text" bind:value={ms.title} placeholder={complete ? 'What is achieved' : 'Deadline or milestone'} aria-label="Title of milestone {code}" />
    <PeriodSelect bind:value={ms.period} label="Due date of {name}" />
    <button class="btn icon sm more" aria-expanded={expanded} aria-label="{expanded ? 'Hide' : 'Show'} details of {name}" title="Placement, code, verification, dependencies" onclick={() => (expanded = !expanded)}
      ><ChevronRight size={16} /></button
    >
    <span class="tools">
      <RowMenu
        label="Actions for {name}"
        items={[
          { label: 'Move up', icon: ArrowUp, hint: 'Alt+↑', run: () => move(-1) },
          { label: 'Move down', icon: ArrowDown, hint: 'Alt+↓', run: () => move(1) },
          { label: 'Duplicate', icon: Copy, run: () => duplicateMilestone(p, ms.id) },
          { label: complete ? 'Delete milestone' : 'Delete', icon: Trash2, danger: true, run: () => store.removed(`Deleted ${name}.`, () => deleteMilestone(p, ms.id)) },
        ]}
      />
    </span>
  </div>
  {#if expanded}
    <div class="details">
      <div class="row">
        {#if p.wps.length}
          <label class="field grow">Shown on
            <select bind:value={ms.wpId}>
              <option value={null}>{complete ? 'Milestones row' : 'Own row (no phase)'}</option>
              {#each p.wps as w (w.id)}
                <option value={w.id}>{[codes.wp.get(w.id), w.title].filter(Boolean).join(' ')}</option>
              {/each}
            </select>
          </label>
        {/if}
        <label class="field" style="width: 7em">Code
          <input
            type="text"
            value={ms.code ?? ''}
            placeholder={code || 'none'}
            oninput={(e) => {
              const v = (e.currentTarget as HTMLInputElement).value;
              ms.code = v === '' ? undefined : v;
            }}
          />
        </label>
      </div>
      <label class="check"><input type="checkbox" bind:checked={ms.gate} /> Go/no-go decision point</label>
      <label class="field">Means of verification <span class="opt">(milestones table)</span>
        <input type="text" bind:value={ms.verification} placeholder="e.g. prototype measured within 1 dB of simulation" />
      </label>
      <DepsEditor ownerId={ms.id} bind:deps={ms.deps} />
    </div>
  {/if}
</div>

<style>
  .ms {
    border-radius: var(--r-1);
    margin: 0 -6px;
    padding: 4px 6px;
    transition: background-color 150ms var(--ease);
  }
  .ms.sel {
    background: var(--gilt-wash);
  }
  .line {
    display: grid;
    grid-template-columns: var(--code-w) minmax(0, 1fr) auto 40px 28px;
    gap: 6px;
    align-items: center;
  }
  .code {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    font-size: 12.5px;
    font-weight: 700;
    color: var(--ink-3);
    white-space: nowrap;
  }
  .mark {
    display: inline-flex;
    color: var(--ink-3);
  }
  .mark :global(svg) {
    fill: currentColor;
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
  .btn.icon.more {
    width: 100%;
    justify-content: flex-end;
    padding: 0 4px;
  }
  .more :global(svg) {
    transition: transform 180ms var(--ease);
  }
  .more[aria-expanded='true'] :global(svg) {
    transform: rotate(90deg);
  }
  .tools {
    opacity: 0;
    transition: opacity 150ms var(--ease);
  }
  .ms:hover .tools,
  .ms:focus-within .tools,
  .ms.sel .tools {
    opacity: 1;
  }
  .details {
    margin: 8px 0 6px calc(var(--code-w) + 6px);
    padding: 14px;
    border-radius: var(--r-2);
    background: var(--endpaper);
    box-shadow: inset 0 0 0 1px var(--rule);
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
</style>
