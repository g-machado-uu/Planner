<script lang="ts">
  import { computeCodes } from '../model/codes';
  import { bandFor, levelWords, riskMatrix, riskTable } from '../model/risk';
  import { textOn, tint } from '../themes/colour';
  import { getRiskStyle } from '../themes/risk-styles';
  import { FONT_STACK } from '../themes/themes';
  import { store } from '../store/project.svelte';

  const p = $derived(store.project);
  const codes = $derived(computeCodes(p));
  const T = $derived(riskTable(p, codes));
  const st = $derived(getRiskStyle(p.riskSettings.tableStyle));
  const M = $derived(riskMatrix(p, codes));
  const words = $derived(levelWords(p.riskSettings.scale));

  function cellStyle(key: string, fill?: string) {
    if (!fill) return '';
    const amount = key === 'rating' ? st.ratingTint : st.levelTint;
    const bg = tint(fill, amount);
    return `background:#${bg};color:#${textOn(bg)}`;
  }
</script>

<div class="paper" style="font-family:{FONT_STACK.sans}; font-size:{p.page.fontSizePt}pt">
  {#if !p.risks.length}
    <p class="muted">No risks yet. Add them in the <b>Risks</b> tab.</p>
  {:else}
    {#if p.riskSettings.caption}<p class="caption">Table 1: {p.riskSettings.caption}</p>{/if}
    <table class:grid={st.rules === 'grid'} class:booktabs={st.rules === 'booktabs'} style="--rule:#{st.ruleColour}">
      <colgroup>{#each T.columns as c (c.key)}<col style="width:{(c.frac * 100).toFixed(1)}%" />{/each}</colgroup>
      <thead>
        <tr style={st.headFill ? `background:#${st.headFill};color:#${st.headText}` : ''}>
          {#each T.columns as c (c.key)}<th class:c={c.centre}>{c.title}</th>{/each}
        </tr>
      </thead>
      <tbody>
        {#each T.rows as row, ri (ri)}
          <tr style={st.zebra && ri % 2 === 1 ? `background:#${st.zebra}` : ''}>
            {#each row as cell, ci (ci)}
              <td class:c={T.columns[ci].centre} class:b={cell.bold} style={cellStyle(T.columns[ci].key, cell.fill)}>{cell.text}</td>
            {/each}
          </tr>
        {/each}
      </tbody>
    </table>

    {#if p.riskSettings.showMatrix}
      <div class="matrix" style="--n:{p.riskSettings.scale}">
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
  .paper {
    background: #fff;
    padding: 24px;
    box-shadow: var(--shadow);
    border-radius: 4px;
    max-width: 900px;
    margin: 0 auto;
    color: #000;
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
