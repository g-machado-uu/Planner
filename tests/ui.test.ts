// @vitest-environment jsdom
// Smoke test: mount the real app, click through the main flows and make sure
// nothing throws and the preview reacts.
import { describe, expect, it, beforeAll } from 'vitest';
import { flushSync, mount } from 'svelte';
import App from '../src/ui/App.svelte';
import { store } from '../src/store/project.svelte';

beforeAll(() => {
  // jsdom lacks these.
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.open = false;
    this.dispatchEvent(new Event('close'));
  };
  Element.prototype.scrollIntoView ??= function () {};
});

const click = (el: Element | null | undefined) => {
  if (!el) throw new Error('element not found');
  (el as HTMLElement).click();
  flushSync();
};
const byText = (root: ParentNode, sel: string, text: string) =>
  [...root.querySelectorAll(sel)].find((e) => e.textContent?.trim().startsWith(text));
const tab = (target: HTMLElement, name: string) => click(byText(target, '[role=tab]', name));

describe('app', () => {
  it('mounts, edits and switches sections', async () => {
    const target = document.createElement('div');
    document.body.appendChild(target);
    mount(App, { target });
    flushSync();

    // Template dialog on first run: pick the funded project.
    click(byText(document, 'dialog .tpl .name', 'Research grant (EPSRC-style)')?.closest('button'));
    expect(store.project.wps.length).toBe(4);
    expect(target.querySelector('.page svg')).toBeTruthy();
    // A new project asks for a file name first (no system save dialog in jsdom).
    expect(store.askSaveName).toBe(true);
    const nameInput = document.querySelector<HTMLInputElement>('#save-title')!.closest('form')!.querySelector('input')!;
    expect(nameInput.value).toBe('AQUASENSE');
    click(byText(document, 'dialog form button', 'Cancel'));
    expect(store.askSaveName).toBe(false);
    expect(target.querySelector('.status')!.textContent).toContain('Fits on one page');

    // Add a work package and a task.
    click(byText(target, 'button', 'Work package'));
    expect(store.project.wps.length).toBe(5);
    const cards = target.querySelectorAll('article.wp');
    click(byText(cards[cards.length - 1], '.adds button', 'Task'));
    expect(store.project.tasks.filter((t) => t.wpId === store.project.wps[4].id)).toHaveLength(1);
    expect(target.querySelector('.page svg')!.innerHTML.includes('Work package 5')).toBe(true);

    // Folding a work package to its spine hides its tasks.
    const spine = cards[0].querySelector('.spine')!;
    const before = cards[0].querySelectorAll('.task').length;
    expect(before).toBeGreaterThan(0);
    click(spine);
    expect(target.querySelectorAll('article.wp')[0].querySelectorAll('.task').length).toBe(0);
    click(target.querySelectorAll('article.wp')[0].querySelector('.spine'));

    // Keyboard on the page: the first bar moves one period right.
    const hit = target.querySelector<HTMLElement>('.hit.task')!;
    const task = store.project.tasks.find((t) => t.id === hit.dataset.id)!;
    expect(task).toBeTruthy();
    const start = task.segments[0].start;
    hit.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    flushSync();
    expect(store.project.tasks.find((t) => t.id === task.id)!.segments[0].start).toBe(Math.min(start + 1, store.project.duration));

    // Undo restores the previous state.
    store.track(JSON.stringify(store.project));
    store.undo();
    flushSync();

    // Tables: the person-months grid and its preview.
    tab(target, 'Tables');
    expect(target.querySelector('table.effort')).toBeTruthy();
    click(byText(target, '[role=tabpanel] button', 'Preview'));
    expect(store.ui.preview).toBe('effort');
    expect(target.querySelector('.sheet table')).toBeTruthy();
    click(byText(target, '.views button', 'Chart'));

    // Style and page: custom paper and a theme.
    tab(target, 'Style & page');
    const paper = target.querySelector<HTMLSelectElement>('[role=tabpanel] select')!;
    paper.value = 'custom';
    paper.dispatchEvent(new Event('change', { bubbles: true }));
    flushSync();
    expect(store.project.page.paper).toBe('custom');
    click(byText(target, '.theme .name', 'Modern pill')?.closest('button'));
    expect(store.project.style.themeId).toBe('pill');

    // Simple mode and every section.
    tab(target, 'Work plan');
    click(byText(target, '.segmented button', 'Simple'));
    expect(store.project.mode).toBe('simple');
    for (const name of ['Project', 'Risks', 'Tables', 'Style & page', 'Export', 'Work plan']) {
      tab(target, name);
      expect(target.querySelector('[role=tabpanel]')!.children.length).toBeGreaterThan(0);
    }

    // Risks: adding one shows the register.
    tab(target, 'Risks');
    click(byText(target, '.sec button', 'Risk'));
    expect(store.ui.preview).toBe('risks');
    expect(target.querySelector('.sheet table')).toBeTruthy();

    // Deleting offers Undo in a notice.
    const n = store.project.risks.length;
    store.removed('Deleted.', () => store.project.risks.splice(0, 1));
    flushSync();
    expect(store.project.risks.length).toBe(n - 1);
    click(target.querySelector('.toast .act'));
    expect(store.project.risks.length).toBe(n);

    // No browser copy: off by choice, and always off for password-protected files.
    expect(store.keepsCopy).toBe(true);
    store.setKeepCopy(false);
    expect(store.keepsCopy).toBe(false);
    expect(store.savedAt).toBeNull();
    store.setKeepCopy(true);
    store.password = 'secret-pass';
    expect(store.keepsCopy).toBe(false);
    store.password = null;

    // Unsaved changes: New asks first. Cancel keeps the plan; Discard goes on.
    expect(store.unsaved).toBe(true);
    const newBtn = byText(target, '.actions button', 'New');
    click(newBtn);
    await Promise.resolve();
    flushSync();
    expect(document.querySelector('#unsaved-title')).toBeTruthy();
    click(byText(document, 'dialog .end button', 'Cancel'));
    await new Promise((r) => setTimeout(r));
    flushSync();
    expect(document.querySelector('#tpl-title')).toBeNull();
    click(newBtn);
    await Promise.resolve();
    flushSync();
    click(byText(document, 'dialog .end button', 'Discard changes'));
    await new Promise((r) => setTimeout(r));
    flushSync();
    expect(document.querySelector('#tpl-title')).toBeTruthy();
    click(document.querySelector('#tpl-title')!.closest('dialog')!.querySelector('button[aria-label=Close]'));

    // Appearance cycles system → light → dark.
    const appearance = target.querySelector<HTMLElement>('[aria-label^="Appearance"]')!;
    click(appearance);
    click(appearance);
    expect(document.documentElement.dataset.theme).toBe('dark');
  });
});
