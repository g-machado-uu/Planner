<script lang="ts">
  import { normHex } from '../../themes/colour';
  // Colour as 6-digit hex without '#'. Empty string = automatic (palette).
  let { value = $bindable(), auto = '', allowAuto = true }: { value: string | undefined; auto?: string; allowAuto?: boolean } = $props();
  const shown = $derived('#' + normHex(value || auto, '888888'));
</script>

<span class="colour">
  <input
    type="color"
    value={shown}
    oninput={(e) => (value = (e.currentTarget as HTMLInputElement).value.slice(1).toUpperCase())}
    title="Choose a colour"
  />
  {#if allowAuto && value}
    <button class="ghost icon small" title="Back to the palette colour" onclick={() => (value = undefined)}>auto</button>
  {/if}
</span>

<style>
  .colour {
    display: inline-flex;
    align-items: center;
    gap: 2px;
  }
  input[type='color'] {
    width: 30px;
    height: 28px;
    padding: 1px;
    border: 1px solid var(--line-2);
    border-radius: 6px;
    background: #fff;
    cursor: pointer;
  }
</style>
