<script lang="ts">
  import { AppWindow, FilePlus2, FolderOpen, LockKeyhole, Monitor, Moon, Redo2, Save, Sun, Undo2 } from '@lucide/svelte';
  import { confirmLeave, forgetFile, openFromInput, openWithPicker, saveProject } from '../store/files';
  import { store, type Appearance, type Tab } from '../store/project.svelte';
  import Preview from './Preview.svelte';
  import PasswordDialog from './PasswordDialog.svelte';
  import SaveDialog from './SaveDialog.svelte';
  import UnsavedDialog from './UnsavedDialog.svelte';
  import TemplateDialog from './TemplateDialog.svelte';
  import Toast from './Toast.svelte';
  import ExportTab from './tabs/ExportTab.svelte';
  import PlanTab from './tabs/PlanTab.svelte';
  import ProjectTab from './tabs/ProjectTab.svelte';
  import RisksTab from './tabs/RisksTab.svelte';
  import StyleTab from './tabs/StyleTab.svelte';
  import TablesTab from './tabs/TablesTab.svelte';

  let showNew = $state(store.firstRun);
  let fileInput: HTMLInputElement;
  let installEvent = $state<(Event & { prompt(): Promise<void> }) | null>(null);

  // Record history and autosave on every change.
  $effect(() => {
    store.track(JSON.stringify(store.project));
  });
  $effect(() => {
    JSON.stringify(store.ui);
    store.saveUi();
  });
  // Appearance: follow the system unless the user chose one.
  $effect(() => {
    const a = store.ui.appearance;
    const root = document.documentElement;
    if (a === 'system') delete root.dataset.theme;
    else root.dataset.theme = a;
  });
  // Keep the section in the address bar, so a reload or a bookmark returns here.
  $effect(() => {
    const h = `#tab=${store.ui.tab}${store.ui.preview !== 'gantt' ? `&view=${store.ui.preview}` : ''}`;
    try {
      if (location.hash !== h) history.replaceState(null, '', h);
    } catch {
      /* sandboxed */
    }
  });

  const TABS: [Tab, string][] = [
    ['project', 'Project'],
    ['plan', 'Work plan'],
    ['risks', 'Risks'],
    ['tables', 'Tables'],
    ['style', 'Style & page'],
    ['export', 'Export'],
  ];
  const APPEARANCE: Record<Appearance, { next: Appearance; label: string }> = {
    system: { next: 'light', label: 'Appearance: same as the system' },
    light: { next: 'dark', label: 'Appearance: light' },
    dark: { next: 'system', label: 'Appearance: dark' },
  };

  function onKey(e: KeyboardEvent) {
    if (e.key === 'Escape' && store.selected && !(e.target instanceof HTMLInputElement)) {
      store.select(null);
      return;
    }
    const mod = e.ctrlKey || e.metaKey;
    if (!mod) return;
    const k = e.key.toLowerCase();
    const inText = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
    if (k === 's') {
      e.preventDefault();
      saveProject(e.shiftKey);
    } else if (k === 'o') {
      e.preventDefault();
      open();
    } else if (!inText && k === 'z' && !e.shiftKey) {
      e.preventDefault();
      store.undo();
    } else if (!inText && (k === 'y' || (k === 'z' && e.shiftKey))) {
      e.preventDefault();
      store.redo();
    }
  }

  async function open(ask = true) {
    if (ask && !(await confirmLeave('open another project'))) return;
    if (!(await openWithPicker())) fileInput.click();
  }

  async function startNew() {
    if (await confirmLeave('start a new plan')) showNew = true;
  }

  async function onFile(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const f = input.files?.[0];
    if (f) await openFromInput(f);
    input.value = '';
  }

  function setTab(t: Tab) {
    store.ui.tab = t;
    if (t === 'risks') store.ui.preview = 'risks';
    else if (t === 'plan' || t === 'style') store.ui.preview = 'gantt';
  }

  // Tabs: arrow keys move between sections (WAI-ARIA tab pattern).
  function tabKey(e: KeyboardEvent, i: number) {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    const to = e.key === 'Home' ? 0 : e.key === 'End' ? TABS.length - 1 : d ? (i + d + TABS.length) % TABS.length : -1;
    if (to < 0) return;
    e.preventDefault();
    setTab(TABS[to][0]);
    document.getElementById(`tab-${TABS[to][0]}`)?.focus();
  }

  const title = $derived(store.project.meta.acronym || store.project.meta.title || 'Untitled project');
  const saved = $derived(store.savedAt && store.keepsCopy ? store.savedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '');

  // Without a browser copy, closing the tab would lose unsaved work: ask first.
  $effect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      // Browsers only allow their own "Leave page?" question here.
      if (store.unsaved) e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  });

  $effect(() => {
    document.title = `${title} · Planner`;
  });

  // Offer "Install" when the browser can install Planner as an app (hosted version).
  $effect(() => {
    const ready = (e: Event) => {
      e.preventDefault();
      installEvent = e as typeof installEvent;
    };
    const done = () => (installEvent = null);
    window.addEventListener('beforeinstallprompt', ready);
    window.addEventListener('appinstalled', done);
    return () => {
      window.removeEventListener('beforeinstallprompt', ready);
      window.removeEventListener('appinstalled', done);
    };
  });
