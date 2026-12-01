<script lang="ts">
  // "Save as" for browsers that do not let pages open the system save dialog
  // (Firefox, Safari). The file goes where the browser puts downloads.
  import { Save, X } from '@lucide/svelte';
  import { downloadProject, suggestedName } from '../store/files';
  import { store } from '../store/project.svelte';

  let dialog: HTMLDialogElement;
  let input: HTMLInputElement;
  let name = $state((store.fileName ?? suggestedName(store.project)).replace(/\.planner\.json$|\.json$/i, ''));
  const firefox = typeof navigator !== 'undefined' && /firefox/i.test(navigator.userAgent);

  $effect(() => {
    dialog.showModal();
    input.select();
  });

  function save(e: SubmitEvent) {
    e.preventDefault();
    downloadProject(name);
    dialog.close();
  }
</script>

<dialog bind:this={dialog} onclose={() => (store.askSaveName = false)} aria-labelledby="save-title">
  <form onsubmit={save}>
    <header>
      <h2 id="save-title">Save the project</h2>
      <button type="button" class="btn icon" aria-label="Close" title="Close" onclick={() => dialog.close()}><X size={18} /></button>
    </header>
    <label class="field">File name
      <span class="name">
        <input bind:this={input} type="text" bind:value={name} spellcheck="false" autocomplete="off" required />
        <span class="ext">.planner.json</span>
      </span>
    </label>
    <p class="hint">
      Your browser saves the file in its downloads folder{firefox ? '' : ', or asks you where if it is set to'}.
      {#if firefox}
        To choose the folder every time, turn on <strong>Always ask you where to save files</strong> in Firefox: Settings → General → Files and Applications.
      {:else}
        To choose the folder every time, turn on <strong>Ask where to save each file</strong> in your browser's download settings.
      {/if}
      Reopen the file later with <strong>Open</strong>.
    </p>
    <div class="end">
      <button type="button" class="btn" onclick={() => dialog.close()}>Cancel</button>
      <button type="submit" class="btn primary"><Save size={16} />Save</button>
    </div>
  </form>
</dialog>

<style>
  dialog {
    width: min(480px, calc(100% - 32px));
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
  form {
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 20px 22px 22px;
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  h2 {
    margin: 0;
    font-size: 19px;
    font-weight: 680;
  }
  .name {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .name input {
    flex: 1;
  }
  .ext {
    color: var(--ink-3);
    font-weight: 400;
    font-size: 14px;
  }
  .end {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
  }
</style>
