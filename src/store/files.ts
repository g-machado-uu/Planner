// Opening and saving .planner.json files. Where the browser supports the File
// System Access API (Chrome, Edge, the installed app) Save writes back to the
// file that was opened; elsewhere it downloads a copy, as before.

import { downloadText, slug } from '../export/download';
import type { Project } from '../model/types';
import { store } from './project.svelte';

interface FileHandle {
  name: string;
  getFile(): Promise<File>;
  createWritable(): Promise<{ write(data: Blob | string): Promise<void>; close(): Promise<void> }>;
  queryPermission?(o: { mode: 'readwrite' }): Promise<PermissionState>;
  requestPermission?(o: { mode: 'readwrite' }): Promise<PermissionState>;
}
type PickerTypes = { description: string; accept: Record<string, string[]> }[];
interface FsWindow {
  showOpenFilePicker?(o: { types: PickerTypes; multiple?: boolean }): Promise<FileHandle[]>;
  showSaveFilePicker?(o: { suggestedName: string; types: PickerTypes }): Promise<FileHandle>;
  launchQueue?: { setConsumer(fn: (params: { files: FileHandle[] }) => void): void };
}

const TYPES: PickerTypes = [{ description: 'Planner project', accept: { 'application/json': ['.json'] } }];
const fsw = () => (typeof window === 'undefined' ? ({} as FsWindow) : (window as unknown as FsWindow));
let handle: FileHandle | null = null;

/** Can this browser save straight back to a file? */
export const canSaveInPlace = () => typeof fsw().showSaveFilePicker === 'function';

export function suggestedName(p: Project) {
  return `${slug(p.meta.acronym || p.meta.title)}.planner.json`;
}

async function readHandle(h: FileHandle) {
  const f = await h.getFile();
  if (store.openText(await f.text(), f.name)) handle = h;
}

/** Show the open dialog. Returns false when the caller should use a file input instead. */
export async function openWithPicker(): Promise<boolean> {
  const w = fsw();
  if (!w.showOpenFilePicker) return false;
  try {
    const [h] = await w.showOpenFilePicker({ types: TYPES });
    if (h) await readHandle(h);
  } catch (e) {
    if ((e as Error).name !== 'AbortError') store.notify('Could not open that file.', 'error');
  }
  return true;
}

/** A file chosen with a plain <input type=file>. */
export async function openFromInput(f: File) {
  handle = null;
  store.openText(await f.text(), f.name);
}

/** Save the project. `as`: always ask for a file name. */
export async function saveProject(as = false) {
  const p = $state.snapshot(store.project) as Project;
  const json = JSON.stringify(p, null, 2);
  const w = fsw();
  if (!w.showSaveFilePicker) {
    downloadText(json, suggestedName(p), 'application/json');
    store.notify('Project saved to your Downloads folder.');
    return;
  }
  try {
    if (!handle || as) handle = await w.showSaveFilePicker({ suggestedName: store.fileName ?? suggestedName(p), types: TYPES });
    if (handle.queryPermission && (await handle.queryPermission({ mode: 'readwrite' })) !== 'granted')
      await handle.requestPermission?.({ mode: 'readwrite' });
    const out = await handle.createWritable();
    await out.write(json);
    await out.close();
    store.fileName = handle.name;
    store.notify(`Saved ${handle.name}.`);
  } catch (e) {
    if ((e as Error).name === 'AbortError') return;
    handle = null;
    downloadText(json, suggestedName(p), 'application/json');
    store.notify('Could not save in place, so a copy went to your Downloads folder.', 'error');
  }
}

/** Installed app: open .planner.json files double-clicked in the file manager. */
export function listenForLaunchFiles() {
  fsw().launchQueue?.setConsumer(async (params) => {
    const h = params.files?.[0];
    if (h) await readHandle(h);
  });
}

/** Forget the file (after New…). */
export function forgetFile() {
  handle = null;
  store.fileName = null;
}
