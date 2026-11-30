// Application state: the current project, undo/redo history and autosave.
// Components mutate `store.project` directly (Svelte 5 deep reactivity);
// `store.track()` (called from an $effect in App) records history snapshots.

import { migrate, ProjectFileError } from '../model/migrate';
import { epsrcProject } from '../model/templates';
import type { Project } from '../model/types';

const KEY = 'planner.autosave.v1';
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

export interface UiState {
  tab: 'project' | 'plan' | 'risks' | 'style' | 'export';
  preview: 'gantt' | 'risks';
  zoom: number;
  welcomeSeen: boolean;
}

function loadUi(): UiState {
  const base: UiState = { tab: 'plan', preview: 'gantt', zoom: 0, welcomeSeen: false };
  try {
    return { ...base, ...JSON.parse(localStorage.getItem(UI_KEY) ?? '{}') };
  } catch {
    return base;
  }
}

class Store {
  project = $state<Project>(loadSaved() ?? epsrcProject());
  ui = $state<UiState>(loadUi());
  /** True when there was no autosave, i.e. first visit. */
  firstRun = loadSaved() === null;
  canUndo = $state(false);
  canRedo = $state(false);
  savedAt = $state<Date | null>(null);
  message = $state<{ text: string; kind: 'info' | 'error' } | null>(null);

  private past: string[] = [];
  private future: string[] = [];
  private current = '';
  private timer: ReturnType<typeof setTimeout> | undefined;
  private restoring = false;

  /** Called on every change; snapshots are debounced into history. */
  track(json: string) {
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

  private persist(json: string) {
    try {
      localStorage.setItem(KEY, json);
      this.savedAt = new Date();
    } catch {
      /* storage unavailable (private window): the project file is the source of truth */
    }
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

  openText(text: string) {
    try {
      this.replace(migrate(JSON.parse(text)));
      this.notify('Project opened.');
    } catch (e) {
      this.notify(e instanceof ProjectFileError ? e.message : 'Could not read that file. Is it a .planner.json project?', 'error');
    }
  }

  notify(text: string, kind: 'info' | 'error' = 'info') {
    this.message = { text, kind };
    setTimeout(() => {
      if (this.message?.text === text) this.message = null;
    }, kind === 'error' ? 7000 : 3500);
  }
}

export const store = new Store();
