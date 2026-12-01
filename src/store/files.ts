// Opening and saving .planner.json files. Where the browser supports the File
// System Access API (Chrome, Edge, the installed app) Save writes back to the
// file that was opened; elsewhere it downloads a copy. A project with a password
// is written encrypted (model/crypto.ts) and never kept in the browser.

import { downloadText, slug } from '../export/download';
import { decryptFile, encryptText, isEncrypted, WrongPasswordError } from '../model/crypto';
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

// The open file is remembered across reloads (only while the browser keeps a
// copy of the project, since the two belong together): the file name in
// localStorage and, in Chrome/Edge, the file handle in IndexedDB, so Save keeps
// writing over the same file after Planner is reopened.
const FILE_KEY = 'planner.file.v1';
const DB = 'planner';

function idb<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore('handles');
      req.onerror = () => resolve(undefined);
      req.onsuccess = () => {
        const tx = req.result.transaction('handles', mode);
        const r = fn(tx.objectStore('handles'));
        tx.oncomplete = () => resolve(r ? (r.result as T) : undefined);
        tx.onerror = () => resolve(undefined);
      };
    } catch {
      resolve(undefined);
    }
  });
}

/** Remember (or forget) the current file for the next visit. */
function rememberFile() {
  try {
    if (store.keepsCopy && store.fileName) localStorage.setItem(FILE_KEY, store.fileName);
    else localStorage.removeItem(FILE_KEY);
  } catch {
    /* storage unavailable */
  }
  if (typeof indexedDB === 'undefined') return;
  if (store.keepsCopy && handle) void idb('readwrite', (os) => os.put(handle, 'current'));
  else void idb('readwrite', (os) => os.delete('current'));
}

/** At start-up: reattach the file the restored project came from. */
export async function restoreFile() {
  if (!store.keepsCopy) {
    rememberFile();
    return;
  }
  try {
    store.fileName = localStorage.getItem(FILE_KEY);
  } catch {
    /* storage unavailable */
  }
  if (!store.fileName || typeof indexedDB === 'undefined' || !fsw().showSaveFilePicker) return;
  const h = await idb<FileHandle>('readonly', (os) => os.get('current'));
  if (h && h.name === store.fileName) handle = h;
}

/** Called when the browser-copy setting changes. */
export const fileSettingChanged = () => rememberFile();

/** Can this browser save straight back to a file? */
export const canSaveInPlace = () => typeof fsw().showSaveFilePicker === 'function';

export function suggestedName(p: Project) {
  return `${slug(p.meta.acronym || p.meta.title)}.planner.json`;
}

/** Ask for a password in Planner's dialog; null when cancelled. */
function askPassword(name: string, error = ''): Promise<string | null> {
  return new Promise((resolve) => (store.passwordPrompt = { name, error, resolve }));
}

/** Open file text (plain or password-protected). Returns true when opened. */
async function openContent(text: string, name: string): Promise<boolean> {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    store.notify('Could not read that file. Is it a .planner.json project?', 'error');
    return false;
  }
  if (!isEncrypted(raw)) {
    if (!store.openText(text, name)) return false;
    store.password = null;
    return true;
  }
  let error = '';
  for (;;) {
    const pw = await askPassword(name, error);
    if (pw === null) return false;
    try {
      const plain = await decryptFile(raw, pw);
      if (!store.openText(plain, name)) return false;
      store.password = pw;
      store.forgetBrowserCopy();
      rememberFile();
      return true;
    } catch (e) {
      if (!(e instanceof WrongPasswordError)) {
        store.notify((e as Error).message, 'error');
        return false;
      }
      error = e.message;
    }
  }
}

async function readHandle(h: FileHandle) {
  const f = await h.getFile();
  if (await openContent(await f.text(), f.name)) {
    handle = h;
    rememberFile();
  }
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
  if (await openContent(await f.text(), f.name)) rememberFile();
}

