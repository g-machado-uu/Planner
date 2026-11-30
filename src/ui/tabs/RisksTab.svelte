<script lang="ts">
  import { computeCodes } from '../../model/codes';
  import { defaultRiskBands, uid } from '../../model/defaults';
  import { bandFor, levelWords, RISK_COLUMNS, score } from '../../model/risk';
  import type { RiskColumn, RiskScale } from '../../model/types';
  import { RISK_STYLES } from '../../themes/risk-styles';
  import { store } from '../../store/project.svelte';
  import ColourInput from '../controls/ColourInput.svelte';
  import Help from '../controls/Help.svelte';

  const p = $derived(store.project);
  const s = $derived(p.riskSettings);
  const codes = $derived(computeCodes(p));
  const words = $derived(levelWords(s.scale));

  function setScale(n: RiskScale) {
    if (n === s.scale) return;
    const map = (v: number) => (n === 5 ? [1, 3, 5][v - 1] ?? 3 : v <= 2 ? 1 : v === 3 ? 2 : 3);
    for (const r of p.risks) {
      r.likelihood = map(r.likelihood);
      r.impact = map(r.impact);
      if (r.residualLikelihood) r.residualLikelihood = map(r.residualLikelihood);
      if (r.residualImpact) r.residualImpact = map(r.residualImpact);
    }
    s.scale = n;
    s.bands = defaultRiskBands(n);
  }

  function addRisk() {
    p.risks.push({ id: uid('r'), description: '', wpIds: [], likelihood: Math.ceil(s.scale / 2), impact: Math.ceil(s.scale / 2), mitigation: '' });
    store.ui.preview = 'risks';
  }

  function toggleCol(k: RiskColumn, on: boolean) {
    const set = new Set(s.columns);
    if (on) set.add(k);
    else set.delete(k);
    s.columns = RISK_COLUMNS.map((c) => c.key).filter((c) => set.has(c));
  }

  function toggleWp(r: (typeof p.risks)[number], id: string, on: boolean) {
    r.wpIds = on ? [...r.wpIds, id] : r.wpIds.filter((x) => x !== id);
  }
</script>

