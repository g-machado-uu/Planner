<script lang="ts">
  import { periodLabel } from '../../model/codes';
  import { periodCaption } from '../../layout/time';
  import { store } from '../../store/project.svelte';

  let { value = $bindable(), min = 1, label = '' }: { value: number; min?: number; label?: string } = $props();
  const p = $derived(store.project);
  const options = $derived(Array.from({ length: p.duration }, (_, i) => i + 1).filter((n) => n >= min));
  const outside = $derived(value > p.duration);
</script>

<!-- A cell that shows just "Q3"; the native list underneath adds the dates.
     The real <select> covers the cell, so keyboard, screen readers and the
     operating system's picker all work as usual. -->
<span class="period" class:outside title={label ? `${label}: ${periodCaption(p, value)}` : periodCaption(p, value)}>
  <span class="shown" aria-hidden="true">{periodLabel(p, value)}</span>
  <select bind:value aria-label={label ? `${label} (${periodCaption(p, value)})` : undefined}>
    {#each options as n (n)}
      <option value={n}>{periodLabel(p, n)}  ·  {periodCaption(p, n)}</option>
    {/each}
    {#if outside}<option {value}>{periodLabel(p, value)} (outside the project)</option>{/if}
  </select>
</span>

<style>
  .period {
    position: relative;
    display: inline-flex;
    align-items: center;
    flex: none;
    width: 4.4em;
    height: 32px;
    padding: 0 22px 0 9px;
    border: 1px solid var(--rule-2);
    border-radius: var(--r-1);
    background: var(--well)
      url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%236b7385' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E")
      no-repeat right 6px center;
    font-variant-numeric: tabular-nums;
    font-weight: 560;
    transition:
      border-color 150ms var(--ease),
      background-color 150ms var(--ease);
  }
  .period:hover {
    border-color: var(--rule-strong);
  }
  .period:has(select:focus-visible) {
    border-color: var(--gilt-ring);
    box-shadow: 0 0 0 3px var(--gilt-wash);
    background-color: var(--leaf);
  }
  .period.outside {
    border-color: var(--danger);
    color: var(--danger);
  }
  .shown {
    white-space: nowrap;
  }
  select {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    opacity: 0;
    cursor: pointer;
  }
  select:focus-visible {
    box-shadow: none;
  }
</style>
