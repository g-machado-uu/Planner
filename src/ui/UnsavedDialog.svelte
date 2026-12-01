<script lang="ts">
  // "You have unsaved changes": before New or Open replaces the project.
  import { TriangleAlert } from '@lucide/svelte';
  import { store } from '../store/project.svelte';

  let dialog: HTMLDialogElement;
  const ask = store.leavePrompt!;
  const title = store.project.meta.acronym || store.project.meta.title || 'this project';

  $effect(() => {
    dialog.showModal();
  });

  function choose(c: 'save' | 'saveas' | 'discard' | 'cancel') {
    store.leavePrompt = null;
    ask.resolve(c);
  }
</script>

<dialog
  bind:this={dialog}
  aria-labelledby="unsaved-title"
  aria-describedby="unsaved-desc"
  oncancel={(e) => {
    e.preventDefault();
    choose('cancel');
  }}
>
  <div class="body">
    <h2 id="unsaved-title"><TriangleAlert size={20} /> Unsaved changes</h2>
    <p id="unsaved-desc">
      {title} has changes that are not saved{store.fileName ? ` to ${store.fileName}` : ' to a file'}. Save them before you {ask.action}?
    </p>
    <div class="end">
      <button class="btn danger-text" onclick={() => choose('discard')}>Discard changes</button>
      <span class="grow"></span>
      <button class="btn" onclick={() => choose('cancel')}>Cancel</button>
      <button class="btn" onclick={() => choose('saveas')}>Save as…</button>
      <button class="btn primary" onclick={() => choose('save')}>Save</button>
    </div>
  </div>
</dialog>

<style>
  dialog {
    width: min(520px, calc(100% - 32px));
    padding: 0;
    border: 0;
    border-radius: var(--r-3);
    background: var(--leaf);
    color: var(--ink);
    box-shadow: var(--lift-2);
  }
  dialog::backdrop {
    background: rgba(13, 20, 33, 0.5);
  }
  .body {
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 20px 22px 22px;
  }
  h2 {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 0;
    font-size: 19px;
    font-weight: 680;
  }
  h2 :global(svg) {
    color: var(--warn);
  }
  p {
    margin: 0;
    color: var(--ink-2);
  }
  .end {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
  }
  .grow {
    flex: 1;
  }
  .danger-text {
    color: var(--danger);
  }
</style>