<div class="section stack">
  <h3>Risk register <Help text="List the main risks, the work packages they affect, how likely and how serious they are, and what you will do about them. Reviewers look for realistic risks with concrete mitigation." /></h3>
  <div class="row">
    <label class="field">Scale
      <select value={s.scale} onchange={(e) => setScale(+(e.currentTarget as HTMLSelectElement).value as RiskScale)}>
        <option value={3}>3 levels (Low / Medium / High)</option>
        <option value={5}>5 levels (1 to 5, score = L × I)</option>
      </select>
    </label>
    <label class="field">Table style
      <select bind:value={s.tableStyle}>
        {#each RISK_STYLES as st (st.id)}<option value={st.id}>{st.name}</option>{/each}
      </select>
    </label>
  </div>
  <div class="row">
    <label class="check"><input type="checkbox" bind:checked={s.levelsAsWords} /> Words instead of numbers</label>
    <label class="check"><input type="checkbox" bind:checked={s.colourCells} /> Colour-code cells</label>
    <label class="check"><input type="checkbox" bind:checked={s.showMatrix} /> Also export a risk matrix</label>
  </div>
  <div class="row">
    <span class="small muted">Columns:</span>
    {#each RISK_COLUMNS as c (c.key)}
      <label class="check small"><input type="checkbox" checked={s.columns.includes(c.key)} onchange={(e) => toggleCol(c.key, (e.currentTarget as HTMLInputElement).checked)} /> {c.title}</label>
    {/each}
  </div>
  <label class="field">Caption (LaTeX/Word) <input type="text" bind:value={s.caption} placeholder="Leave empty for no caption" /></label>
  <details>
    <summary class="small">Rating bands and colours</summary>
    <div class="stack" style="margin-top:8px">
      {#each s.bands as b, i (i)}
        <div class="row" style="align-items:center">
          <input type="text" bind:value={b.label} style="width:8em" aria-label="Band name" />
          <span class="small muted">from score</span>
          <input type="number" min="1" max={s.scale * s.scale} bind:value={b.min} style="width:5em" aria-label="Minimum score" />
          <ColourInput bind:value={b.colour} allowAuto={false} />
        </div>
      {/each}
      <div><button class="small" onclick={() => (s.bands = defaultRiskBands(s.scale))}>Reset bands</button></div>
    </div>
  </details>
</div>

{#each p.risks as r, i (r.id)}
  {@const band = bandFor(s, score(r))}
  <div class="section risk" style="--band:#{band.colour}">
    <div class="head">
      <strong>{codes.risk.get(r.id)}</strong>
      <span class="chip" style="background:#{band.colour}22; border-color:#{band.colour}">{band.label}</span>
      <span class="grow"></span>
      <button class="icon ghost" title="Move up" onclick={() => i > 0 && p.risks.splice(i - 1, 0, ...p.risks.splice(i, 1))}>↑</button>
      <button class="icon ghost" title="Move down" onclick={() => i < p.risks.length - 1 && p.risks.splice(i + 1, 0, ...p.risks.splice(i, 1))}>↓</button>
      <button class="icon ghost danger" title="Delete risk" onclick={() => p.risks.splice(i, 1)}>✕</button>
    </div>
    <label class="field">Risk <textarea rows="2" bind:value={r.description} placeholder="What could go wrong?"></textarea></label>
    <div class="row">
      <label class="field">Likelihood
        <select bind:value={r.likelihood}>{#each words as w, k (k)}<option value={k + 1}>{s.scale === 5 ? `${k + 1} ` : ''}{w}</option>{/each}</select>
      </label>
      <label class="field">Impact
        <select bind:value={r.impact}>{#each words as w, k (k)}<option value={k + 1}>{s.scale === 5 ? `${k + 1} ` : ''}{w}</option>{/each}</select>
      </label>
      <label class="field grow">Category <input type="text" bind:value={r.category} placeholder="Technical, staffing, ethics…" /></label>
      <label class="field grow">Owner <input type="text" bind:value={r.owner} /></label>
    </div>
    {#if p.wps.length}
      <div class="row wps">
        <span class="small muted">{p.mode === 'complete' ? 'WPs affected' : 'Phases affected'}:</span>
        {#each p.wps as w (w.id)}
          <label class="check small"><input type="checkbox" checked={r.wpIds.includes(w.id)} onchange={(e) => toggleWp(r, w.id, (e.currentTarget as HTMLInputElement).checked)} /> {codes.wp.get(w.id) || w.title}</label>
        {/each}
        <input type="text" bind:value={r.wpText} placeholder="or type, e.g. All" style="width:9em" aria-label="WPs affected as text" />
      </div>
    {/if}
    <label class="field">Mitigation <textarea rows="2" bind:value={r.mitigation} placeholder="What will you do to prevent it or limit the damage?"></textarea></label>
    {#if s.columns.includes('residual')}
      <div class="row">
        <label class="field">Residual likelihood
          <select bind:value={r.residualLikelihood}><option value={undefined}>-</option>{#each words as w, k (k)}<option value={k + 1}>{w}</option>{/each}</select>
        </label>
        <label class="field">Residual impact
          <select bind:value={r.residualImpact}><option value={undefined}>-</option>{#each words as w, k (k)}<option value={k + 1}>{w}</option>{/each}</select>
        </label>
      </div>
    {/if}
  </div>
{/each}
<button class="add wide" onclick={addRisk}>+ Risk</button>

<style>
  .risk {
    border-left: 5px solid var(--band);
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .head {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .wps {
    align-items: center;
  }
  .wide {
    width: 100%;
    padding: 9px;
  }
</style>
