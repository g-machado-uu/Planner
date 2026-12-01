<script lang="ts">
  import { FileCode2, FileImage, FileText, Presentation, Save } from '@lucide/svelte';
  import JSZip from 'jszip';
  import { latexBundle } from '../../export/latex/bundle';
  import { defaultLatexOptions, type LatexOptions } from '../../export/latex/gantt-tex';
  import { downloadBlob, downloadText, slug, svgToPng } from '../../export/download';
  import { exportDocx } from '../../export/docx';
  import { exportPptx } from '../../export/pptx';
  import { exportOdp, exportOdt } from '../../export/odf';
  import { planChart } from '../../layout/plan';
  import { pageLabel } from '../../layout/paper';
  import { hasTable, TABLES, type TableId } from '../../model/tables';
  import { renderGanttSvg } from '../../render/svg';
  import { canSaveInPlace, saveProject } from '../../store/files';
  import { store } from '../../store/project.svelte';
  import Help from '../controls/Help.svelte';

  const p = $derived(store.project);
  const name = $derived(slug(p.meta.acronym || p.meta.title));
  let latex = $state<LatexOptions>(defaultLatexOptions());
  let incGantt = $state(true);
  let chosen = $state<Record<TableId, boolean>>({ risks: true, deliverables: true, milestones: false, effort: true });
  let ganttForm = $state<'table' | 'picture'>('table');
  let busy = $state('');
  const tables = $derived(TABLES.map((t) => t.id).filter((id) => chosen[id] && hasTable(p, id)));
  const nothing = $derived(!incGantt && !tables.length);

  async function run(label: string, fn: () => Promise<void>) {
    busy = label;
    try {
      await fn();
      store.notify('Export ready: check your Downloads folder.');
    } catch (e) {
      console.error(e);
      store.notify(`Export failed: ${(e as Error).message}`, 'error');
    } finally {
      busy = '';
    }
  }

  async function pictures() {
    const plain = $state.snapshot(p);
    const { L, G } = planChart(plain);
    const svgs = renderGanttSvg(plain, L, G, { crop: true });
    return Promise.all(
      svgs.map(async (svg, i) => {
        const wMm = G.contentW * G.scale;
        const hMm = G.pages[i].height * G.scale;
        const png = new Uint8Array(await (await svgToPng(svg, wMm, hMm, 12)).arrayBuffer());
        return { svg, png, wMm, hMm };
      }),
    );
  }

  const doLatex = () =>
    run('latex', async () => {
      const files = latexBundle($state.snapshot(p), { ...latex, gantt: incGantt, tables });
      const zip = new JSZip();
      for (const f of files) zip.file(f.path, f.content);
      downloadBlob(await zip.generateAsync({ type: 'blob' }), `${name}-latex.zip`);
    });

  const office = (fmt: 'docx' | 'odt' | 'pptx' | 'odp') =>
    run(fmt, async () => {
      const plain = $state.snapshot(p);
      let blob: Blob;
      if (fmt === 'docx' || fmt === 'odt') {
        const opts = { gantt: incGantt ? ganttForm : ('none' as const), tables, picture: incGantt && ganttForm === 'picture' ? await pictures() : undefined };
        blob = fmt === 'docx' ? await exportDocx(plain, opts) : await exportOdt(plain, opts);
      } else {
        blob = fmt === 'pptx' ? await exportPptx(plain, { gantt: incGantt, tables }) : await exportOdp(plain, { gantt: incGantt, tables });
      }
      downloadBlob(blob, `${name}.${fmt}`);
    });

  const image = (fmt: 'svg' | 'png') =>
    run(fmt, async () => {
      const plain = $state.snapshot(p);
      const { L, G } = planChart(plain);
      const svgs = renderGanttSvg(plain, L, G, { crop: true });
      const pics = fmt === 'png' ? await pictures() : null;
      svgs.forEach((svg, i) => {
        const suffix = svgs.length > 1 ? `-${i + 1}` : '';
        if (fmt === 'svg') downloadText(svg, `${name}-gantt${suffix}.svg`, 'image/svg+xml');
        else downloadBlob(new Blob([pics![i].png as BlobPart], { type: 'image/png' }), `${name}-gantt${suffix}.png`);
      });
    });

  const LATEX_HELP =
    "Downloads a .zip with a 'planner' folder. Copy it next to your main .tex file, add the \\usepackage line to the preamble and an \\input line where each item goes. Nothing to copy and paste.";
</script>

<header class="sec">
  <div>
    <h1>Export</h1>
    <p>{pageLabel(p.page)}, {p.page.fontSizePt} pt. What you see in the preview is what you get.</p>
  </div>
</header>

