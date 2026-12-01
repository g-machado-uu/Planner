<script lang="ts">
  import { CircleAlert, CircleCheck, X } from '@lucide/svelte';
  import { store } from '../store/project.svelte';
</script>

<!-- The live region stays in the page so screen readers announce each notice. -->
<div class="region" role="status" aria-live="polite" aria-atomic="true">
{#if store.message}
  {@const m = store.message}
  <div class="toast" class:error={m.kind === 'error'}>
    {#if m.kind === 'error'}<CircleAlert size={18} aria-hidden="true" />{:else}<CircleCheck size={18} aria-hidden="true" />{/if}
    <span>{m.text}</span>
    {#if m.action}
      <button
        class="act"
        onclick={() => {
          const run = m.action?.run;
          store.message = null;
          run?.();
        }}>{m.action.label}</button
      >
    {/if}
    <button class="close" aria-label="Dismiss" onclick={() => (store.message = null)}><X size={16} /></button>
  </div>
{/if}
</div>

<style>
  .toast {
    position: fixed;
    left: 50%;
    bottom: 22px;
    z-index: 100;
    display: flex;
    align-items: center;
    gap: 10px;
    max-width: min(560px, calc(100vw - 32px));
    padding: 8px 8px 8px 14px;
    border-radius: var(--r-2);
    background: var(--cloth);
    color: var(--cloth-ink);
    box-shadow: var(--lift-2);
    transform: translateX(-50%);
    animation: rise 220ms var(--ease);
  }
  .toast :global(svg) {
    flex: none;
    color: var(--gilt);
  }
  .toast.error {
    background: #7d1f1f;
  }
  .toast.error :global(svg) {
    color: #ffd2cc;
  }
  .act {
    height: 28px;
    padding: 0 11px;
    border: 0;
    border-radius: var(--r-1);
    background: var(--gilt);
    color: #1b2a44;
    font-weight: 700;
    cursor: pointer;
  }
  .close {
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    border: 0;
    border-radius: var(--r-1);
    background: transparent;
    color: inherit;
    opacity: 0.75;
    cursor: pointer;
  }
  .close:hover {
    opacity: 1;
    background: rgba(255, 255, 255, 0.1);
  }
  @keyframes rise {
    from {
      opacity: 0;
      transform: translate(-50%, 8px);
    }
  }
</style>
