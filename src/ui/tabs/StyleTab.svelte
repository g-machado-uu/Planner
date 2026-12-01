<script lang="ts">
  import { Plus, X } from '@lucide/svelte';
  import { THEMES } from '../../themes/themes';
  import { PALETTES } from '../../themes/palettes';
  import { store } from '../../store/project.svelte';
  import { planChart } from '../../layout/plan';
  import { CUSTOM_MAX, CUSTOM_MIN, PAPERS } from '../../layout/paper';
  import { renderGanttSvg } from '../../render/svg';
  import { fypProject, epsrcProject } from '../../model/templates';
  import type { PaperId } from '../../model/types';
  import Help from '../controls/Help.svelte';

  const p = $derived(store.project);

  // Thumbnails: a small sample project in every theme (computed once).
  const thumbs = (() => {
    const out: Record<string, string> = {};
    for (const t of THEMES) {
      const s = t.id === 'pill' ? fypProject() : epsrcProject();
      s.style.themeId = t.id;
      s.style.paletteId = t.palette;
      s.page.showHeading = false;
      s.legend.show = false;
      s.wps.forEach((w) => (w.colour = undefined));
      const { L, G } = planChart(s);
      out[t.id] = renderGanttSvg(s, L, G, { crop: true })[0];
    }
    return out;
  })();

  function pickTheme(id: string) {
    const t = THEMES.find((x) => x.id === id)!;
    p.style.themeId = id;
    p.style.paletteId = t.palette;
  }

  const EXTRAS = [
    ['lead', 'Lead'],
    ['start', 'Start'],
    ['end', 'End'],
    ['duration', 'Duration'],
  ] as const;
  function toggleExtra(k: (typeof EXTRAS)[number][0], on: boolean) {
    const order = ['lead', 'start', 'end', 'duration'] as const;
    const set = new Set(p.style.extraColumns);
    if (on) set.add(k);
    else set.delete(k);
    p.style.extraColumns = order.filter((o) => set.has(o));
  }
  const clampSide = (v: number) => Math.min(CUSTOM_MAX, Math.max(CUSTOM_MIN, Math.round(v * 10) / 10 || CUSTOM_MIN));
</script>

<header class="sec">
  <div>
    <h1>Style and page</h1>
    <p>Every export uses the same look and page as the preview.</p>
  </div>
</header>