</script>

<svelte:window onkeydown={onKey} />

<a class="skip" href="#panel">Skip to the editor</a>
<div class="app">
  <header class="shell">
    <div class="brand">
      <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><rect x="2" y="3" width="10" height="3.4" rx="1" /><rect x="6" y="8.3" width="12" height="3.4" rx="1" /><rect x="4" y="13.6" width="8" height="3.4" rx="1" /></svg>
      <span>Planner</span>
    </div>
    <div class="doc" title={store.project.meta.title}>
      <strong>{title}</strong>
      <span class="meta">
        {#if store.password}<span class="lock" title="Protected with a password"><LockKeyhole size={11} aria-label="Protected with a password" /></span>{/if}{store.fileName ?? 'No file yet'}{#if saved}<span class="dot" aria-hidden="true"></span><span title="Kept in this browser automatically. Use Save to keep a file.">autosaved {saved}</span>{/if}
      </span>
    </div>

    <div class="tabs" role="tablist" aria-label="Sections">
      {#each TABS as [id, label], i (id)}
        <button
          id="tab-{id}"
          role="tab"
          aria-selected={store.ui.tab === id}
          aria-controls="panel"
          tabindex={store.ui.tab === id ? 0 : -1}
          class:on={store.ui.tab === id}
          onclick={() => setTab(id)}
          onkeydown={(e) => tabKey(e, i)}>{label}</button
        >
      {/each}
    </div>

    <div class="actions">
      <button class="sb icon" onclick={() => store.undo()} disabled={!store.canUndo} aria-label="Undo (Ctrl+Z)" title="Undo (Ctrl+Z)"><Undo2 size={18} /></button>
      <button class="sb icon" onclick={() => store.redo()} disabled={!store.canRedo} aria-label="Redo (Ctrl+Y)" title="Redo (Ctrl+Y)"><Redo2 size={18} /></button>
      <span class="sep" aria-hidden="true"></span>
      <button class="sb" onclick={startNew} title="Start a new plan from a template"><FilePlus2 size={17} /><span>New</span></button>
      <button class="sb" onclick={() => open()} title="Open a .planner.json project (Ctrl+O)"><FolderOpen size={17} /><span>Open</span></button>
      <button class="sb gilt" onclick={() => saveProject()} title="Save the project file (Ctrl+S; Ctrl+Shift+S to save as)"><Save size={17} /><span>Save</span></button>
      {#if installEvent}
        <button class="sb" onclick={() => installEvent?.prompt()} title="Install Planner as an app on this computer"><AppWindow size={17} /><span>Install</span></button>
      {/if}
      <button
        class="sb icon"
        onclick={() => (store.ui.appearance = APPEARANCE[store.ui.appearance].next)}
        aria-label={APPEARANCE[store.ui.appearance].label}
        title={APPEARANCE[store.ui.appearance].label}
      >
        {#if store.ui.appearance === 'light'}<Sun size={18} />{:else if store.ui.appearance === 'dark'}<Moon size={18} />{:else}<Monitor size={18} />{/if}
      </button>
    </div>
    <input bind:this={fileInput} type="file" accept=".json,.planner.json,application/json" onchange={onFile} hidden />
  </header>

  <main class="work">
    <div class="editor" id="panel" role="tabpanel" aria-labelledby="tab-{store.ui.tab}" tabindex="-1">
      {#if store.ui.tab === 'project'}<ProjectTab />
      {:else if store.ui.tab === 'plan'}<PlanTab />
      {:else if store.ui.tab === 'risks'}<RisksTab />
      {:else if store.ui.tab === 'tables'}<TablesTab />
      {:else if store.ui.tab === 'style'}<StyleTab />
      {:else}<ExportTab />{/if}
    </div>
    <section class="desk" aria-label="Page preview">
      <Preview />
    </section>
  </main>
</div>

<!-- Partner names offered in every "lead" and "owner" field. -->
<datalist id="planner-partners">
  {#each store.project.partners as pt (pt.id)}<option value={pt.short || pt.name}>{pt.name}</option>{/each}
</datalist>

{#if showNew}
  <TemplateDialog
    onclose={() => (showNew = false)}
    onopen={() => {
      showNew = false;
      open(false);
    }}
    onchoose={() => {
      forgetFile();
      store.markClean();
      showNew = false;
      // A new project starts by choosing where to keep its file.
      saveProject(true);
    }}
  />
{/if}
{#if store.askSaveName}<SaveDialog />{/if}
{#if store.leavePrompt}<UnsavedDialog />{/if}
{#key store.passwordPrompt}{#if store.passwordPrompt}<PasswordDialog />{/if}{/key}
<Toast />

<style>
  .app {
    display: flex;
    flex-direction: column;
    height: 100%;
  }

  /* The cloth shell. */
  .shell {
    display: flex;
    align-items: center;
    gap: 18px;
    min-height: 56px;
    padding: 0 12px 0 18px;
    background: var(--cloth);
    color: var(--cloth-ink);
    flex-wrap: wrap;
    position: relative;
    z-index: 2;
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 9px;
    font-weight: 700;
    font-size: 16px;
    letter-spacing: 0.005em;
  }
  .brand svg {
    fill: var(--gilt);
  }
  .lock {
    display: inline-flex;
    margin-right: 4px;
    color: var(--gilt);
    vertical-align: -1px;
  }
  .doc {
    display: flex;
    flex-direction: column;
    justify-content: center;
    min-width: 0;
    max-width: 30ch;
    padding-left: 16px;
    border-left: 1px solid var(--cloth-rule);
    line-height: 1.25;
  }
  .doc strong {
    font-weight: 650;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .doc .meta {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    color: var(--cloth-ink-2);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .dot {
    width: 3px;
    height: 3px;
    border-radius: 50%;
    background: currentColor;
    flex: none;
  }

  .tabs {
    display: flex;
    align-self: stretch;
    gap: 2px;
    margin-left: 6px;
  }
  .tabs button {
    position: relative;
    padding: 0 12px;
    border: 0;
    background: transparent;
    color: var(--cloth-ink-2);
    font-weight: 560;
    cursor: pointer;
    white-space: nowrap;
    transition: color 150ms var(--ease);
  }
  .tabs button::after {
    content: '';
    position: absolute;
    left: 10px;
    right: 10px;
    bottom: 0;
    height: 3px;
    border-radius: 3px 3px 0 0;
    background: var(--gilt);
    transform: scaleX(0);
    transition: transform 180ms var(--ease);
  }
  .tabs button:hover {
    color: var(--cloth-ink);
  }
  .tabs button.on {
    color: #fff;
  }
  .tabs button.on::after {
    transform: scaleX(1);
  }
  .tabs button:focus-visible {
    outline-offset: -4px;
    outline-color: var(--gilt);
  }

  .actions {
    display: flex;
    align-items: center;
    gap: 4px;
    margin-left: auto;
  }
  .sep {
    width: 1px;
    height: 22px;
    margin: 0 6px;
    background: var(--cloth-rule);
  }
  /* Buttons on cloth. */
  .sb {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    height: 34px;
    padding: 0 12px;
    border: 1px solid transparent;
    border-radius: var(--r-1);
    background: transparent;
    color: var(--cloth-ink);
    font-weight: 560;
    cursor: pointer;
    transition:
      background-color 150ms var(--ease),
      transform 120ms var(--ease);
  }
  .sb:hover:not(:disabled) {
    background: var(--cloth-2);
  }
  .sb:active:not(:disabled) {
    transform: scale(0.97);
  }
  .sb:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }
  .sb.icon {
    width: 34px;
    padding: 0;
    justify-content: center;
    color: var(--cloth-ink-2);
  }
  .sb.icon:hover:not(:disabled) {
    color: var(--cloth-ink);
  }
  .sb.gilt {
    background: var(--gilt);
    color: #1b2a44;
    font-weight: 700;
  }
  .sb.gilt:hover {
    background: #d6b25c;
  }
  .sb:focus-visible {
    outline-color: var(--gilt);
  }

  .work {
    flex: 1;
    display: grid;
    grid-template-columns: clamp(440px, 39vw, 600px) 1fr;
    min-height: 0;
  }
  .editor {
    overflow-y: auto;
    padding: 22px 22px 48px;
    background: var(--endpaper);
    border-right: 1px solid var(--rule);
    scrollbar-gutter: stable;
    overscroll-behavior: contain;
  }
  .desk {
    min-width: 0;
    min-height: 0;
    background: var(--desk);
  }

  @media (max-width: 1240px) {
    .tabs {
      order: 5;
      flex-basis: 100%;
      margin: 0 0 0 -6px;
      height: 42px;
      overflow-x: auto;
    }
    .actions {
      padding: 10px 0;
    }
  }
  @media (max-width: 720px) {
    .sb span {
      display: none;
    }
    .sb {
      padding: 0 9px;
    }
    .lock {
    display: inline-flex;
    margin-right: 4px;
    color: var(--gilt);
    vertical-align: -1px;
  }
  .doc {
      display: none;
    }
  }
  @media (max-width: 960px) {
    .editor,
    .desk {
      min-width: 0;
    }
    .work {
      grid-template-columns: 1fr;
      grid-template-rows: auto auto;
      overflow-y: auto;
    }
    .editor {
      overflow: visible;
      border-right: 0;
      border-bottom: 1px solid var(--rule);
    }
  }
</style>
