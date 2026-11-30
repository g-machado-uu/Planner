<script lang="ts">
  import { THEMES } from '../../themes/themes';
  import { PALETTES } from '../../themes/palettes';
  import { store } from '../../store/project.svelte';
  import { buildLayout } from '../../layout/gantt-layout';
  import { computeGeometry } from '../../layout/geometry';
  import { renderGanttSvg } from '../../render/svg';
  import { fypProject, epsrcProject } from '../../model/templates';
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
      const L = buildLayout(s);
      const G = computeGeometry(s, L);
      out[t.id] = renderGanttSvg(s, L, G, { crop: true })[0];
    }
    return out;
  })();

  function pickTheme(id: string) {
    const t = THEMES.find((x) => x.id === id)!;
    p.style.themeId = id;
    p.style.paletteId = t.palette;
  }
</script>

<div class="section">
  <h3>Style <Help text="Pick a look; the preview updates straight away. Every export (LaTeX, Word, PowerPoint, OpenDocument) uses the same style." /></h3>
  <div class="themes">
    {#each THEMES as t (t.id)}
      <button class="theme" class:on={p.style.themeId === t.id} onclick={() => pickTheme(t.id)} title={t.description}>
        <span class="thumb">{@html thumbs[t.id]}</span>
        <span class="name">{t.name}</span>
      </button>
    {/each}
  </div>
  <p class="hint">{THEMES.find((t) => t.id === p.style.themeId)?.description}</p>
</div>

<div class="section stack">
  <h3>Colours</h3>
  <div class="palettes">
    {#each PALETTES as pal (pal.id)}
      <button class="palette" class:on={p.style.paletteId === pal.id} onclick={() => (p.style.paletteId = pal.id)} title={pal.note ?? pal.name}>
        <span class="sw">{#each pal.colours.slice(0, 6) as c (c)}<i style="background:#{c}"></i>{/each}</span>
        <span class="small">{pal.name}</span>
      </button>
    {/each}
  </div>
  {#if p.wps.some((w) => w.colour)}
    <p class="hint">Some work packages have their own colour. <button class="ghost small" onclick={() => p.wps.forEach((w) => (w.colour = undefined))}>Use the palette for all</button></p>
  {/if}
</div>

<div class="section stack">
  <h3>Page <Help text="Set these to match your proposal document, so the preview shows exactly how much space the chart has." /></h3>
  <div class="row">
    <div class="segmented" role="group" aria-label="Orientation">
      <button class:on={p.page.orientation === 'portrait'} onclick={() => (p.page.orientation = 'portrait')}>Portrait</button>
      <button class:on={p.page.orientation === 'landscape'} onclick={() => (p.page.orientation = 'landscape')}>Landscape</button>
    </div>
    <select bind:value={p.page.paper} aria-label="Paper size"><option value="a4">A4</option><option value="letter">US Letter</option></select>
  </div>
  <div class="row">
    <label class="field" style="width:6.5em">Top (mm)<input type="number" min="5" max="60" bind:value={p.page.margins.top} /></label>
    <label class="field" style="width:6.5em">Bottom<input type="number" min="5" max="60" bind:value={p.page.margins.bottom} /></label>
    <label class="field" style="width:6.5em">Left<input type="number" min="5" max="60" bind:value={p.page.margins.left} /></label>
    <label class="field" style="width:6.5em">Right<input type="number" min="5" max="60" bind:value={p.page.margins.right} /></label>
  </div>
  <div class="row">
    <label class="field" style="width:8em">Font size (pt)<input type="number" min="6" max="14" step="0.5" bind:value={p.page.fontSizePt} /></label>
    <label class="field" style="width:11em">Funder minimum (pt) <input type="number" min="6" max="14" step="0.5" bind:value={p.page.minFontSizePt} /></label>
    <label class="field" style="width:9em">Row height <input type="number" min="1.2" max="3" step="0.05" bind:value={p.page.rowHeight} /></label>
  </div>
  <div class="row">
    <label class="field" style="width:12em">Label column (mm, 0 = auto)<input type="number" min="0" max="150" bind:value={p.page.labelWidthMm} /></label>
    <label class="check"><input type="checkbox" bind:checked={p.page.useShortTitles} /> Use short titles</label>
    <label class="check"><input type="checkbox" bind:checked={p.page.showHeading} /> Title and dates above the chart</label>
  </div>
</div>

<div class="section stack">
  <h3>If it does not fit on one page <Help text="Most funders want the work plan on one page. Planner can tighten rows and then reduce the font (never below the funder minimum), shrink the whole chart, or split it over several pages with the headings repeated." /></h3>
  <select bind:value={p.page.fit}>
    <option value="compress">Tighten rows, then reduce the font (down to the minimum)</option>
    <option value="scale">Shrink the whole chart to fit</option>
    <option value="split">Split across pages</option>
    <option value="none">Do nothing (show how much it overflows)</option>
  </select>
</div>

<div class="section stack">
  <h3>Chart details</h3>
  <div class="row">
    <label class="field">Labels next to bars
      <select value={p.style.barLabels ?? ''} onchange={(e) => { const v = (e.currentTarget as HTMLSelectElement).value; p.style.barLabels = v === '' ? undefined : (v as 'none' | 'right' | 'inside'); }}>
        <option value="">As the style suggests</option>
        <option value="none">None</option>
        <option value="right">To the right of the bar</option>
        <option value="inside">Inside the bar</option>
      </select>
    </label>
    <label class="field">Milestones
      <select bind:value={p.style.milestonePlacement}>
        <option value="inline">On the work package row</option>
        <option value="ownRow">Each on its own row</option>
      </select>
    </label>
  </div>
  <label class="check"><input type="checkbox" bind:checked={p.style.showDependencies} /> Show dependency arrows</label>
  <div class="row">
    <span class="small muted">Extra columns:</span>
    {#each [['lead', 'Lead'], ['start', 'Start'], ['end', 'End'], ['duration', 'Duration']] as [k, label] (k)}
      <label class="check small">
        <input
          type="checkbox"
          checked={p.style.extraColumns.includes(k as 'lead')}
          onchange={(e) => {
            const on = (e.currentTarget as HTMLInputElement).checked;
            const order = ['lead', 'start', 'end', 'duration'] as const;
            const set = new Set(p.style.extraColumns);
            if (on) set.add(k as 'lead');
            else set.delete(k as 'lead');
            p.style.extraColumns = order.filter((o) => set.has(o));
          }}
        />
        {label}
      </label>
    {/each}
  </div>
</div>

<div class="section stack">
  <h3>Legend <Help text="A key below the chart helps reviewers read it. Short running text keeps it compact at the funder's font size." /></h3>
  <label class="check"><input type="checkbox" bind:checked={p.legend.show} /> Show a legend below the chart</label>
  {#if p.legend.show}
    <div class="row">
      <label class="check small"><input type="checkbox" bind:checked={p.legend.elements} /> Symbols (bars, diamonds…)</label>
      <label class="check small"><input type="checkbox" bind:checked={p.legend.milestones} /> Milestone list</label>
      {#if p.mode === 'complete'}<label class="check small"><input type="checkbox" bind:checked={p.legend.deliverables} /> Deliverable list</label>{/if}
      <label class="check small"><input type="checkbox" bind:checked={p.legend.events} /> Marker meanings</label>
      <label class="check small"><input type="checkbox" bind:checked={p.legend.abbreviations} /> Abbreviations</label>
    </div>
    <div class="stack">
      <div class="small muted">Abbreviations</div>
      {#each p.abbreviations as a, i (i)}
        <div class="row" style="align-items:center">
          <input type="text" bind:value={a.code} style="width:6em" placeholder="J" aria-label="Abbreviation" />
          <input class="grow" type="text" bind:value={a.meaning} placeholder="journal paper" aria-label="Meaning" />
          <button class="icon ghost danger" title="Delete" onclick={() => p.abbreviations.splice(i, 1)}>✕</button>
        </div>
      {/each}
      <div><button class="add small" onclick={() => p.abbreviations.push({ code: '', meaning: '' })}>+ Abbreviation</button></div>
    </div>
    <label class="field">Extra note <input type="text" bind:value={p.legend.note} placeholder="e.g. The project team meets monthly." /></label>
  {/if}
</div>

<style>
  .themes {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
    gap: 8px;
  }
  .theme {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 6px;
    text-align: left;
  }
  .theme.on,
  .palette.on {
    border-color: var(--accent);
    box-shadow: 0 0 0 2px var(--accent-soft);
  }
  .thumb {
    display: block;
    height: 78px;
    overflow: hidden;
    background: #fff;
    border-radius: 4px;
  }
  .thumb :global(svg) {
    width: 100%;
    height: auto;
    display: block;
  }
  .name {
    font-size: 12px;
    font-weight: 600;
  }
  .palettes {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(118px, 1fr));
    gap: 6px;
  }
  .palette {
    display: flex;
    flex-direction: column;
    gap: 4px;
    align-items: flex-start;
    padding: 6px;
  }
  .sw {
    display: flex;
    gap: 2px;
  }
  .sw i {
    width: 14px;
    height: 14px;
    border-radius: 3px;
  }
</style>
