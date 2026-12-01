<script lang="ts">
  import { ArrowDown, ArrowUp, Plus, RotateCcw, Trash2 } from '@lucide/svelte';
  import { computeCodes } from '../../model/codes';
  import { defaultRiskBands, uid } from '../../model/defaults';
  import { bandFor, levelWords, RISK_COLUMNS, score } from '../../model/risk';
  import type { RiskColumn, RiskScale } from '../../model/types';
  import { RISK_STYLES } from '../../themes/risk-styles';
  import { textOn, tint } from '../../themes/colour';
  import { store } from '../../store/project.svelte';
  import ColourInput from '../controls/ColourInput.svelte';
  import Help from '../controls/Help.svelte';
  import RowMenu from '../controls/RowMenu.svelte';

  const p = $derived(store.project);
  const s = $derived(p.riskSettings);
  const codes = $derived(computeCodes(p));
  const words = $derived(levelWords(s.scale));
  const top = $derived([...s.bands].sort((a, b) => b.min - a.min)[0]);
  const highCount = $derived(p.risks.filter((r) => bandFor(s, score(r)) === top).length);

  function setScale(n: RiskScale) {
    if (n === s.scale) return;
    const map = (v: number) => (n === 5 ? ([1, 3, 5][v - 1] ?? 3) : v <= 2 ? 1 : v === 3 ? 2 : 3);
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

  function move(i: number, d: number) {
    const j = i + d;
    if (j < 0 || j >= p.risks.length) return;
    p.risks.splice(j, 0, ...p.risks.splice(i, 1));
  }
</script>

<header class="sec">
  <div>
    <h1>Risks</h1>
    <p class="num">{p.risks.length} risk{p.risks.length === 1 ? '' : 's'}{p.risks.length ? ` · ${highCount} rated ${top.label.toLowerCase()}` : ''}</p>
  </div>
  <div class="end"><button class="btn primary" onclick={addRisk}><Plus size={16} />Risk</button></div>
</header>

{#each p.risks as r, i (r.id)}
  {@const band = bandFor(s, score(r))}
  {@const bg = tint(band.colour, 0.85)}
  <article class="risk panel" aria-label="Risk {codes.risk.get(r.id)}">
    <div class="head">
      <strong class="code num">{codes.risk.get(r.id)}</strong>
      <span class="rating" style="background:#{bg}; color:#{textOn(bg)}">{band.label}</span>
      <span class="muted small num">likelihood {s.scale === 5 ? r.likelihood : words[r.likelihood - 1]?.toLowerCase()} × impact {s.scale === 5 ? r.impact : words[r.impact - 1]?.toLowerCase()}</span>
      <span class="grow"></span>
      <RowMenu
        label="Actions for risk {codes.risk.get(r.id)}"
        items={[
          { label: 'Move up', icon: ArrowUp, disabled: i === 0, run: () => move(i, -1) },
          { label: 'Move down', icon: ArrowDown, disabled: i === p.risks.length - 1, run: () => move(i, 1) },
          { label: 'Delete risk', icon: Trash2, danger: true, run: () => store.removed(`Deleted risk ${codes.risk.get(r.id)}.`, () => p.risks.splice(i, 1)) },
        ]}
      />
    </div>
    <label class="field">What could go wrong? <textarea rows="2" bind:value={r.description} placeholder="For example: the partner cannot provide a trial site on time"></textarea></label>
    <div class="row">
      <label class="field">Likelihood
        <select bind:value={r.likelihood}>{#each words as w, k (k)}<option value={k + 1}>{s.scale === 5 ? `${k + 1} ` : ''}{w}</option>{/each}</select>
      </label>
      <label class="field">Impact
        <select bind:value={r.impact}>{#each words as w, k (k)}<option value={k + 1}>{s.scale === 5 ? `${k + 1} ` : ''}{w}</option>{/each}</select>
      </label>
      <label class="field grow">Category <input type="text" bind:value={r.category} placeholder="Technical, staffing, ethics…" /></label>
      <label class="field grow">Owner <input type="text" bind:value={r.owner} list="planner-partners" /></label>
    </div>
    {#if p.wps.length}
      <fieldset class="wps">
        <legend>{p.mode === 'complete' ? 'Work packages affected' : 'Phases affected'}</legend>
        {#each p.wps as w (w.id)}
          <label class="check small"><input type="checkbox" checked={r.wpIds.includes(w.id)} onchange={(e) => toggleWp(r, w.id, (e.currentTarget as HTMLInputElement).checked)} /> {codes.wp.get(w.id) || w.shortTitle || w.title}</label>
        {/each}
        <input type="text" bind:value={r.wpText} placeholder="or type, e.g. All" style="width: 9em" aria-label="Work packages affected, as text" />
      </fieldset>
    {/if}
    <label class="field">Mitigation <textarea rows="2" bind:value={r.mitigation} placeholder="What will you do to prevent it or limit the damage?"></textarea></label>
    {#if s.columns.includes('residual')}
      <div class="row">
        <label class="field">Residual likelihood
          <select bind:value={r.residualLikelihood}><option value={undefined}>Not set</option>{#each words as w, k (k)}<option value={k + 1}>{w}</option>{/each}</select>
        </label>
        <label class="field">Residual impact
          <select bind:value={r.residualImpact}><option value={undefined}>Not set</option>{#each words as w, k (k)}<option value={k + 1}>{w}</option>{/each}</select>
        </label>
      </div>
    {/if}
  </article>
{:else}
  <div class="panel empty">
    <p>No risks yet. Reviewers look for realistic risks with concrete mitigation: three to six is typical.</p>
    <button class="btn primary" onclick={addRisk}><Plus size={16} />Add the first risk</button>
  </div>
{/each}
{#if p.risks.length}<button class="btn add wide" onclick={addRisk}><Plus size={16} />Risk</button>{/if}

<section class="panel stack settings">
  <h2>Register settings <Help text="List the main risks, the work packages they affect, how likely and how serious they are, and what you will do about them." /></h2>
  <div class="row">
    <label class="field">Scale
      <select value={s.scale} onchange={(e) => setScale(+(e.currentTarget as HTMLSelectElement).value as RiskScale)}>
        <option value={3}>3 levels (Low, Medium, High)</option>
        <option value={5}>5 levels (1 to 5, score = L × I)</option>
      </select>
    </label>
    <label class="field grow">Table style <span class="opt">(all tables)</span>
      <select bind:value={s.tableStyle}>
        {#each RISK_STYLES as st (st.id)}<option value={st.id}>{st.name}</option>{/each}
      </select>
    </label>
  </div>
  <div class="row center">
    <label class="check"><input type="checkbox" bind:checked={s.levelsAsWords} /> Words instead of numbers</label>
    <label class="check"><input type="checkbox" bind:checked={s.colourCells} /> Colour-code cells</label>
    <label class="check"><input type="checkbox" bind:checked={s.showMatrix} /> Also export a risk matrix</label>
  </div>
  <fieldset class="cols">
    <legend>Columns</legend>
    {#each RISK_COLUMNS as c (c.key)}
      <label class="check small"><input type="checkbox" checked={s.columns.includes(c.key)} onchange={(e) => toggleCol(c.key, (e.currentTarget as HTMLInputElement).checked)} /> {c.title}</label>
    {/each}
  </fieldset>
  <label class="field">Caption <span class="opt">(LaTeX and Word; leave empty for none)</span><input type="text" bind:value={s.caption} /></label>
  <details>
    <summary>Rating bands and colours</summary>
    <div class="bands">
      {#each s.bands as b, i (i)}
        <div class="row center">
          <input type="text" bind:value={b.label} style="width: 8em" aria-label="Band name" />
          <span class="small muted">from score</span>
          <input type="number" min="1" max={s.scale * s.scale} bind:value={b.min} style="width: 5em" aria-label="Lowest score of {b.label}" />
          <ColourInput bind:value={b.colour} allowAuto={false} label="Colour of {b.label}" />
        </div>
      {/each}
      <div><button class="btn sm" onclick={() => (s.bands = defaultRiskBands(s.scale))}><RotateCcw size={14} />Reset bands</button></div>
    </div>
  </details>
</section>

<style>
  .risk {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .head {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .code {
    font-size: 15px;
  }
  .rating {
    display: inline-flex;
    align-items: center;
    height: 22px;
    padding: 0 9px;
    border-radius: 999px;
    font-size: 12px;
    font-weight: 700;
  }
  fieldset {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 14px;
    margin: 0;
    padding: 0;
    border: 0;
  }
  legend {
    float: left;
    margin-right: 6px;
    font-size: 12.5px;
    font-weight: 560;
    color: var(--ink-2);
  }
  .wide {
    width: 100%;
    height: 40px;
    margin: 2px 0 22px;
  }
  .empty {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 12px;
  }
  .empty p {
    margin: 0;
    color: var(--ink-2);
  }
  .settings {
    margin-top: 8px;
  }
  details summary {
    cursor: pointer;
    font-weight: 560;
    color: var(--action);
  }
  .bands {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-top: 10px;
  }
</style>
