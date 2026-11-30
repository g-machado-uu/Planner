<script lang="ts">
  import { downloadText, slug } from '../export/download';
  import { store } from '../store/project.svelte';
  import Preview from './Preview.svelte';
  import TemplateDialog from './TemplateDialog.svelte';
  import ExportTab from './tabs/ExportTab.svelte';
  import PlanTab from './tabs/PlanTab.svelte';
  import ProjectTab from './tabs/ProjectTab.svelte';
  import RisksTab from './tabs/RisksTab.svelte';
  import StyleTab from './tabs/StyleTab.svelte';

  let showNew = $state(store.firstRun);
  let fileInput: HTMLInputElement;

  // Record history and autosave on every change.
  $effect(() => {
    store.track(JSON.stringify(store.project));
  });
  $effect(() => {
    JSON.stringify(store.ui);
    store.saveUi();
  });

  const TABS = [
    ['project', 'Project'],
    ['plan', 'Work plan'],
    ['risks', 'Risks'],
    ['style', 'Style & page'],
    ['export', 'Export'],
  ] as const;

  function onKey(e: KeyboardEvent) {
    const mod = e.ctrlKey || e.metaKey;
    if (!mod) return;
    const k = e.key.toLowerCase();
    const inText = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
    if (k === 's') {
      e.preventDefault();
      save();
    } else if (k === 'o') {
      e.preventDefault();
      fileInput.click();
    } else if (!inText && k === 'z' && !e.shiftKey) {
      e.preventDefault();
      store.undo();
    } else if (!inText && (k === 'y' || (k === 'z' && e.shiftKey))) {
      e.preventDefault();
      store.redo();
    }
  }

  function save() {
    const p = $state.snapshot(store.project);
    downloadText(JSON.stringify(p, null, 2), `${slug(p.meta.acronym || p.meta.title)}.planner.json`, 'application/json');
    store.notify('Project saved to your Downloads folder.');
  }

  async function open(e: Event) {
    const f = (e.currentTarget as HTMLInputElement).files?.[0];
    if (!f) return;
    store.openText(await f.text());
    (e.currentTarget as HTMLInputElement).value = '';
  }

  function setTab(t: (typeof TABS)[number][0]) {
    store.ui.tab = t;
    if (t === 'risks') store.ui.preview = 'risks';
    else if (t === 'plan' || t === 'style') store.ui.preview = 'gantt';
  }
</script>

<svelte:window onkeydown={onKey} />

<div class="app">
  <header>
    <div class="brand">
      <svg viewBox="0 0 16 16" width="22" height="22" aria-hidden="true"><rect x="1" y="2" width="8" height="3" rx="1" fill="#5B9BD5" /><rect x="5" y="7" width="9" height="3" rx="1" fill="#ED7D31" /><rect x="3" y="12" width="7" height="3" rx="1" fill="#70AD47" /></svg>
      <span>Planner</span>
    </div>
    <span class="title" title={store.project.meta.title}>{store.project.meta.acronym || store.project.meta.title}</span>
    <span class="grow"></span>
    <button onclick={() => (showNew = true)} title="Start from a template">New…</button>
    <button onclick={() => fileInput.click()} title="Open a .planner.json project (Ctrl+O)">Open…</button>
    <button onclick={save} title="Save the project file (Ctrl+S)">Save</button>
    <span class="sep"></span>
    <button class="icon" onclick={() => store.undo()} disabled={!store.canUndo} title="Undo (Ctrl+Z)">↶</button>
    <button class="icon" onclick={() => store.redo()} disabled={!store.canRedo} title="Redo (Ctrl+Y)">↷</button>
    <span class="saved small muted" title="Your work is kept in this browser automatically. Use Save to keep a file.">
      {store.savedAt ? `Autosaved ${store.savedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}
    </span>
    <input bind:this={fileInput} type="file" accept=".json,.planner.json,application/json" onchange={open} hidden />
  </header>

  <main>
    <aside>
      <div class="tabs" role="tablist" aria-label="Sections">
        {#each TABS as [id, label] (id)}
          <button role="tab" aria-selected={store.ui.tab === id} class:on={store.ui.tab === id} onclick={() => setTab(id)}>{label}</button>
        {/each}
      </div>
      <div class="panel" role="tabpanel">
        {#if store.ui.tab === 'project'}<ProjectTab />
        {:else if store.ui.tab === 'plan'}<PlanTab />
        {:else if store.ui.tab === 'risks'}<RisksTab />
        {:else if store.ui.tab === 'style'}<StyleTab />
        {:else}<ExportTab />{/if}
      </div>
    </aside>
    <section class="preview" aria-label="Preview">
      <Preview />
    </section>
  </main>
</div>

{#if showNew}<TemplateDialog onclose={() => (showNew = false)} />{/if}
{#if store.message}
  <div class="toast" class:error={store.message.kind === 'error'} role="status">{store.message.text}</div>
{/if}

<style>
  .app {
    display: flex;
    flex-direction: column;
    height: 100%;
  }
  header {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 14px;
    background: #fff;
    border-bottom: 1px solid var(--line);
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 7px;
    font-weight: 700;
    font-size: 16px;
  }
  .title {
    color: var(--muted);
    max-width: 40ch;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    padding-left: 10px;
    border-left: 1px solid var(--line);
  }
  .grow {
    flex: 1;
  }
  .sep {
    width: 1px;
    height: 22px;
    background: var(--line);
  }
  .saved {
    min-width: 9em;
    text-align: right;
  }
  main {
    flex: 1;
    display: grid;
    grid-template-columns: minmax(440px, 46%) 1fr;
    min-height: 0;
  }
  aside {
    display: flex;
    flex-direction: column;
    min-height: 0;
    border-right: 1px solid var(--line);
    background: var(--bg);
  }
  .tabs {
    display: flex;
    gap: 2px;
    padding: 8px 10px 0;
    background: #fff;
    border-bottom: 1px solid var(--line);
    overflow-x: auto;
  }
  .tabs button {
    border: none;
    border-bottom: 2px solid transparent;
    border-radius: 0;
    background: transparent;
    padding: 8px 12px;
    font-weight: 500;
    color: var(--muted);
    white-space: nowrap;
  }
  .tabs button.on {
    color: var(--accent);
    border-bottom-color: var(--accent);
  }
  .panel {
    flex: 1;
    overflow-y: auto;
    padding: 12px;
  }
  .preview {
    overflow: auto;
    padding: 14px 18px;
  }
  .toast {
    position: fixed;
    bottom: 18px;
    left: 50%;
    transform: translateX(-50%);
    background: #1d2330;
    color: #fff;
    padding: 9px 16px;
    border-radius: 8px;
    box-shadow: var(--shadow);
    z-index: 100;
  }
  .toast.error {
    background: var(--danger);
  }
  @media (max-width: 900px) {
    main {
      grid-template-columns: 1fr;
      grid-template-rows: auto auto;
      overflow-y: auto;
    }
    aside {
      border-right: none;
    }
    .panel {
      overflow: visible;
    }
  }
</style>
