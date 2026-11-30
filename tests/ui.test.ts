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
});

const click = (el: Element | null | undefined) => {
  if (!el) throw new Error('element not found');
  (el as HTMLElement).click();
  flushSync();
};
const byText = (root: ParentNode, sel: string, text: string) =>
  [...root.querySelectorAll(sel)].find((e) => e.textContent?.trim().startsWith(text));

describe('app', () => {
  it('mounts, edits and switches tabs', () => {
    const target = document.createElement('div');
    document.body.appendChild(target);
    mount(App, { target });
    flushSync();
    // Template dialog on first run: pick the funded project.
    click(byText(document, 'dialog button', 'Research grant (EPSRC-style)'));
    expect(store.project.wps.length).toBe(4);
    expect(target.querySelector('.page svg')).toBeTruthy();

    // Add a work package and a task.
    click(byText(target, 'button', '+ Work package'));
    expect(store.project.wps.length).toBe(5);
    const cards = target.querySelectorAll('.card');
    click(byText(cards[cards.length - 1], 'button', '+ Task'));
    expect(store.project.tasks.filter((t) => t.wpId === store.project.wps[4].id)).toHaveLength(1);
    expect(target.querySelector('.page svg')!.innerHTML.includes('Work package 5')).toBe(true);

    // Undo restores the previous state.
    store.track(JSON.stringify(store.project));
    store.undo();
    flushSync();

    // Simple mode, other tabs.
    click(byText(target, 'button', 'Simple (students)'));
    expect(store.project.mode).toBe('simple');
    for (const tab of ['Project', 'Risks', 'Style & page', 'Export', 'Work plan']) {
      click(byText(target, '[role=tab]', tab));
      expect(target.querySelector('[role=tabpanel]')!.children.length).toBeGreaterThan(0);
    }
    click(byText(target, '[role=tab]', 'Style & page'));
    click(byText(target, '.theme .name', 'Modern pill')?.closest('button'));
    expect(store.project.style.themeId).toBe('pill');
    click(byText(target, '[role=tab]', 'Risks'));
    click(byText(target, 'button', '+ Risk'));
    expect(target.querySelector('.paper table')).toBeTruthy();
  });
});
