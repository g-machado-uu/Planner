<script lang="ts">
  // One document table (or the risk register with its matrix) on a white sheet,
  // coloured exactly like the exports.
  import { computeCodes } from '../model/codes';
  import { bandFor, levelWords, riskMatrix } from '../model/risk';
  import { docTable, hasTable, TABLES, type TableId } from '../model/tables';
  import { textOn, tint } from '../themes/colour';
  import { cellColours, getRiskStyle } from '../themes/risk-styles';
  import { FONT_STACK } from '../themes/themes';
  import { store } from '../store/project.svelte';

  let { id }: { id: TableId } = $props();
  const p = $derived(store.project);
  const codes = $derived(computeCodes(p));
  const T = $derived(docTable(p, id, codes));
  const st = $derived(getRiskStyle(p.riskSettings.tableStyle));
  const M = $derived(riskMatrix(p, codes));
  const words = $derived(levelWords(p.riskSettings.scale));
  const empty = $derived(!hasTable(p, id));
  const EMPTY: Record<TableId, string> = $derived({
    risks: 'No risks yet. Add them in the Risks section.',
    deliverables: p.mode === 'complete' ? 'No deliverables yet. Add them under a task’s details in the Work plan.' : 'The deliverables table is part of complete mode.',
    milestones: 'No milestones yet. Add them in the Work plan.',
    effort: p.mode === 'complete' ? 'No person-months yet. Fill them in under Tables.' : 'The person-months table is part of complete mode.',
  });
</script>

<div class="sheet" style="font-family:{FONT_STACK.sans}; font-size:{Math.min(11, p.page.fontSizePt)}pt">
  {#if empty}
    <p class="empty">{EMPTY[id]}</p>
  {:else}
    {#if T.caption}<p class="caption">Table: {T.caption}</p>{/if}
    <table class:grid={st.rules === 'grid'} class:booktabs={st.rules === 'booktabs'} style="--rule:#{st.ruleColour}" aria-label={TABLES.find((t) => t.id === id)?.name}>
      <colgroup>{#each T.columns as c (c.key)}<col style="width:{(c.frac * 100).toFixed(1)}%" />{/each}</colgroup>
      <thead>
        <tr style={st.headFill ? `background:#${st.headFill};color:#${st.headText}` : ''}>
          {#each T.columns as c (c.key)}<th class:c={c.centre} scope="col">{c.title}</th>{/each}
        </tr>
      </thead>
      <tbody>
        {#each T.rows as row, ri (ri)}
          {@const totals = T.totals && ri === T.rows.length - 1}
          <tr class:totals>
            {#each row as cell, ci (ci)}
              {@const col = cellColours(cell, st, ri, totals)}
              <td class:c={T.columns[ci].centre} class:b={cell.bold} style="{col.fill ? `background:#${col.fill};` : ''}color:#{col.text}">{cell.text}</td>
            {/each}
          </tr>
        {/each}
      </tbody>
    </table>

    {#if id === 'risks' && p.riskSettings.showMatrix}
      <div class="matrix" style="--n:{p.riskSettings.scale}" role="img" aria-label="Risk matrix: likelihood against impact">
        <div class="ylab">Likelihood</div>
        <div class="grid-m">
          {#each [...words].reverse() as lw, li (li)}
            {@const l = words.length - li}
            <div class="lw">{lw}</div>
            {#each words as _, ii (ii)}
              {@const b = bandFor(p.riskSettings, l * (ii + 1))}
              {@const bg = tint(b.colour, 0.75)}
              <div class="cell" style="background:#{bg};color:#{textOn(bg)}">
                {#if M[l - 1][ii].length}<b>{M[l - 1][ii].join(', ')}</b>{:else}<span class="faint">{l * (ii + 1)}</span>{/if}
              </div>
            {/each}
          {/each}
          <div></div>
          {#each words as w (w)}<div class="iw">{w}</div>{/each}
        </div>
        <div class="xlab">Impact</div>
      </div>
    {/if}
  {/if}
</div>

<style>
  .sheet {
    width: min(100%, 860px);
    margin: 0 auto;
    padding: 28px 30px 34px;
    background: #fff;
    color: #000;
    box-shadow: var(--page-shadow);
  }
  .empty {
    margin: 40px 0;
    text-align: center;
    color: #5f687a;
    font-family: var(--font);
    font-size: 14px;
  }
  .caption {
    text-align: center;
    margin: 0 0 8px;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    table-layout: fixed;
  }
  th,
  td {
    padding: 4px 5px;
    vertical-align: top;
    text-align: left;
    overflow-wrap: anywhere;
  }
  th.c,
  td.c {
    text-align: center;
  }
  td.b {
    font-weight: 700;
  }
  table.grid th,
  table.grid td {
    border: 1px solid var(--rule);
  }
  table.booktabs thead tr {
    border-top: 1.5px solid #000;
    border-bottom: 1px solid #000;
  }
  table.booktabs tbody tr:last-child {
    border-bottom: 1.5px solid #000;
  }
  table.booktabs tr.totals {
    border-top: 1px solid #000;
  }
  .matrix {
    display: grid;
    grid-template-columns: auto 1fr;
    grid-template-rows: 1fr auto;
    gap: 4px;
    margin: 28px auto 0;
    max-width: 560px;
  }
  .ylab {
    writing-mode: vertical-rl;
    transform: rotate(180deg);
    font-weight: 700;
    align-self: center;
  }
  .xlab {
    grid-column: 2;
    text-align: center;
    font-weight: 700;
  }
  .grid-m {
    display: grid;
    grid-template-columns: auto repeat(var(--n), 1fr);
    gap: 2px;
  }
  .cell {
    min-height: 2.4em;
    display: flex;
    align-items: center;
    justify-content: center;
    text-align: center;
    padding: 3px;
  }
  .faint {
    opacity: 0.45;
  }
  .lw {
    align-self: center;
    text-align: right;
    padding-right: 6px;
  }
  .iw {
    text-align: center;
  }
</style>
