// Dev helper: export a template to DOCX/PPTX/ODT/ODP in scripts/out/office/.
//   npx tsx scripts/export-office.ts [template-id] [themeId]
import { mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { TEMPLATES } from '../src/model/templates';
import { exportDocx } from '../src/export/docx';
import { exportPptx } from '../src/export/pptx';
import { exportOdp, exportOdt } from '../src/export/odf';
import { planChart } from '../src/layout/plan';
import { renderGanttSvg } from '../src/render/svg';
import type { TableId } from '../src/model/tables';

const ALL: TableId[] = ['risks', 'deliverables', 'milestones', 'effort'];

const [id = 'epsrc', theme] = process.argv.slice(2);
const p = TEMPLATES.find((t) => t.id === id)!.make();
if (theme) p.style.themeId = theme;
p.riskSettings.columns = ['code', 'description', 'wps', 'likelihood', 'impact', 'rating', 'mitigation'];
const out = 'scripts/out/office/';
mkdirSync(out, { recursive: true });
// 1×1 white PNG as a stand-in fallback image (the browser renders a real one).
const png = Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==', 'base64'));
const { L, G } = planChart(p);
// Real PNG fallbacks when rsvg-convert is available (the browser uses a canvas).
const toPng = (svg: string) => {
  try {
    return Uint8Array.from(execFileSync('rsvg-convert', ['-d', '300', '-p', '300'], { input: svg }));
  } catch {
    return png;
  }
};
const picture = renderGanttSvg(p, L, G, { crop: true }).map((svg, i) => ({ svg, png: toPng(svg), wMm: G.contentW * G.scale, hMm: G.pages[i].height * G.scale }));
const save = async (name: string, b: Blob) => writeFileSync(out + name, Buffer.from(await b.arrayBuffer()));
await save(`${id}-table.docx`, await exportDocx(p, { gantt: 'table', tables: ALL }));
await save(`${id}-picture.docx`, await exportDocx(p, { gantt: 'picture', tables: ALL, picture }));
await save(`${id}.pptx`, await exportPptx(p, { gantt: true, tables: ALL }));
await save(`${id}-table.odt`, await exportOdt(p, { gantt: 'table', tables: ALL }));
await save(`${id}-picture.odt`, await exportOdt(p, { gantt: 'picture', tables: ALL, picture }));
await save(`${id}.odp`, await exportOdp(p, { gantt: true, tables: ALL }));
console.log('written to', out);
