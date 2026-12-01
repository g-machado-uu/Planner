<script lang="ts">
  import { FilePlus2, FolderOpen, X } from '@lucide/svelte';
  import { planChart } from '../layout/plan';
  import { TEMPLATES } from '../model/templates';
  import { renderGanttSvg } from '../render/svg';
  import { store } from '../store/project.svelte';

  let { onclose, onchoose, onopen }: { onclose: () => void; onchoose?: () => void; onopen?: () => void } = $props();
  let dialog: HTMLDialogElement;
  $effect(() => {
    dialog.showModal();
  });

  // A cropped chart of each starter, without heading or legend.
  const thumbs: Record<string, string> = {};
  for (const t of TEMPLATES) {
    if (t.id === 'blank') continue;
    const s = t.make();
    s.page.showHeading = false;
    s.legend.show = false;
    const { L, G } = planChart(s);
    thumbs[t.id] = renderGanttSvg(s, L, G, { crop: true })[0];
  }

  function choose(id: string) {
    const t = TEMPLATES.find((x) => x.id === id)!;
    store.replace(t.make());
    store.ui.tab = id === 'blank' ? 'project' : 'plan';
    store.ui.preview = 'gantt';
    store.ui.collapsed = [];
    onchoose?.();
    dialog.close();
  }
</script>

<dialog bind:this={dialog} {onclose} aria-labelledby="tpl-title" aria-describedby="tpl-desc">
  <header>
    <div>
      <h2 id="tpl-title">Start a new plan</h2>
      <p id="tpl-desc">Pick a starting point; all of it can be changed. Your current plan stays in Undo, but save it first if you want a copy.</p>
    </div>
    <button class="btn icon" aria-label="Close" title="Close" onclick={() => dialog.close()}><X size={18} /></button>
  </header>
  <div class="grid">
    {#each TEMPLATES as t (t.id)}
      <button class="tpl" onclick={() => choose(t.id)}>
        <span class="thumb" class:blank={!thumbs[t.id]} aria-hidden="true">
          {#if thumbs[t.id]}{@html thumbs[t.id]}{:else}<FilePlus2 size={30} />{/if}
        </span>
        <span class="name">{t.name}</span>
        <span class="desc">{t.description}</span>
      </button>
    {/each}
  </div>
  {#if onopen}
    <footer>
      <span>Already have a project file?</span>
      <button class="btn" onclick={() => onopen?.()}><FolderOpen size={16} />Open a saved project…</button>
    </footer>
  {/if}
</dialog>

<style>
  dialog {
    width: min(760px, calc(100% - 32px));
    max-height: calc(100% - 48px);
    padding: 0;
    border: 0;
    border-radius: var(--r-3);
    background: var(--leaf);
    color: var(--ink);
    box-shadow: var(--lift-2);
    overscroll-behavior: contain;
  }
  dialog[open] {
    animation: rise 220ms var(--ease);
  }
  dialog::backdrop {
    background: rgba(13, 20, 33, 0.5);
  }
  header {
    display: flex;
    align-items: flex-start;
    gap: 12px;
    padding: 22px 22px 0 24px;
  }
  header div {
    flex: 1;
  }
  h2 {
    margin: 0 0 4px;
    font-size: 21px;
    font-weight: 680;
    letter-spacing: -0.01em;
  }
  header p {
    margin: 0;
    color: var(--ink-2);
    max-width: 58ch;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
    gap: 12px;
    padding: 18px 24px 24px;
  }
  footer {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 12px;
    padding: 0 24px 22px;
    color: var(--ink-2);
  }
  .tpl {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 8px 8px 12px;
    border: 0;
    border-radius: var(--r-2);
    background: var(--endpaper);
    color: var(--ink);
    text-align: left;
    cursor: pointer;
    box-shadow: inset 0 0 0 1px var(--rule);
    transition:
      box-shadow 150ms var(--ease),
      transform 150ms var(--ease);
  }
  .tpl:hover {
    box-shadow: inset 0 0 0 2px var(--gilt-ring);
  }
  .tpl:active {
    transform: scale(0.99);
  }
  .thumb {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 120px;
    margin-bottom: 6px;
    overflow: hidden;
    border-radius: 6px;
    background: #fff;
    box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.08);
  }
  .thumb:not(.blank) :global(svg) {
    width: 100%;
    height: auto;
    align-self: flex-start;
  }
  .thumb.blank {
    color: #8a93a3;
  }
  .name {
    padding: 0 4px;
    font-weight: 650;
  }
  .desc {
    padding: 0 4px;
    font-size: 13px;
    color: var(--ink-2);
  }
  @keyframes rise {
    from {
      opacity: 0;
      transform: translateY(8px) scale(0.985);
    }
  }
</style>