<section class="panel">
  <h2>What to export</h2>
  <div class="what">
    <label class="check"><input type="checkbox" bind:checked={incGantt} /> Gantt chart</label>
    {#each TABLES as t (t.id)}
      {@const ok = hasTable(p, t.id)}
      <label class="check" class:off={!ok}>
        <input type="checkbox" bind:checked={chosen[t.id]} disabled={!ok} />
        {t.name}
        {#if !ok}<span class="small muted">{p.mode === 'simple' && (t.id === 'deliverables' || t.id === 'effort') ? '(complete mode)' : '(nothing yet)'}</span>{/if}
      </label>
    {/each}
  </div>
</section>

<section class="panel stack fmt">
  <h2><FileCode2 size={18} /> LaTeX <Help text={LATEX_HELP} /></h2>
  <div class="row">
    <label class="field">Folder name <input type="text" bind:value={latex.folder} style="width: 9em" /></label>
    <label class="field grow">Legend
      <select bind:value={latex.legend}>
        <option value="below">Below the chart</option>
        <option value="separate">Separate file (gantt-legend.tex)</option>
        <option value="none">None</option>
      </select>
    </label>
  </div>
  <div class="row">
    <label class="field grow">Font
      <select bind:value={latex.font}>
        <option value="document">Same as my document</option>
        <option value="sans">Sans-serif (\sffamily)</option>
        <option value="serif">Serif (\rmfamily)</option>
      </select>
    </label>
    <label class="field grow">Font size
      <select bind:value={latex.fontSize}>
        <option value="document">Same as my document</option>
        <option value="chart">Planner's setting ({p.page.fontSizePt} pt)</option>
      </select>
    </label>
  </div>
  <label class="check"><input type="checkbox" bind:checked={latex.heading} /> Title and dates above the chart</label>
  <pre class="code" aria-label="Lines to add to your LaTeX document"><span class="c">% preamble</span>
\usepackage{'{'}{latex.folder}/planner{'}'}
{#if incGantt}<span class="c">% where the chart goes</span>
\input{'{'}{latex.folder}/gantt{'}'}
{/if}{#each tables as id (id)}\input{'{'}{latex.folder}/{id}{'}'}
{/each}</pre>
  <div><button class="btn primary" onclick={doLatex} disabled={!!busy || nothing}>{busy === 'latex' ? 'Preparing…' : 'Download LaTeX (.zip)'}</button></div>
</section>

<section class="panel stack fmt">
  <h2><FileText size={18} /> Word and OpenDocument text</h2>
  <div class="row center">
    <span class="small muted">Chart as</span>
    <div class="segmented" role="group" aria-label="Chart form in documents">
      <button class:on={ganttForm === 'table'} aria-pressed={ganttForm === 'table'} onclick={() => (ganttForm = 'table')}>Editable table</button>
      <button class:on={ganttForm === 'picture'} aria-pressed={ganttForm === 'picture'} onclick={() => (ganttForm = 'picture')}>Picture</button>
    </div>
    <Help text="Editable table: shaded cells in the document's font, easy for co-applicants to edit; dependency arrows are left out. Picture: exactly like the preview (with arrows) but not editable." />
  </div>
  <div class="pair">
    <button class="btn" onclick={() => office('docx')} disabled={!!busy || nothing}>{busy === 'docx' ? 'Preparing…' : 'Word (.docx)'}</button>
    <button class="btn" onclick={() => office('odt')} disabled={!!busy || nothing}>{busy === 'odt' ? 'Preparing…' : 'OpenDocument (.odt)'}</button>
  </div>
</section>

<section class="panel stack fmt">
  <h2><Presentation size={18} /> Slides</h2>
  <p class="hint">Editable shapes, one slide per page, at the page size set in Style and page; tables follow on their own slides.</p>
  <div class="pair">
    <button class="btn" onclick={() => office('pptx')} disabled={!!busy || nothing}>{busy === 'pptx' ? 'Preparing…' : 'PowerPoint (.pptx)'}</button>
    <button class="btn" onclick={() => office('odp')} disabled={!!busy || nothing}>{busy === 'odp' ? 'Preparing…' : 'OpenDocument (.odp)'}</button>
  </div>
</section>

<section class="panel stack fmt">
  <h2><FileImage size={18} /> Image of the chart</h2>
  <div class="pair">
    <button class="btn" onclick={() => image('svg')} disabled={!!busy || !incGantt}>SVG (vector)</button>
    <button class="btn" onclick={() => image('png')} disabled={!!busy || !incGantt}>{busy === 'png' ? 'Preparing…' : 'PNG (high resolution)'}</button>
  </div>
</section>

<section class="panel stack fmt">
  <h2><Save size={18} /> Project file <Help text="Keep this file to edit the plan later, or send it to a colleague who also uses Planner. Open it with Open in the top bar." /></h2>
  <p class="hint">{canSaveInPlace() ? 'Save writes to the same file every time; Save as picks a new one.' : 'Your browser saves a copy in its downloads folder each time; Save as lets you rename it.'}</p>
  <div class="pair">
    <button class="btn" onclick={() => saveProject()}>Save (.planner.json)</button>
    <button class="btn" onclick={() => saveProject(true)}>Save as…</button>
  </div>
</section>

<style>
  .what {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
    gap: 2px 14px;
  }
  .off {
    color: var(--ink-3);
  }
  .fmt h2 :global(svg) {
    color: var(--ink-3);
  }
  .pair {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }
  .code {
    margin: 0;
    padding: 12px 14px;
    border-radius: var(--r-1);
    background: var(--cloth);
    color: var(--cloth-ink);
    font: 12.5px/1.6 var(--mono);
    overflow-x: auto;
  }
  .code .c {
    color: var(--gilt);
  }
</style>
