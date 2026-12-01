<script lang="ts">
  // Save as: file name and an optional password. Chrome and Edge then show the
  // system dialog to pick the folder; other browsers save to their downloads.
  import { LockKeyhole, Save, X } from '@lucide/svelte';
  import { canSaveInPlace, saveFromDialog, suggestedName } from '../store/files';
  import { store } from '../store/project.svelte';

  let dialog: HTMLDialogElement;
  let input: HTMLInputElement;
  let name = $state((store.fileName ?? suggestedName(store.project)).replace(/\.planner\.json$|\.json$/i, ''));
  let protect = $state(!!store.password);
  let pw = $state(store.password ?? '');
  let pw2 = $state(store.password ?? '');
  let busy = $state(false);
  const picker = canSaveInPlace();
  const firefox = typeof navigator !== 'undefined' && /firefox/i.test(navigator.userAgent);
  const problem = $derived(!protect ? '' : pw.length < 8 ? 'Use at least 8 characters.' : pw !== pw2 ? 'The two passwords are different.' : '');

  $effect(() => {
    dialog.showModal();
    input.select();
  });

  async function save(e: SubmitEvent) {
    e.preventDefault();
    if (problem) return;
    busy = true;
    try {
      await saveFromDialog(name, protect ? pw : null);
    } finally {
      busy = false;
      dialog.close();
    }
  }
</script>

<dialog bind:this={dialog} onclose={() => {
    store.askSaveName = false;
    const done = store.onSaveDialogClosed;
    store.onSaveDialogClosed = null;
    done?.();
  }} aria-labelledby="save-title">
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

    <label class="check"><input type="checkbox" bind:checked={protect} /> <LockKeyhole size={15} /> Protect the file with a password</label>
    {#if protect}
      <div class="pw">
        <label class="field">Password <input type="password" bind:value={pw} autocomplete="new-password" minlength="8" required /></label>
        <label class="field">Type it again <input type="password" bind:value={pw2} autocomplete="new-password" required /></label>
        <p class="hint">
          The file is encrypted (AES-256) and cannot be opened without the password. <strong>Planner cannot recover a forgotten password.</strong>
          A protected project is never kept in this browser, so save before you close Planner.
        </p>
        {#if problem && pw2}<p class="err" role="alert">{problem}</p>{/if}
      </div>
    {/if}

    <p class="hint">
      {#if picker}
        Next, your computer asks where to put the file. Later, Save writes to the same file.
      {:else}
        Your browser saves the file in its downloads folder.
        {#if firefox}
          To choose the folder every time, turn on <strong>Always ask you where to save files</strong> in Firefox: Settings → General → Files and Applications.
        {:else}
          To choose the folder every time, turn on <strong>Ask where to save each file</strong> in your browser's download settings.
        {/if}
      {/if}
      Reopen the file later with <strong>Open</strong>.
    </p>
    <div class="end">
      <button type="button" class="btn" onclick={() => dialog.close()}>Cancel</button>
      <button type="submit" class="btn primary" disabled={busy || !!problem}><Save size={16} />{busy ? 'Saving…' : picker ? 'Choose where to save…' : 'Save'}</button>
    </div>
  </form>
</dialog>

<style>
  dialog {
    width: min(500px, calc(100% - 32px));
    padding: 0;
    border: 0;
    border-radius: var(--r-3);
    background: var(--leaf);
    color: var(--ink);
    box-shadow: var(--lift-2);
    overscroll-behavior: contain;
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
  .check :global(svg) {
    color: var(--ink-3);
  }
  .pw {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 12px 14px;
    border-radius: var(--r-2);
    background: var(--endpaper);
    box-shadow: inset 0 0 0 1px var(--rule);
  }
  .err {
    margin: 0;
    font-size: 13px;
    color: var(--danger);
  }
  .end {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
  }
</style>
