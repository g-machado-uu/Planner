<script lang="ts">
  import JSZip from 'jszip';
  import { latexBundle } from '../../export/latex/bundle';
  import { defaultLatexOptions, type LatexOptions } from '../../export/latex/gantt-tex';
  import { downloadBlob, downloadText, slug, svgToPng } from '../../export/download';
  import { exportDocx } from '../../export/docx';
  import { exportPptx } from '../../export/pptx';
  import { exportOdp, exportOdt } from '../../export/odf';
  import { buildLayout } from '../../layout/gantt-layout';
  import { computeGeometry } from '../../layout/geometry';
  import { renderGanttSvg } from '../../render/svg';
  import { store } from '../../store/project.svelte';
  import Help from '../controls/Help.svelte';

  const p = $derived(store.project);
  const name = $derived(slug(p.meta.acronym || p.meta.title));
  let latex = $state<LatexOptions>(defaultLatexOptions());
  let incGantt = $state(true);
  let incRisks = $state(true);
  let ganttForm = $state<'table' | 'picture'>('table');
  let busy = $state('');
  const LATEX_HELP =
    "Downloads a .zip with a 'planner' folder. Copy it next to your main .tex file, add \\usepackage{planner/planner} to the preamble and \\input{planner/gantt} where the chart goes. No copying and pasting of code.";

  async function run(label: string, fn: () => Promise<void>) {
    busy = label;
    try {
      await fn();
    } catch (e) {
      console.error(e);
      store.notify(`Export failed: ${(e as Error).message}`, 'error');
    } finally {
      busy = '';
    }
  }

  async function pictures() {
    const plain = $state.snapshot(p);
    const L = buildLayout(plain);
    const G = computeGeometry(plain, L);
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
      const files = latexBundle($state.snapshot(p), { ...latex, gantt: incGantt, risks: incRisks });
      const zip = new JSZip();
      for (const f of files) zip.file(f.path, f.content);
      downloadBlob(await zip.generateAsync({ type: 'blob' }), `${name}-latex.zip`);
    });

  const office = (fmt: 'docx' | 'odt' | 'pptx' | 'odp') =>
    run(fmt, async () => {
      const plain = $state.snapshot(p);
      let blob: Blob;
      if (fmt === 'docx' || fmt === 'odt') {
        const opts = { gantt: incGantt ? ganttForm : ('none' as const), risks: incRisks, picture: incGantt && ganttForm === 'picture' ? await pictures() : undefined };
        blob = fmt === 'docx' ? await exportDocx(plain, opts) : await exportOdt(plain, opts);
      } else {
        blob = fmt === 'pptx' ? await exportPptx(plain, { gantt: incGantt, risks: incRisks }) : await exportOdp(plain, { gantt: incGantt, risks: incRisks });
      }
      downloadBlob(blob, `${name}.${fmt}`);
    });

  const image = (fmt: 'svg' | 'png') =>
    run(fmt, async () => {
      const pics = fmt === 'svg' ? null : await pictures();
      const plain = $state.snapshot(p);
      const L = buildLayout(plain);
      const G = computeGeometry(plain, L);
      const svgs = renderGanttSvg(plain, L, G, { crop: true });
      svgs.forEach((svg, i) => {
        const suffix = svgs.length > 1 ? `-${i + 1}` : '';
        if (fmt === 'svg') downloadText(svg, `${name}-gantt${suffix}.svg`, 'image/svg+xml');
        else downloadBlob(new Blob([pics![i].png as BlobPart], { type: 'image/png' }), `${name}-gantt${suffix}.png`);
      });
    });

  function saveProject() {
    downloadText(JSON.stringify($state.snapshot(p), null, 2), `${name}.planner.json`, 'application/json');
  }
</script>

