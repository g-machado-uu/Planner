<script lang="ts">
  import { Eye } from '@lucide/svelte';
  import { computeCodes } from '../../model/codes';
  import { fmtPM } from '../../model/doc-table';
  import { wpEffort } from '../../model/tables';
  import type { TableId } from '../../model/doc-table';
  import { RISK_STYLES } from '../../themes/risk-styles';
  import { store } from '../../store/project.svelte';
  import Help from '../controls/Help.svelte';

  const p = $derived(store.project);
  const complete = $derived(p.mode === 'complete');
  const codes = $derived(computeCodes(p));
  const total = $derived(p.wps.reduce((a, w) => a + wpEffort(p, w), 0));

  function setEffort(w: (typeof p.wps)[number], partnerId: string | null, raw: string) {
    const v = Math.max(0, +raw || 0);
    if (partnerId) w.effort = { ...(w.effort ?? {}), [partnerId]: v };
    else w.personMonths = v || undefined;
  }
  const show = (id: TableId) => (store.ui.preview = id);
</script>

<header class="sec">
  <div>
    <h1>Tables</h1>
    <p>The tables funders ask for next to the work plan. Each exports to LaTeX, Word, OpenDocument and slides.</p>
  </div>
</header>

{#if complete}
  <section class="panel stack">
    <h2>
      Person-months
      <Help text="Effort per work package, by partner. Add partners in the Project section to get one column each; without partners, give each work package a total." />
      <span class="aside num">{fmtPM(total) || '0'} in total</span>
    </h2>
    {#if p.wps.length}
      <div class="grid-wrap">
        <table class="effort">
          <thead>
            <tr>
              <th scope="col">Work package</th>
              {#if p.partners.length}
                {#each p.partners as pt (pt.id)}<th scope="col" class="n" title={pt.name}>{pt.short || pt.name || '?'}</th>{/each}
              {:else}
                <th scope="col" class="n">Person-months</th>
              {/if}
              {#if p.partners.length}<th scope="col" class="n">Total</th>{/if}
            </tr>
          </thead>
          <tbody>
            {#each p.wps as w (w.id)}
              <tr>
                <th scope="row">{#if codes.wp.get(w.id)}<span class="code">{codes.wp.get(w.id)}</span>{/if}{w.shortTitle || w.title}</th>
                {#if p.partners.length}
                  {#each p.partners as pt (pt.id)}
                    <td class="n"><input type="number" min="0" step="0.5" value={w.effort?.[pt.id] || ''} aria-label="{pt.short} in {codes.wp.get(w.id) || w.title}" oninput={(e) => setEffort(w, pt.id, (e.currentTarget as HTMLInputElement).value)} /></td>
                  {/each}
                  <td class="n sum num">{fmtPM(wpEffort(p, w)) || '0'}</td>
                {:else}
                  <td class="n"><input type="number" min="0" step="0.5" value={w.personMonths || ''} aria-label="Person-months in {codes.wp.get(w.id) || w.title}" oninput={(e) => setEffort(w, null, (e.currentTarget as HTMLInputElement).value)} /></td>
                {/if}
              </tr>
            {/each}
          </tbody>
          {#if p.partners.length}
            <tfoot>
              <tr>
                <th scope="row">Total</th>
                {#each p.partners as pt (pt.id)}<td class="n num">{fmtPM(p.wps.reduce((a, w) => a + wpEffort(p, w, pt.id), 0)) || '0'}</td>{/each}
                <td class="n num">{fmtPM(total) || '0'}</td>
              </tr>
            </tfoot>
          {/if}
        </table>
      </div>
    {:else}
      <p class="hint">Add work packages in the Work plan first.</p>
    {/if}
    {#if !p.partners.length}<p class="hint">Tip: add partners in the Project section to split the effort by partner.</p>{/if}
    <div class="row">
      <label class="field grow">Caption <input type="text" bind:value={p.tables.effort.caption} /></label>
      <button class="btn" onclick={() => show('effort')}><Eye size={16} />Preview</button>
    </div>
  </section>

  <section class="panel stack">
    <h2>Deliverables <span class="aside num">{p.deliverables.length} in the plan</span></h2>
    <p class="hint">Number, title, work package, lead, type, dissemination level and due month. Add deliverables, their lead and type under each task's details in the Work plan.</p>
    <div class="row">
      <label class="field grow">Caption <input type="text" bind:value={p.tables.deliverables.caption} /></label>
      <button class="btn" onclick={() => show('deliverables')} disabled={!p.deliverables.length}><Eye size={16} />Preview</button>
    </div>
  </section>
{/if}

<section class="panel stack">
  <h2>{complete ? 'Milestones' : 'Milestones and deadlines'} <span class="aside num">{p.milestones.length} in the plan</span></h2>
  <p class="hint">Title, {complete ? 'work package' : 'phase'}, due month and means of verification. Add the verification under each milestone's details.</p>
  <div class="row">
    <label class="field grow">Caption <input type="text" bind:value={p.tables.milestones.caption} /></label>
    <button class="btn" onclick={() => show('milestones')} disabled={!p.milestones.length}><Eye size={16} />Preview</button>
  </div>
</section>

<section class="panel stack">
  <h2>Look</h2>
  <label class="field">Table style <span class="opt">(also used by the risk register)</span>
    <select bind:value={p.riskSettings.tableStyle}>
      {#each RISK_STYLES as st (st.id)}<option value={st.id}>{st.name}</option>{/each}
    </select>
  </label>
  {#if !complete}<p class="hint">Deliverables and person-months tables are part of complete mode (switch in the Work plan).</p>{/if}
</section>

<style>
  .grid-wrap {
    overflow-x: auto;
    margin: 0 -4px;
  }
  .effort {
    width: 100%;
    border-collapse: collapse;
    font-variant-numeric: tabular-nums;
  }
  .effort th,
  .effort td {
    padding: 4px;
    text-align: left;
    font-weight: 400;
    white-space: nowrap;
  }
  .effort thead th {
    font-size: 12.5px;
    font-weight: 600;
    color: var(--ink-2);
    border-bottom: 1px solid var(--rule-2);
  }
  .effort tbody th {
    max-width: 16em;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .effort .n {
    text-align: right;
    width: 5.2em;
  }
  .effort input {
    width: 100%;
    height: 30px;
    padding: 0 7px;
    text-align: right;
    appearance: textfield;
    -moz-appearance: textfield;
  }
  .effort input::-webkit-inner-spin-button,
  .effort input::-webkit-outer-spin-button {
    appearance: none;
    margin: 0;
  }
  .effort .sum {
    font-weight: 650;
  }
  .effort tfoot th,
  .effort tfoot td {
    border-top: 1px solid var(--rule-2);
    font-weight: 650;
    padding-top: 7px;
  }
  .code {
    font-weight: 700;
    color: var(--ink-3);
    margin-right: 6px;
  }
  .row .btn {
    margin-bottom: 0;
  }
</style>
