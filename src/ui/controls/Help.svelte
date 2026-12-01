<script lang="ts">
  // (?) badge with an explanation on hover or keyboard focus. The tip is
  // positioned on the viewport so scrolling panels never clip it.
  import { CircleHelp } from '@lucide/svelte';
  let { text }: { text: string } = $props();
  let btn: HTMLButtonElement;
  let pos = $state<{ x: number; y: number; above: boolean } | null>(null);
  const id = `help-${Math.random().toString(36).slice(2, 8)}`;

  function show() {
    const r = btn.getBoundingClientRect();
    const above = r.bottom + 140 > window.innerHeight;
    const x = Math.max(136, Math.min(window.innerWidth - 136, r.left + r.width / 2));
    pos = { x, y: above ? r.top - 8 : r.bottom + 8, above };
  }
</script>

<button
  type="button"
  class="help"
  bind:this={btn}
  aria-label="Help"
  aria-describedby={id}
  onmouseenter={show}
  onmouseleave={() => (pos = null)}
  onfocus={show}
  onblur={() => (pos = null)}
  onkeydown={(e) => e.key === 'Escape' && (pos = null)}><CircleHelp size={15} /></button
>
<span {id} role="tooltip" class="tip" class:on={pos} class:above={pos?.above} style={pos ? `left:${pos.x}px; top:${pos.y}px` : ''}>{text}</span>

<style>
  .help {
    display: inline-grid;
    place-items: center;
    width: 22px;
    height: 22px;
    margin: -3px 0;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: transparent;
    color: var(--ink-3);
    cursor: help;
    vertical-align: middle;
  }
  .help:hover,
  .help:focus-visible {
    color: var(--action);
    background: var(--action-wash);
  }
  .tip {
    position: fixed;
    z-index: 200;
    width: max-content;
    max-width: 260px;
    padding: 8px 11px;
    border-radius: var(--r-1);
    background: var(--cloth);
    color: var(--cloth-ink);
    box-shadow: var(--lift-2);
    font-size: 12.5px;
    font-weight: 400;
    line-height: 1.45;
    letter-spacing: normal;
    text-transform: none;
    text-align: left;
    pointer-events: none;
    transform: translate(-50%, 0);
    opacity: 0;
    visibility: hidden;
  }
  .tip.above {
    transform: translate(-50%, -100%);
  }
  .tip.on {
    opacity: 1;
    visibility: visible;
    transition: opacity 140ms var(--ease);
  }
</style>