<div class="section stack">
  <h3>What to export</h3>
  <div class="row">
    <label class="check"><input type="checkbox" bind:checked={incGantt} /> Gantt chart</label>
    <label class="check"><input type="checkbox" bind:checked={incRisks} disabled={!p.risks.length} /> Risk table {#if !p.risks.length}<span class="muted small">(no risks yet)</span>{/if}</label>
  </div>
  <p class="hint">Page size, orientation ({p.page.orientation}), fonts and style come from <b>Style &amp; page</b>. What you see in the preview is what you get.</p>
</div>

<div class="section stack">
  <h3>LaTeX <Help text={LATEX_HELP} /></h3>
  <div class="row">
    <label class="field">Folder name <input type="text" bind:value={latex.folder} style="width:9em" /></label>
    <label class="field">Legend
      <select bind:value={latex.legend}>
        <option value="below">Below the chart</option>
        <option value="separate">Separate file (gantt-legend.tex)</option>
        <option value="none">None</option>
      </select>
    </label>
  </div>
  <div class="row">
    <label class="field">Font
      <select bind:value={latex.font}>
        <option value="document">Same as my document</option>
        <option value="sans">Sans-serif (\sffamily)</option>
        <option value="serif">Serif (\rmfamily)</option>
      </select>
    </label>
    <label class="field">Font size
      <select bind:value={latex.fontSize}>
        <option value="document">Same as my document</option>
        <option value="chart">Planner's setting ({p.page.fontSizePt}pt)</option>
      </select>
    </label>
    <label class="check"><input type="checkbox" bind:checked={latex.heading} /> Title above chart</label>
  </div>
  <pre class="code">\usepackage{'{'}{latex.folder}/planner{'}'}   % preamble
\input{'{'}{latex.folder}/gantt{'}'}         % where the chart goes{#if incRisks && p.risks.length}
\input{'{'}{latex.folder}/risks{'}'}         % risk register{/if}</pre>
  <div><button class="primary" onclick={doLatex} disabled={!!busy}>{busy === 'latex' ? 'Preparing…' : 'Download LaTeX (.zip)'}</button></div>
</div>

<div class="section stack">
  <h3>Word, PowerPoint and OpenDocument</h3>
  <div class="row">
    <span class="small muted">Gantt in documents:</span>
    <div class="segmented" role="group" aria-label="Gantt form">
      <button class:on={ganttForm === 'table'} onclick={() => (ganttForm = 'table')}>Editable table</button>
      <button class:on={ganttForm === 'picture'} onclick={() => (ganttForm = 'picture')}>Picture</button>
    </div>
    <Help text="Editable table: shaded cells, uses the document's font, easy for co-applicants to edit; dependency arrows are not shown. Picture: looks exactly like the preview (with arrows) but cannot be edited." />
  </div>
  <div class="grid">
    <button onclick={() => office('docx')} disabled={!!busy}>{busy === 'docx' ? 'Preparing…' : 'Word (.docx)'}</button>
    <button onclick={() => office('odt')} disabled={!!busy}>{busy === 'odt' ? 'Preparing…' : 'OpenDocument Text (.odt)'}</button>
    <button onclick={() => office('pptx')} disabled={!!busy}>{busy === 'pptx' ? 'Preparing…' : 'PowerPoint (.pptx)'}</button>
    <button onclick={() => office('odp')} disabled={!!busy}>{busy === 'odp' ? 'Preparing…' : 'OpenDocument Presentation (.odp)'}</button>
  </div>
  <p class="hint">Slides use editable shapes, one slide per page, at the page size set in Style &amp; page.</p>
</div>

<div class="section stack">
  <h3>Image</h3>
  <div class="row">
    <button onclick={() => image('svg')} disabled={!!busy || !incGantt}>SVG (vector)</button>
    <button onclick={() => image('png')} disabled={!!busy || !incGantt}>PNG (high resolution)</button>
  </div>
</div>

<div class="section stack">
  <h3>Project file <Help text="Keep this file to edit the chart later, or send it to a colleague who also has Planner. Use Open… in the top bar to load it." /></h3>
  <div><button onclick={saveProject}>Save project (.planner.json)</button></div>
</div>

<style>
  .grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }
  .code {
    background: #1d2330;
    color: #e6edf6;
    padding: 8px 10px;
    border-radius: 6px;
    font-size: 12px;
    margin: 0;
    overflow-x: auto;
  }
</style>
