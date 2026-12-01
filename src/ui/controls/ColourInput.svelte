<script lang="ts">
  import { RotateCcw } from '@lucide/svelte';
  import { normHex } from '../../themes/colour';
  // Colour as 6-digit hex without '#'. Empty = automatic (palette colour).
  let { value = $bindable(), auto = '', allowAuto = true, label = 'Colour' }: { value: string | undefined; auto?: string; allowAuto?: boolean; label?: string } = $props();
  const shown = $derived('#' + normHex(value || auto, '888888'));
</script>

<span class="colour">
  <input
    type="color"
    value={shown}
    aria-label={label}
    title={value ? label : `${label} (from the palette)`}
    oninput={(e) => (value = (e.currentTarget as HTMLInputElement).value.slice(1).toUpperCase())}
  />
  {#if allowAuto && value}
    <button class="btn icon sm" title="Back to the palette colour" aria-label="Back to the palette colour" onclick={() => (value = undefined)}><RotateCcw size={14} /></button>
  {/if}
</span>

<style>
  .colour {
    display: inline-flex;
    align-items: center;
    gap: 2px;
  }
  input[type='color'] {
    width: 28px;
    height: 28px;
    padding: 0;
    border: 0;
    border-radius: var(--r-1);
    background: none;
    cursor: pointer;
  }
  input[type='color']::-webkit-color-swatch-wrapper {
    padding: 0;
  }
  input[type='color']::-webkit-color-swatch {
    border: 0;
    border-radius: var(--r-1);
    box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.15);
  }
  input[type='color']::-moz-color-swatch {
    border: 0;
    border-radius: var(--r-1);
    box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.15);
  }
</style>
