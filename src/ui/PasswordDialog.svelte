<script lang="ts">
  // Asks for the password of a protected file being opened.
  import { LockKeyhole } from '@lucide/svelte';
  import { store } from '../store/project.svelte';

  let dialog: HTMLDialogElement;
  let input: HTMLInputElement;
  let pw = $state('');
  let busy = $state(false);
  const ask = store.passwordPrompt!;

  $effect(() => {
    dialog.showModal();
    input.focus();
  });

  function finish(value: string | null) {
    store.passwordPrompt = null;
    ask.resolve(value);
  }
</script>

<dialog
  bind:this={dialog}
  aria-labelledby="pw-title"
  oncancel={(e) => {
    e.preventDefault();
    finish(null);
  }}
>
  <form
    onsubmit={(e) => {
      e.preventDefault();
      busy = true;
      finish(pw);
    }}
  >
    <h2 id="pw-title"><LockKeyhole size={19} /> Password needed</h2>
    <p class="muted"><strong>{ask.name}</strong> is protected with a password.</p>
    <label class="field">Password <input bind:this={input} type="password" bind:value={pw} autocomplete="current-password" required /></label>
    {#if ask.error}<p class="err" role="alert">{ask.error}</p>{/if}
    <div class="end">
      <button type="button" class="btn" onclick={() => finish(null)}>Cancel</button>
      <button type="submit" class="btn primary" disabled={busy}>{busy ? 'Opening…' : 'Open'}</button>
    </div>
  </form>
</dialog>

<style>
  dialog {
    width: min(420px, calc(100% - 32px));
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
    gap: 12px;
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
  p {
    margin: 0;
  }
  .err {
    font-size: 13px;
    color: var(--danger);
  }
  .end {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
  }
</style>
