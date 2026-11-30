<script lang="ts">
  import { buildLayout } from '../layout/gantt-layout';
  import { computeGeometry } from '../layout/geometry';
  import { validate } from '../model/validate';
  import { renderGanttSvg } from '../render/svg';
  import { store } from '../store/project.svelte';
  import RiskPreview from './RiskPreview.svelte';

  const p = $derived(store.project);
  const L = $derived(buildLayout(p));
  const G = $derived(computeGeometry(p, L));
  const pages = $derived(renderGanttSvg(p, L, G, { pageFrame: true }));
  const issues = $derived(validate(p));
  const ZOOMS = [0, 0.75, 1, 1.25, 1.5];
  // 0 = fit to width. 1 = real size (96 px per inch).
  const widthCss = $derived(store.ui.zoom === 0 ? '100%' : `${(G.pageW / 25.4) * 96 * store.ui.zoom}px`);
</script>

<div class="bar">
  <div class="segmented" role="group" aria-label="Preview">
    <button class:on={store.ui.preview === 'gantt'} onclick={() => (store.ui.preview = 'gantt')}>Gantt chart</button>
    <button class:on={store.ui.preview === 'risks'} onclick={() => (store.ui.preview = 'risks')}>Risk table</button>
  </div>
  {#if store.ui.preview === 'gantt'}
    {#if G.fit.fits && !G.fit.overflowMm}
      <span class="badge ok" title="The chart fits within the page margins">✓ Fits {G.pages.length === 1 ? 'on one page' : `on ${G.pages.length} pages`}</span>
    {:else if G.fit.belowMinimum}
      <span class="badge warn">Font {G.fit.effectiveFontPt}pt is below the minimum</span>
    {:else}
      <span class="badge bad">Too long by {Math.ceil(G.fit.overflowMm)} mm (~{G.fit.overflowRows} rows)</span>
    {/if}
    <span class="grow"></span>
    <label class="small muted">Zoom
      <select bind:value={store.ui.zoom}>
        {#each ZOOMS as z (z)}<option value={z}>{z === 0 ? 'Fit width' : `${Math.round(z * 100)}%`}</option>{/each}
      </select>
    </label>
  {/if}
</div>

{#if store.ui.preview === 'gantt'}
  {#if G.fit.messages.length || issues.length}
    <ul class="notes">
      {#each G.fit.messages as m (m)}<li>{m}</li>{/each}
      {#each issues.slice(0, 6) as is (is.message)}<li class={is.level}>{is.message}</li>{/each}
      {#if issues.length > 6}<li class="muted">…and {issues.length - 6} more.</li>{/if}
    </ul>
  {/if}
  <div class="pages">
    {#each pages as svg, i (i)}
      <div class="page" style="width:{widthCss}" aria-label="Page {i + 1}">{@html svg}</div>
    {/each}
  </div>
{:else}
  <RiskPreview />
{/if}

<style>
  .bar {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 10px;
    flex-wrap: wrap;
  }
  .grow {
    flex: 1;
  }
  .badge {
    font-size: 12px;
    padding: 3px 9px;
    border-radius: 999px;
    font-weight: 600;
  }
  .ok {
    background: #e3f4e8;
    color: var(--ok);
  }
  .warn {
    background: #fff3dc;
    color: var(--warn);
  }
  .bad {
    background: #fde7e5;
    color: var(--danger);
  }
  .notes {
    margin: 0 0 10px;
    padding: 8px 10px 8px 26px;
    background: #fff;
    border: 1px solid var(--line);
    border-radius: 6px;
    font-size: 12px;
    color: var(--muted);
  }
  .notes .warning {
    color: var(--warn);
  }
  .notes .error {
    color: var(--danger);
  }
  .pages {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 16px;
    padding-bottom: 24px;
  }
  .page {
    background: #fff;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.12);
    max-width: none;
  }
  .page :global(svg) {
    display: block;
    width: 100%;
    height: auto;
  }
</style>
