<script lang="ts">
  import { TEMPLATES } from '../model/templates';
  import { store } from '../store/project.svelte';

  let { onclose }: { onclose: () => void } = $props();
  let dialog: HTMLDialogElement;
  $effect(() => {
    dialog.showModal();
  });

  function choose(id: string) {
    const t = TEMPLATES.find((x) => x.id === id)!;
    store.replace(t.make());
    store.ui.tab = id === 'blank' ? 'project' : 'plan';
    onclose();
  }
</script>

<dialog bind:this={dialog} onclose={onclose} aria-labelledby="tpl-title">
  <h2 id="tpl-title">Start a new plan</h2>
  <p class="muted">Pick a starting point. Everything can be changed afterwards. Your current plan stays in Undo, but save it first if you want to keep it.</p>
  <div class="grid">
    {#each TEMPLATES as t (t.id)}
      <button class="tpl" onclick={() => choose(t.id)}>
        <strong>{t.name}</strong>
        <span class="small muted">{t.description}</span>
      </button>
    {/each}
  </div>
  <div class="foot"><button onclick={() => dialog.close()}>Cancel</button></div>
</dialog>

<style>
  dialog {
    border: none;
    border-radius: 12px;
    padding: 22px;
    max-width: 640px;
    width: calc(100% - 32px);
    box-shadow: 0 10px 40px rgba(0, 0, 0, 0.25);
  }
  dialog::backdrop {
    background: rgba(20, 25, 35, 0.45);
  }
  h2 {
    margin: 0 0 6px;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
    gap: 10px;
    margin: 14px 0;
  }
  .tpl {
    display: flex;
    flex-direction: column;
    gap: 4px;
    text-align: left;
    padding: 12px;
  }
  .foot {
    display: flex;
    justify-content: flex-end;
  }
</style>