const withExt = (name: string) => (/\.json$/i.test(name) ? name : `${name.replace(/\.planner$/i, '')}.planner.json`);

/** The file's text: plain JSON, or encrypted when the project has a password. */
async function fileText(): Promise<string> {
  const json = JSON.stringify(JSON.parse(JSON.stringify(store.project)), null, 2);
  return store.password ? encryptText(json, store.password) : json;
}

/** Browsers without a save dialog for pages (e.g. Firefox): download under `name`. */
async function downloadProject(name: string) {
  const file = withExt(name.trim() || suggestedName(store.project));
  const text = await fileText();
  downloadText(text, file, 'application/json');
  store.fileName = file;
  store.markClean();
  rememberFile();
  store.notify(`Saved ${file}${store.password ? ' (password-protected)' : ''} to your browser's downloads.`);
}

/** Save the project. `as`: ask for a file name (and password) first. */
export async function saveProject(as = false) {
  const w = fsw();
  const known = w.showSaveFilePicker ? !!handle : !!store.fileName;
  if (as || !known) {
    store.askSaveName = true;
    return;
  }
  if (w.showSaveFilePicker) await writeHandle(false);
  else await downloadProject(store.fileName!);
}

/** Called by the Save dialog: `name` and the password choice (null = none). */
export async function saveFromDialog(name: string, password: string | null) {
  store.password = password;
  if (password) store.forgetBrowserCopy();
  if (fsw().showSaveFilePicker) await writeHandle(true, withExt(name.trim() || suggestedName(store.project)));
  else await downloadProject(name);
}

async function writeHandle(pick: boolean, name?: string) {
  const w = fsw();
  const p = JSON.parse(JSON.stringify(store.project)) as Project;
  let text = '';
  try {
    if (pick || !handle) handle = await w.showSaveFilePicker!({ suggestedName: name ?? store.fileName ?? suggestedName(p), types: TYPES });
    if (handle.queryPermission && (await handle.queryPermission({ mode: 'readwrite' })) !== 'granted')
      if ((await handle.requestPermission?.({ mode: 'readwrite' })) === 'denied') throw new Error('permission');
    text = await fileText();
    const out = await handle.createWritable();
    await out.write(text);
    await out.close();
    store.fileName = handle.name;
    store.markClean();
    rememberFile();
    store.notify(`Saved ${handle.name}${store.password ? ' (password-protected)' : ''}.`);
  } catch (e) {
    if ((e as Error).name === 'AbortError') return;
    handle = null;
    downloadText(text || (await fileText()), suggestedName(p), 'application/json');
    store.notify('Could not save in place, so a copy went to your Downloads folder.', 'error');
  }
}

/** Installed app: open .planner.json files double-clicked in the file manager. */
export function listenForLaunchFiles() {
  fsw().launchQueue?.setConsumer(async (params) => {
    const h = params.files?.[0];
    if (h && (await confirmLeave(`open ${h.name}`))) await readHandle(h);
  });
}

/** Forget the file (after New…). */
export function forgetFile() {
  handle = null;
  store.fileName = null;
  store.password = null;
  rememberFile();
}

// ------------------------------------------------------- unsaved changes --

/** Save, and wait for the Save dialog if one opens. True when the work is saved. */
export async function saveAndWait(as = false): Promise<boolean> {
  await saveProject(as);
  if (store.askSaveName) await new Promise<void>((r) => (store.onSaveDialogClosed = r));
  return !store.unsaved;
}

/** Before replacing the project (New, Open): offer to save unsaved changes.
 *  True when it is fine to go on. */
export async function confirmLeave(action: string): Promise<boolean> {
  if (!store.unsaved) return true;
  const choice = await new Promise<'save' | 'saveas' | 'discard' | 'cancel'>((resolve) => (store.leavePrompt = { action, resolve }));
  if (choice === 'cancel') return false;
  if (choice === 'discard') return true;
  return saveAndWait(choice === 'saveas');
}
