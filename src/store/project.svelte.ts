// Application state: the current project, undo/redo history and autosave.
// Components mutate `store.project` directly (Svelte 5 deep reactivity);
// `store.track()` (called from an $effect in App) records history snapshots.

import { migrate, ProjectFileError } from '../model/migrate';
import type { TableId } from '../model/doc-table';
import { epsrcProject } from '../model/templates';
import type { Id, Project } from '../model/types';

const KEY = 'planner.autosave.v1';
const DIRTY_KEY = 'planner.unsaved.v1';

function loadDirty(): boolean {
  try {
    return localStorage.getItem(DIRTY_KEY) === '1';
  } catch {
    return false;
  }
}
const UI_KEY = 'planner.ui.v1';
const MAX_HISTORY = 100;

function loadSaved(): Project | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? migrate(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export type Tab = 'project' | 'plan' | 'risks' | 'tables' | 'style' | 'export';
export type PreviewView = 'gantt' | TableId;
export type Appearance = 'system' | 'light' | 'dark';

export interface UiState {
  tab: Tab;
  preview: PreviewView;
  zoom: number;
  welcomeSeen: boolean;
  appearance: Appearance;
  /** Work packages folded to their spine in the editor. */
  collapsed: string[];
  /** Keep a working copy of the project in this browser (autosave). */
  keepCopy: boolean;
}

export const TAB_IDS: Tab[] = ['project', 'plan', 'risks', 'tables', 'style', 'export'];
const PREVIEWS: PreviewView[] = ['gantt', 'risks', 'deliverables', 'milestones', 'effort'];

function loadUi(): UiState {
  const base: UiState = { tab: 'plan', preview: 'gantt', zoom: 0, welcomeSeen: false, appearance: 'system', collapsed: [], keepCopy: true };
  let out = base;
  try {
    out = { ...base, ...JSON.parse(localStorage.getItem(UI_KEY) ?? '{}') };
  } catch {
    /* storage unavailable */
  }
  // Deep links: #tab=style&view=deliverables
  try {
    const h = new URLSearchParams(location.hash.replace(/^#/, ''));
    const tab = h.get('tab') as Tab | null;
    const view = h.get('view') as PreviewView | null;
    if (tab && TAB_IDS.includes(tab)) out.tab = tab;
    if (view && PREVIEWS.includes(view)) out.preview = view;
  } catch {
    /* no location (tests) */
  }
  if (!TAB_IDS.includes(out.tab)) out.tab = 'plan';
  if (!PREVIEWS.includes(out.preview)) out.preview = 'gantt';
  return out;
}

/** What is selected in the editor and highlighted on the page. */
export interface Selection {
  kind: 'task' | 'wp' | 'milestone' | 'deliverable' | 'event';
  id: Id;
}

class Store {
  project = $state<Project>(loadSaved() ?? epsrcProject());
  ui = $state<UiState>(loadUi());
  /** True when there was no autosave, i.e. first visit. */
  firstRun = loadSaved() === null;
  canUndo = $state(false);
  canRedo = $state(false);
  savedAt = $state<Date | null>(null);
  message = $state<{ text: string; kind: 'info' | 'error'; action?: { label: string; run: () => void } } | null>(null);
  selected = $state<Selection | null>(null);
  /** Increments when the selection should be scrolled into view in the editor. */
  reveal = $state(0);
  /** Name of the file the project was opened from or saved to (if known). */
  fileName = $state<string | null>(null);
  /** Show Planner's own "Save as" dialog. */
  askSaveName = $state(false);
  /** Password of the current project file, if it is protected. Memory only:
   *  never stored in the browser or in the project. */
  password = $state<string | null>(null);
  /** Asking for the password of a protected file being opened. */
  passwordPrompt = $state<{ name: string; error: string; resolve: (pw: string | null) => void } | null>(null);
  /** Called when the Save dialog closes (saveAndWait). */
  onSaveDialogClosed: (() => void) | null = null;
  /** "Unsaved changes" question before New/Open. */
  leavePrompt = $state<{ action: string; resolve: (c: 'save' | 'saveas' | 'discard' | 'cancel') => void } | null>(null);
  /** The project as last saved or opened, to warn about unsaved changes.
   *  A restored browser copy that had unsaved changes stays "unsaved". */
  cleanJson = loadDirty() ? '' : JSON.stringify(this.project);
  /** True while a bar is being dragged: history waits for the drop. */
  private gesture = false;

  private past: string[] = [];
  private future: string[] = [];
  private current = '';
  private timer: ReturnType<typeof setTimeout> | undefined;
  private restoring = false;

  /** Called on every change; snapshots are debounced into history. */
  track(json: string) {
    if (this.gesture) return;
    if (this.restoring) {
      this.restoring = false;
      this.current = json;
      this.persist(json);
      return;
    }
    if (!this.current) {
      this.current = json;
      return;
    }
    if (json === this.current) return;
    clearTimeout(this.timer);
    const before = this.current;
    this.current = json;
    // Coalesce bursts of typing into a single undo step.
    if (this.past[this.past.length - 1] !== before) this.past.push(before);
    if (this.past.length > MAX_HISTORY) this.past.shift();
    this.future = [];
    this.timer = setTimeout(() => this.persist(json), 400);
    this.canUndo = this.past.length > 0;
    this.canRedo = false;
  }

  /** Is a copy of the project kept in this browser? Never for protected projects. */
  get keepsCopy() {
    return this.ui.keepCopy && !this.password;
  }

  /** Remove the project from the browser's storage (UI settings stay). */
  forgetBrowserCopy() {
    clearTimeout(this.timer);
    this.savedAt = null;
    try {
      localStorage.removeItem(KEY);
      localStorage.removeItem(DIRTY_KEY);
    } catch {
      /* storage unavailable */
    }
  }

  /** Turn the browser copy on or off. */
  setKeepCopy(on: boolean) {
    this.ui.keepCopy = on;
    this.saveUi();
    if (on) this.persist(JSON.stringify(this.project));
    else this.forgetBrowserCopy();
  }

  /** Changes since the last save or open? */
  get unsaved() {
    return JSON.stringify(this.project) !== this.cleanJson;
  }

  markClean() {
    this.cleanJson = JSON.stringify(this.project);
    this.persist(this.cleanJson);
  }

  private persist(json: string) {
    if (!this.keepsCopy) {
      this.forgetBrowserCopy();
      return;
    }
    try {
      localStorage.setItem(KEY, json);
      localStorage.setItem(DIRTY_KEY, json === this.cleanJson ? '0' : '1');
      this.savedAt = new Date();
    } catch {
      /* storage unavailable (private window): the project file is the source of truth */
    }
  }

  /** Delete something and offer "Undo" in a notice, instead of asking first.
   *  The notice's Undo only applies while nothing else has changed. */
  removed(text: string, fn: () => void) {
    const before = JSON.stringify(this.project);
    fn();
    const after = JSON.stringify(this.project);
    this.notify(text, 'info', {
      label: 'Undo',
      run: () => {
        if (JSON.stringify(this.project) === after) this.project = JSON.parse(before) as Project;
        else this.notify('Other changes were made since. Use Undo in the top bar to step back.', 'error');
      },
    });
  }

  /** Start a drag: changes until endGesture() become one undo step. */
  beginGesture() {
    this.gesture = true;
  }

  endGesture() {
    this.gesture = false;
    this.track(JSON.stringify(this.project));
  }

  /** Select an item; `reveal` also scrolls the editor to it. */
  select(sel: Selection | null, reveal = false) {
    this.selected = sel;
    if (reveal && sel) this.reveal++;
  }

  saveUi() {
    try {
      localStorage.setItem(UI_KEY, JSON.stringify(this.ui));
    } catch {
      /* ignore */
    }
  }

  private restore(json: string) {
    this.restoring = true;
    this.project = migrate(JSON.parse(json));
  }

  undo() {
    const prev = this.past.pop();
    if (!prev) return;
    this.future.push(this.current);
    this.restore(prev);
    this.canUndo = this.past.length > 0;
    this.canRedo = true;
  }

  redo() {
    const next = this.future.pop();
    if (!next) return;
    this.past.push(this.current);
    this.restore(next);
    this.canUndo = true;
    this.canRedo = this.future.length > 0;
  }

  /** Replace the whole project (template, opened file). Undoable. */
  replace(p: Project) {
    if (this.current) this.past.push(this.current);
    this.future = [];
    this.canUndo = this.past.length > 0;
    this.canRedo = false;
    this.restoring = true;
    this.project = p;
  }

  openText(text: string, name?: string): boolean {
    try {
      this.replace(migrate(JSON.parse(text)));
      this.fileName = name ?? null;
      this.cleanJson = JSON.stringify(this.project);
      this.notify(name ? `Opened ${name}.` : 'Project opened.');
    } catch (e) {
      this.notify(e instanceof ProjectFileError ? e.message : 'Could not read that file. Is it a .planner.json project?', 'error');
      return false;
    }
    return true;
  }

  notify(text: string, kind: 'info' | 'error' = 'info', action?: { label: string; run: () => void }) {
    this.message = { text, kind, action };
    setTimeout(
      () => {
        if (this.message?.text === text) this.message = null;
      },
      action ? 12000 : kind === 'error' ? 7000 : 3500,
    );
  }
}

export const store = new Store();