<section class="panel">
  <h2>Look <Help text="Pick a look; the preview updates straight away. LaTeX, Word, PowerPoint and OpenDocument all use the same style." /></h2>
  <div class="themes" role="radiogroup" aria-label="Chart style">
    {#each THEMES as t (t.id)}
      <button class="theme" class:on={p.style.themeId === t.id} role="radio" aria-checked={p.style.themeId === t.id} onclick={() => pickTheme(t.id)} title={t.description}>
        <span class="thumb">{@html thumbs[t.id]}</span>
        <span class="name">{t.name}</span>
      </button>
    {/each}
  </div>
  <p class="hint desc">{THEMES.find((t) => t.id === p.style.themeId)?.description}</p>
</section>

<section class="panel">
  <h2>Colours</h2>
  <div class="palettes" role="radiogroup" aria-label="Colour palette">
    {#each PALETTES as pal (pal.id)}
      <button class="palette" class:on={p.style.paletteId === pal.id} role="radio" aria-checked={p.style.paletteId === pal.id} onclick={() => (p.style.paletteId = pal.id)} title={pal.note ?? pal.name}>
        <span class="sw" aria-hidden="true">{#each pal.colours.slice(0, 6) as c (c)}<i style="background:#{c}"></i>{/each}</span>
        <span class="small">{pal.name}</span>
      </button>
    {/each}
  </div>
  {#if p.wps.some((w) => w.colour)}
    <p class="hint own">Some work packages have their own colour. <button class="btn quiet sm" onclick={() => p.wps.forEach((w) => (w.colour = undefined))}>Use the palette for all</button></p>
  {/if}
</section>

<section class="panel stack">
  <h2>Page <Help text="Match these to your proposal document, so the preview shows exactly how much space the chart has." /></h2>
  <div class="row">
    <label class="field">Paper
      <select bind:value={p.page.paper}>
        {#each PAPERS as pp (pp.id)}<option value={pp.id as PaperId}>{pp.name}</option>{/each}
        <option value="custom">Custom size…</option>
      </select>
    </label>
    {#if p.page.paper === 'custom'}
      <label class="field" style="width: 6.5em">Width (mm)
        <input type="number" min={CUSTOM_MIN} max={CUSTOM_MAX} step="0.5" value={p.page.custom.w} onchange={(e) => (p.page.custom.w = clampSide(+(e.currentTarget as HTMLInputElement).value))} />
      </label>
      <label class="field" style="width: 6.5em">Height (mm)
        <input type="number" min={CUSTOM_MIN} max={CUSTOM_MAX} step="0.5" value={p.page.custom.h} onchange={(e) => (p.page.custom.h = clampSide(+(e.currentTarget as HTMLInputElement).value))} />
      </label>
    {/if}
    <div class="field">
      <span>Orientation</span>
      <div class="segmented" role="group" aria-label="Orientation">
        <button class:on={p.page.orientation === 'portrait'} aria-pressed={p.page.orientation === 'portrait'} onclick={() => (p.page.orientation = 'portrait')}>Portrait</button>
        <button class:on={p.page.orientation === 'landscape'} aria-pressed={p.page.orientation === 'landscape'} onclick={() => (p.page.orientation = 'landscape')}>Landscape</button>
      </div>
    </div>
  </div>
  <fieldset class="margins">
    <legend>Margins (mm)</legend>
    <label class="field">Top<input type="number" min="5" max="60" bind:value={p.page.margins.top} /></label>
    <label class="field">Bottom<input type="number" min="5" max="60" bind:value={p.page.margins.bottom} /></label>
    <label class="field">Left<input type="number" min="5" max="60" bind:value={p.page.margins.left} /></label>
    <label class="field">Right<input type="number" min="5" max="60" bind:value={p.page.margins.right} /></label>
  </fieldset>
  <div class="row">
    <label class="field" style="width: 8em">Font size (pt)<input type="number" min="6" max="14" step="0.5" bind:value={p.page.fontSizePt} /></label>
    <label class="field" style="width: 10.5em">Funder minimum (pt)<input type="number" min="6" max="14" step="0.5" bind:value={p.page.minFontSizePt} /></label>
    <label class="field" style="width: 8em">Row height <input type="number" min="1.2" max="3" step="0.05" bind:value={p.page.rowHeight} /></label>
    <label class="field" style="width: 10em">Label column (mm) <input type="number" min="0" max="150" bind:value={p.page.labelWidthMm} placeholder="auto" /></label>
  </div>
  <p class="hint">Row height is a multiple of the font size. Label column 0 means automatic.</p>
  <div class="row center">
    <label class="check"><input type="checkbox" bind:checked={p.page.useShortTitles} /> Use short titles</label>
    <label class="check"><input type="checkbox" bind:checked={p.page.showHeading} /> Title and dates above the chart</label>
  </div>
</section>

<section class="panel stack">
  <h2>If it does not fit on one page <Help text="Most funders want the work plan on one page. Planner can let short tasks share a row, tighten rows and reduce the font (never below the funder minimum), shrink the whole chart, or split it over pages with the headings repeated." /></h2>
  <div class="fits" role="radiogroup" aria-label="Fit strategy">
    {#each [['compress', 'Tighten rows, then reduce the font', 'Down to the funder minimum, never below it.'], ['merge', 'Let tasks that follow each other share a row', 'Two short tasks are drawn on one row, as in T1.3/T1.4. Then rows are tightened if needed.'], ['scale', 'Shrink the whole chart', 'Everything gets smaller, including the text.'], ['split', 'Split across pages', 'The headings repeat on every page.'], ['none', 'Do nothing', 'Shows how much it overflows.']] as [id, label, note] (id)}
      <label class="fit" class:on={p.page.fit === id}>
        <input type="radio" name="fit" value={id} bind:group={p.page.fit} />
        <span><strong>{label}</strong><span class="small muted">{note}</span></span>
      </label>
    {/each}
  </div>
</section>

<section class="panel stack">
  <h2>Chart details</h2>
  <div class="row">
    <label class="field grow">Labels next to bars
      <select
        value={p.style.barLabels ?? ''}
        onchange={(e) => {
          const v = (e.currentTarget as HTMLSelectElement).value;
          p.style.barLabels = v === '' ? undefined : (v as 'none' | 'right' | 'inside');
        }}
      >
        <option value="">As the style suggests</option>
        <option value="none">None</option>
        <option value="right">To the right of the bar</option>
        <option value="inside">Inside the bar</option>
      </select>
    </label>
    <label class="field grow">Milestones
      <select bind:value={p.style.milestonePlacement}>
        <option value="inline">On the work package row</option>
        <option value="ownRow">Each on its own row</option>
      </select>
    </label>
  </div>
  <label class="check"><input type="checkbox" bind:checked={p.style.showDependencies} /> Show dependency arrows</label>
  <fieldset class="inline">
    <legend>Extra columns</legend>
    {#each EXTRAS as [k, label] (k)}
      <label class="check small"><input type="checkbox" checked={p.style.extraColumns.includes(k)} onchange={(e) => toggleExtra(k, (e.currentTarget as HTMLInputElement).checked)} /> {label}</label>
    {/each}
  </fieldset>
</section>

<section class="panel stack">
  <h2>Legend <Help text="A key below the chart helps reviewers read it. Short running text keeps it compact at the funder's font size." /></h2>
  <label class="check"><input type="checkbox" bind:checked={p.legend.show} /> Show a legend below the chart</label>
  {#if p.legend.show}
    <fieldset class="inline">
      <legend>Include</legend>
      <label class="check small"><input type="checkbox" bind:checked={p.legend.elements} /> Symbols</label>
      <label class="check small"><input type="checkbox" bind:checked={p.legend.milestones} /> Milestone list</label>
      {#if p.mode === 'complete'}<label class="check small"><input type="checkbox" bind:checked={p.legend.deliverables} /> Deliverable list</label>{/if}
      <label class="check small"><input type="checkbox" bind:checked={p.legend.events} /> Marker meanings</label>
      <label class="check small"><input type="checkbox" bind:checked={p.legend.abbreviations} /> Abbreviations</label>
    </fieldset>
    <div class="abbr">
      <span class="lab">Abbreviations</span>
      {#each p.abbreviations as a, i (i)}
        <div class="item">
          <input type="text" bind:value={a.code} style="width: 5.5em" placeholder="J" aria-label="Abbreviation" />
          <input class="grow" type="text" bind:value={a.meaning} placeholder="journal paper" aria-label="Meaning of {a.code || 'abbreviation'}" />
          <button class="btn icon sm danger" aria-label="Delete {a.code || 'abbreviation'}" title="Delete" onclick={() => p.abbreviations.splice(i, 1)}><X size={15} /></button>
        </div>
      {/each}
      <div><button class="btn quiet sm" onclick={() => p.abbreviations.push({ code: '', meaning: '' })}><Plus size={15} />Abbreviation</button></div>
    </div>
    <label class="field">Extra note <input type="text" bind:value={p.legend.note} placeholder="For example: the project team meets monthly." /></label>
  {/if}
</section>

<style>
  .themes {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
    gap: 10px;
  }
  .theme,
  .palette {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 6px;
    border: 0;
    border-radius: var(--r-2);
    background: transparent;
    color: var(--ink);
    text-align: left;
    cursor: pointer;
    box-shadow: inset 0 0 0 1px var(--rule-2);
    transition:
      box-shadow 150ms var(--ease),
      background-color 150ms var(--ease);
  }
  .theme:hover,
  .palette:hover {
    background: var(--well-hover);
  }
  .theme.on,
  .palette.on {
    background: var(--gilt-wash);
    box-shadow: inset 0 0 0 2px var(--gilt-ring);
  }
  .thumb {
    display: block;
    height: 80px;
    overflow: hidden;
    background: #fff;
    border-radius: 6px;
    box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.08);
  }
  .thumb :global(svg) {
    width: 100%;
    height: auto;
    display: block;
  }
  .name {
    padding: 0 2px 2px;
    font-size: 12.5px;
    font-weight: 600;
  }
  .desc {
    margin-top: 10px;
  }
  .palettes {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(116px, 1fr));
    gap: 8px;
  }
  .sw {
    display: flex;
    gap: 3px;
    padding: 2px 2px 0;
  }
  .sw i {
    width: 13px;
    height: 13px;
    border-radius: 3px;
  }
  .palette .small {
    padding: 0 2px 2px;
  }
  .own {
    margin-top: 10px;
  }
  fieldset {
    margin: 0;
    padding: 0;
    border: 0;
  }
  .margins {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 6.5em));
    gap: 10px;
  }
  .margins legend,
  .inline legend,
  .lab {
    margin-bottom: 6px;
    font-size: 12.5px;
    font-weight: 560;
    color: var(--ink-2);
  }
  .inline {
    display: flex;
    flex-wrap: wrap;
    gap: 2px 16px;
  }
  .inline legend {
    width: 100%;
  }
  .field > span:first-child {
    font-size: 12.5px;
  }
  .fits {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .fit {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    padding: 9px 10px;
    border-radius: var(--r-1);
    cursor: pointer;
    transition: background-color 150ms var(--ease);
  }
  .fit:hover {
    background: var(--well-hover);
  }
  .fit.on {
    background: var(--gilt-wash);
  }
  .fit input {
    margin-top: 2px;
  }
  .fit > span {
    display: flex;
    flex-direction: column;
    gap: 1px;
  }
  .fit strong {
    font-weight: 600;
  }
  .abbr {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .item {
    display: flex;
    align-items: center;
    gap: 6px;
  }
</style>
