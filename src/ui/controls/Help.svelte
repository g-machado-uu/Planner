<script lang="ts">
  // Small (?) badge with an explanation on hover or keyboard focus.
  let { text }: { text: string } = $props();
</script>

<button type="button" class="help" aria-label={text}>?<span class="tip" aria-hidden="true">{text}</span></button>

<style>
  .help {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 15px;
    height: 15px;
    padding: 0;
    border: 1px solid var(--line-2);
    border-radius: 50%;
    background: #fff;
    color: var(--muted);
    cursor: help;
    font-size: 10px;
    font-weight: 700;
    line-height: 1;
  }
  .tip {
    display: none;
    position: absolute;
    left: 50%;
    top: 125%;
    transform: translateX(-50%);
    width: 240px;
    background: #1d2330;
    color: #fff;
    padding: 7px 9px;
    border-radius: 6px;
    font-size: 12px;
    line-height: 1.4;
    z-index: 50;
    box-shadow: var(--shadow);
    text-transform: none;
    letter-spacing: normal;
  }
  .help:hover .tip,
  .help:focus .tip {
    display: block;
  }
</style>
