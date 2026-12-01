<script lang="ts" module>
  import type { Component } from 'svelte';
  export interface MenuItem {
    label: string;
    icon?: Component<{ size?: number }>;
    run: () => void;
    danger?: boolean;
    disabled?: boolean;
    /** Keyboard hint shown on the right, e.g. "Alt+↑". */
    hint?: string;
  }
</script>

<script lang="ts">
  // "⋯" button with a small menu of row actions. Keyboard: Enter/Space or
  // ArrowDown opens, arrows move, Escape closes and returns focus.
  import { Ellipsis } from '@lucide/svelte';
  import { tick } from 'svelte';

  let { items, label }: { items: MenuItem[]; label: string } = $props();
  let open = $state(false);
  let btn: HTMLButtonElement;
  let menu = $state<HTMLDivElement>();
  let pos = $state({ x: 0, y: 0, up: false });
  const id = `menu-${Math.random().toString(36).slice(2, 8)}`;

  async function show(focusLast = false) {
    const r = btn.getBoundingClientRect();
    const up = r.bottom + 44 * items.length + 16 > window.innerHeight;
    pos = { x: Math.max(8, r.right - 220), y: up ? r.top - 6 : r.bottom + 6, up };
    open = true;
    await tick();
    const els = buttons();
    (focusLast ? els[els.length - 1] : els[0])?.focus();
  }
  function hide(returnFocus = true) {
    open = false;
    if (returnFocus) btn.focus();
  }
  const buttons = () => [...(menu?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [])];

  function onMenuKey(e: KeyboardEvent) {
    const els = buttons();
    const i = els.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const d = e.key === 'ArrowDown' ? 1 : -1;
      els[(i + d + els.length) % els.length]?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      els[0]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      els[els.length - 1]?.focus();
    } else if (e.key === 'Escape' || e.key === 'Tab') {
      e.preventDefault();
      hide();
    }
  }
</script>

<svelte:window
  onpointerdown={(e) => {
    if (open && !menu?.contains(e.target as Node) && !btn.contains(e.target as Node)) hide(false);
  }}
  onresize={() => open && hide(false)}
/>

<button
  bind:this={btn}
  class="btn icon sm trigger"
  class:open
  aria-label={label}
  title={label}
  aria-haspopup="menu"
  aria-expanded={open}
  aria-controls={open ? id : undefined}
  onclick={() => (open ? hide() : show())}
  onkeydown={(e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      show(e.key === 'ArrowUp');
    }
  }}><Ellipsis size={16} /></button
>

{#if open}
  <div bind:this={menu} {id} class="menu" class:up={pos.up} role="menu" aria-label={label} tabindex="-1" style="left:{pos.x}px; top:{pos.y}px" onkeydown={onMenuKey}>
    {#each items as it (it.label)}
      <button
        role="menuitem"
        class:danger={it.danger}
        disabled={it.disabled}
        onclick={() => {
          hide();
          it.run();
        }}
      >
        {#if it.icon}<it.icon size={15} />{/if}
        <span class="grow">{it.label}</span>
        {#if it.hint}<kbd>{it.hint}</kbd>{/if}
      </button>
    {/each}
  </div>
{/if}

<style>
  .trigger.open {
    background: var(--action-wash);
    color: var(--ink);
  }
  .menu {
    position: fixed;
    z-index: 150;
    width: 220px;
    padding: 5px;
    border-radius: var(--r-2);
    background: var(--leaf);
    box-shadow: var(--lift-2);
    transform-origin: top right;
    animation: pop 150ms var(--ease);
  }
  .menu.up {
    transform: translateY(-100%);
    transform-origin: bottom right;
    animation-name: pop-up;
  }
  .menu button {
    display: flex;
    align-items: center;
    gap: 9px;
    width: 100%;
    height: 34px;
    padding: 0 10px;
    border: 0;
    border-radius: var(--r-1);
    background: transparent;
    color: var(--ink);
    text-align: left;
    cursor: pointer;
  }
  .menu button :global(svg) {
    color: var(--ink-3);
  }
  .menu button:hover:not(:disabled),
  .menu button:focus-visible {
    background: var(--action-wash);
    outline: none;
  }
  .menu button:disabled {
    color: var(--ink-4);
    cursor: not-allowed;
  }
  .menu button.danger {
    color: var(--danger);
  }
  .menu button.danger :global(svg) {
    color: var(--danger);
  }
  .menu button.danger:hover,
  .menu button.danger:focus-visible {
    background: var(--danger-wash);
  }
  kbd {
    font-family: var(--font);
    font-size: 11.5px;
    color: var(--ink-3);
  }
  @keyframes pop {
    from {
      opacity: 0;
      transform: scale(0.96);
    }
  }
  @keyframes pop-up {
    from {
      opacity: 0;
      transform: translateY(-100%) scale(0.96);
    }
  }
</style>
