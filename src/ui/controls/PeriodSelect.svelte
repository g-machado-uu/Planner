<script lang="ts">
  import { periodLabel } from '../../model/codes';
  import { periodCaption } from '../../layout/time';
  import { store } from '../../store/project.svelte';

  let { value = $bindable(), min = 1, title = '' }: { value: number; min?: number; title?: string } = $props();
  const options = $derived(
    Array.from({ length: store.project.duration }, (_, i) => i + 1).filter((n) => n >= min),
  );
</script>

<select bind:value {title} class="period">
  {#each options as n (n)}
    <option value={n}>{periodLabel(store.project, n)} · {periodCaption(store.project, n)}</option>
  {/each}
  {#if value > store.project.duration}
    <option value={value}>{periodLabel(store.project, value)} (outside project)</option>
  {/if}
</select>

<style>
  /* Closed: shows "Q3 · Apr…"; the open list shows the full calendar caption. */
  .period {
    width: 6.6em;
    flex: none;
  }
</style>
