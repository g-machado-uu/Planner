// OpenDocument Text (.odt) and Presentation (.odp), written as plain ODF XML
// and zipped with JSZip. No dependency on LibreOffice.

import JSZip from 'jszip';
import type { Project } from '../model/types';
import { planChart } from '../layout/plan';
import { paperSize, portraitTextWidth } from '../layout/paper';
import { computeCodes } from '../model/codes';
import { docTable, hasTable, type DocTable, type TableId } from '../model/tables';
import { PT_TO_MM, textWidth } from '../layout/measure';
import { buildScenes, type Prim, type Scene } from '../render/scene';
import { tableScenes } from '../render/table-scene';
import { cellColours, getRiskStyle } from '../themes/risk-styles';
import type { OfficeOptions } from './docx';
import { ganttGrid, type GanttGrid, type GridCell } from './table-model';

const NS = [
  'xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0"',
  'xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0"',
  'xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0"',
  'xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0"',
  'xmlns:draw="urn:oasis:names:tc:opendocument:xmlns:drawing:1.0"',
  'xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0"',
  'xmlns:xlink="http://www.w3.org/1999/xlink"',
  'xmlns:svg="urn:oasis:names:tc:opendocument:xmlns:svg-compatible:1.0"',
  'xmlns:presentation="urn:oasis:names:tc:opendocument:xmlns:presentation:1.0"',
  'xmlns:meta="urn:oasis:names:tc:opendocument:xmlns:meta:1.0"',
  'xmlns:dc="http://purl.org/dc/elements/1.1/"',
  'xmlns:loext="urn:org:documentfoundation:names:experimental:office:xmlns:loext:1.0"',
].join(' ');

export function x(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
const mm = (v: number) => `${Math.round(v * 100) / 100}mm`;

/** Registry of automatic styles, deduplicated by their XML body. */
class Styles {
  private map = new Map<string, string>();
  private list: string[] = [];
  add(family: string, prefix: string, body: string, attrs = ''): string {
    const key = `${family}|${attrs}|${body}`;
    let name = this.map.get(key);
    if (!name) {
      name = `${prefix}${this.map.size + 1}`;
      this.map.set(key, name);
      this.list.push(`<style:style style:name="${name}" style:family="${family}"${attrs}>${body}</style:style>`);
    }
    return name;
  }
  xml() {
    return this.list.join('\n');
  }
}

function fontDecls(fonts: string[]) {
  return `<office:font-face-decls>${[...new Set(fonts)]
    .map((f) => `<style:font-face style:name="${f}" svg:font-family="'${f}'" style:font-family-generic="${f.includes('Times') ? 'roman' : 'swiss'}"/>`)
    .join('')}</office:font-face-decls>`;
}

async function pack(mime: string, files: Record<string, string | Uint8Array>, media: Record<string, string>): Promise<Blob> {
  const zip = new JSZip();
  zip.file('mimetype', mime, { compression: 'STORE' });
  const entries = Object.keys(files)
    .filter((f) => f !== 'mimetype')
    .map((f) => `<manifest:file-entry manifest:full-path="${f}" manifest:media-type="${media[f] ?? 'text/xml'}"/>`)
    .join('');
  zip.file(
    'META-INF/manifest.xml',
    `<?xml version="1.0" encoding="UTF-8"?><manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0" manifest:version="1.3"><manifest:file-entry manifest:full-path="/" manifest:version="1.3" manifest:media-type="${mime}"/>${entries}</manifest:manifest>`,
  );
  for (const [k, v] of Object.entries(files)) zip.file(k, v);
  const buf = await zip.generateAsync({ type: 'uint8array', mimeType: mime, compression: 'DEFLATE' });
  return new Blob([buf as BlobPart], { type: mime });
}

function meta(p: Project) {
  return `<?xml version="1.0" encoding="UTF-8"?><office:document-meta ${NS} office:version="1.3"><office:meta><meta:generator>Planner</meta:generator><dc:title>${x(p.meta.title)}</dc:title></office:meta></office:document-meta>`;
}

// ----------------------------------------------------------------- ODT ----

function cellXml(S: Styles, c: GridCell, font: string, size: number, borderColour: string): string {
  const props = `<style:table-cell-properties${c.fill ? ` fo:background-color="#${c.fill}"` : ''} fo:border="0.5pt solid #${borderColour}" fo:padding-left="0.8mm" fo:padding-right="0.8mm" fo:padding-top="0.2mm" fo:padding-bottom="0.2mm" style:vertical-align="middle"/>`;
  const cs = S.add('table-cell', 'ce', props);
  const ps = S.add('paragraph', 'P', `<style:paragraph-properties fo:text-align="${c.align === 'center' ? 'center' : 'start'}" fo:margin-top="0mm" fo:margin-bottom="0mm"/>`);
  const ts = S.add(
    'text',
    'T',
    `<style:text-properties style:font-name="${font}" fo:font-size="${size}pt"${c.bold ? ' fo:font-weight="bold"' : ''}${c.colour ? ` fo:color="#${c.colour}"` : ''}/>`,
  );
  const span = c.span && c.span > 1 ? ` table:number-columns-spanned="${c.span}"` : '';
  const covered = c.span && c.span > 1 ? '<table:covered-table-cell/>'.repeat(c.span - 1) : '';
  return `<table:table-cell table:style-name="${cs}" office:value-type="string"${span}><text:p text:style-name="${ps}"><text:span text:style-name="${ts}">${x(c.text)}</text:span></text:p></table:table-cell>${covered}`;
}

function odtGantt(S: Styles, g: GanttGrid): string {
  const total = g.widths.reduce((a, b) => a + b, 0);
  const ts = S.add('table', 'Ta', `<style:table-properties style:width="${mm(total)}" table:align="left" fo:margin-top="1mm"/>`);
  const cols = g.widths.map((w) => `<table:table-column table:style-name="${S.add('table-column', 'Co', `<style:table-column-properties style:column-width="${mm(w)}"/>`)}"/>`).join('');
  const rs = S.add('table-row', 'Ro', `<style:table-row-properties style:min-row-height="${mm(g.rowHeightMm)}" fo:keep-together="always"/>`);
  const row = (cells: GridCell[]) => `<table:table-row table:style-name="${rs}">${cells.map((c) => cellXml(S, c, g.font, g.fontPt, g.border)).join('')}</table:table-row>`;
  return `<table:table table:name="Gantt" table:style-name="${ts}">${cols}<table:table-header-rows>${g.header.map(row).join('')}</table:table-header-rows>${g.rows.map(row).join('')}</table:table>`;
}

function odtLegend(S: Styles, g: GanttGrid): string {
  const ps = S.add('paragraph', 'P', '<style:paragraph-properties fo:margin-top="0mm" fo:margin-bottom="0mm"/>');
  const t = (o: { bold?: boolean; colour?: string }) =>
    S.add('text', 'T', `<style:text-properties style:font-name="${g.font}" fo:font-size="${g.fontPt}pt"${o.bold ? ' fo:font-weight="bold"' : ''}${o.colour ? ` fo:color="#${o.colour}"` : ''}/>`);
  return g.legend
    .map(
      (para) =>
        `<text:p text:style-name="${ps}">${para
          .map(
            (it, k) =>
              `${k ? '<text:s text:c="4"/>' : ''}${it.swatch ? `<text:span text:style-name="${t({ colour: it.swatch.colour })}">${x(it.swatch.glyph)} </text:span>` : ''}${it.code ? `<text:span text:style-name="${t({ bold: true })}">${x(it.code)} </text:span>` : ''}<text:span text:style-name="${t({})}">${x(it.text)}</text:span>`,
          )
          .join('')}</text:p>`,
    )
    .join('');
}

function odtHeading(S: Styles, g: GanttGrid, contentW: number, masterStyle: string): string {
  const t = (bold: boolean) => S.add('text', 'T', `<style:text-properties style:font-name="${g.font}" fo:font-size="${g.fontPt}pt"${bold ? ' fo:font-weight="bold"' : ''}/>`);
  if (!g.heading) return `<text:p text:style-name="${S.add('paragraph', 'P', '', ` style:parent-style-name="Standard" style:master-page-name="${masterStyle}"`)}"/>`;
  const tabbed = S.add(
    'paragraph',
    'P',
    `<style:paragraph-properties fo:margin-top="0mm" fo:margin-bottom="0mm"><style:tab-stops><style:tab-stop style:position="${mm(contentW)}" style:type="right"/></style:tab-stops></style:paragraph-properties>`,
    ` style:parent-style-name="Standard" style:master-page-name="${masterStyle}"`,
  );
  const second = g.heading.second
    .split(/(Duration:|Start:|End:)/)
    .filter(Boolean)
    .map((s) => `<text:span text:style-name="${t(/^(Duration|Start|End):$/.test(s))}">${x(s)}</text:span>`)
    .join('');
  const ps = S.add('paragraph', 'P', '<style:paragraph-properties fo:margin-top="0mm" fo:margin-bottom="2mm"/>');
  return `<text:p text:style-name="${tabbed}"><text:span text:style-name="${t(true)}">${x(g.heading.left)}</text:span>${g.heading.stacked ? '<text:line-break/>' : '<text:tab/>'}<text:span text:style-name="${t(true)}">${x(g.heading.right)}</text:span></text:p><text:p text:style-name="${ps}">${second}</text:p>`;
}

function odtTable(S: Styles, p: Project, T: DocTable, number: number, masterStyle: string | null): string {
  const st = getRiskStyle(p.riskSettings.tableStyle);
  const W = portraitTextWidth(p.page);
  const size = Math.min(11, p.page.fontSizePt);
  const g = { font: 'Arial', size };
  const capStyle = S.add(
    'paragraph',
    'P',
    `<style:paragraph-properties fo:text-align="center" fo:margin-top="${number > 1 ? '4mm' : '0mm'}" fo:margin-bottom="2mm" fo:keep-with-next="always"/>`,
    masterStyle ? ` style:master-page-name="${masterStyle}"` : '',
  );
  const ts = S.add('table', 'Ta', `<style:table-properties style:width="${mm(W)}" table:align="left"/>`);
  const cols = T.columns.map((c) => `<table:table-column table:style-name="${S.add('table-column', 'Co', `<style:table-column-properties style:column-width="${mm(c.frac * W)}"/>`)}"/>`).join('');
  const head = T.columns.map((c) => cellXml(S, { text: c.title, bold: true, fill: st.headFill ?? undefined, colour: st.headText, align: c.centre ? 'center' : 'left' }, g.font, g.size, st.ruleColour)).join('');
  const rows = T.rows
    .map(
      (row, ri) =>
        `<table:table-row>${row
          .map((c, ci) => {
            const col = cellColours(c, st, ri, T.totals && ri === T.rows.length - 1);
            return cellXml(S, { text: c.text, bold: c.bold, fill: col.fill, colour: col.text, align: T.columns[ci].centre ? 'center' : 'left' }, g.font, g.size, st.ruleColour);
          })
          .join('')}</table:table-row>`,
    )
    .join('');
  const cap = T.caption ? `Table ${number}: ${T.caption}` : '';
  return `<text:p text:style-name="${capStyle}">${x(cap)}</text:p><table:table table:name="${x(T.id)}" table:style-name="${ts}">${cols}<table:table-header-rows><table:table-row>${head}</table:table-row></table:table-header-rows>${rows}</table:table>`;
}

export async function exportOdt(p: Project, opts: OfficeOptions): Promise<Blob> {
  const { L, G } = planChart(p);
  const g = ganttGrid(p, L, G);
  const S = new Styles();
  const paper = paperSize(p.page);
  const m = p.page.margins;
  const files: Record<string, string | Uint8Array> = {};
  const media: Record<string, string> = {};
  const body: string[] = [];
  const ganttMaster = p.page.orientation === 'landscape' ? 'Landscape' : 'Portrait';

  if (opts.gantt === 'table') {
    body.push(odtHeading(S, g, G.contentW, ganttMaster), odtGantt(S, g), odtLegend(S, g));
  } else if (opts.gantt === 'picture') {
    const first = S.add('paragraph', 'P', '', ` style:parent-style-name="Standard" style:master-page-name="${ganttMaster}"`);
    const brk = S.add('paragraph', 'P', '<style:paragraph-properties fo:break-before="page"/>');
    const fr = S.add('graphic', 'fr', '<style:graphic-properties style:wrap="none" style:vertical-pos="top" style:horizontal-pos="left"/>');
    (opts.picture ?? []).forEach((pic, i) => {
      files[`Pictures/gantt${i + 1}.svg`] = pic.svg;
      files[`Pictures/gantt${i + 1}.png`] = pic.png;
      media[`Pictures/gantt${i + 1}.svg`] = 'image/svg+xml';
      media[`Pictures/gantt${i + 1}.png`] = 'image/png';
      body.push(
        `<text:p text:style-name="${i === 0 ? first : brk}"><draw:frame draw:style-name="${fr}" draw:name="Gantt ${i + 1}" text:anchor-type="as-char" svg:width="${mm(pic.wMm)}" svg:height="${mm(pic.hMm)}"><draw:image xlink:href="Pictures/gantt${i + 1}.svg" xlink:type="simple" xlink:show="embed" xlink:actuate="onLoad" draw:mime-type="image/svg+xml"/><draw:image xlink:href="Pictures/gantt${i + 1}.png" xlink:type="simple" xlink:show="embed" xlink:actuate="onLoad" draw:mime-type="image/png"/><svg:title>Gantt chart</svg:title></draw:frame></text:p>`,
      );
    });
  }
  const tables = opts.tables.filter((id) => hasTable(p, id));
  const codes = computeCodes(p);
  // The first table switches to the portrait master page (a new page).
  tables.forEach((id, i) => body.push(odtTable(S, p, docTable(p, id, codes), i + 1, i === 0 ? 'Portrait' : null)));
  if (!body.length) body.push('<text:p>Nothing to export.</text:p>');

  const layout = (name: string, land: boolean) =>
    `<style:page-layout style:name="${name}"><style:page-layout-properties fo:page-width="${mm(land ? paper.h : paper.w)}" fo:page-height="${mm(land ? paper.w : paper.h)}" style:print-orientation="${land ? 'landscape' : 'portrait'}" fo:margin-top="${mm(m.top)}" fo:margin-bottom="${mm(m.bottom)}" fo:margin-left="${mm(m.left)}" fo:margin-right="${mm(m.right)}"/></style:page-layout>`;
  files['styles.xml'] = `<?xml version="1.0" encoding="UTF-8"?><office:document-styles ${NS} office:version="1.3">${fontDecls([g.font, 'Arial'])}<office:styles><style:default-style style:family="paragraph"><style:paragraph-properties fo:margin-top="0mm" fo:margin-bottom="0mm"/><style:text-properties style:font-name="${g.font}" fo:font-size="${g.fontPt}pt" fo:language="en" fo:country="GB"/></style:default-style><style:style style:name="Standard" style:family="paragraph" style:class="text"/></office:styles><office:automatic-styles>${layout('PL', true)}${layout('PP', false)}</office:automatic-styles><office:master-styles><style:master-page style:name="Standard" style:page-layout-name="PP"/><style:master-page style:name="Landscape" style:page-layout-name="PL"/><style:master-page style:name="Portrait" style:page-layout-name="PP"/></office:master-styles></office:document-styles>`;
  const bodyXml = body.join('');
  files['content.xml'] = `<?xml version="1.0" encoding="UTF-8"?><office:document-content ${NS} office:version="1.3">${fontDecls([g.font, 'Arial'])}<office:automatic-styles>${S.xml()}</office:automatic-styles><office:body><office:text>${bodyXml}</office:text></office:body></office:document-content>`;
  files['meta.xml'] = meta(p);
  return pack('application/vnd.oasis.opendocument.text', files, media);
}

// ----------------------------------------------------------------- ODP ----

function odpShapes(S: Styles, sc: Scene): string {
  const font = sc.font === 'serif' ? 'Times New Roman' : 'Arial';
  const out: string[] = [];
  const g = (fill: string | null, stroke: string | null | undefined, sw?: number, opacity?: number, arrow = false) =>
    S.add(
      'graphic',
      'gr',
      `<style:graphic-properties draw:fill="${fill ? 'solid' : 'none'}"${fill ? ` draw:fill-color="#${fill}"` : ''}${opacity !== undefined ? ` draw:opacity="${Math.round(opacity * 100)}%"` : ''} draw:stroke="${stroke ? 'solid' : 'none'}"${stroke ? ` svg:stroke-color="#${stroke}" svg:stroke-width="${mm(sw ?? 0.15)}"` : ''}${arrow ? ` draw:marker-end="Arrow" draw:marker-end-width="${mm(Math.max(1.4, (sw ?? 0.2) * 8))}"` : ''} draw:shadow="hidden" draw:textarea-vertical-align="middle"/>`,
    );
  const textFrame = S.add(
    'graphic',
    'gr',
    '<style:graphic-properties draw:fill="none" draw:stroke="none" fo:padding-top="0mm" fo:padding-bottom="0mm" fo:padding-left="0mm" fo:padding-right="0mm" draw:textarea-vertical-align="top" draw:auto-grow-height="false" draw:auto-grow-width="false" fo:wrap-option="no-wrap" draw:shadow="hidden"/>',
  );
  const vb = (pts: [number, number][]) => {
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    const x0 = Math.min(...xs);
    const y0 = Math.min(...ys);
    const w = Math.max(0.01, Math.max(...xs) - x0);
    const h = Math.max(0.01, Math.max(...ys) - y0);
    const k = 100; // 1/100 mm
    return {
      attrs: `svg:x="${mm(x0)}" svg:y="${mm(y0)}" svg:width="${mm(w)}" svg:height="${mm(h)}" svg:viewBox="0 0 ${Math.round(w * k)} ${Math.round(h * k)}"`,
      points: pts.map(([px, py]) => `${Math.round((px - x0) * k)},${Math.round((py - y0) * k)}`).join(' '),
    };
  };
  for (const q of sc.prims as Prim[]) {
    switch (q.t) {
      case 'rect':
        if (q.dash) break;
        out.push(
          `<draw:rect draw:style-name="${g(q.fill, q.stroke, q.sw, q.opacity)}" svg:x="${mm(q.x)}" svg:y="${mm(q.y)}" svg:width="${mm(q.w)}" svg:height="${mm(q.h)}"${q.r ? ` draw:corner-radius="${mm(q.r)}"` : ''}/>`,
        );
        break;
      case 'ellipse':
        out.push(`<draw:ellipse draw:style-name="${g(q.fill, q.stroke, q.sw)}" svg:x="${mm(q.cx - q.rx)}" svg:y="${mm(q.cy - q.ry)}" svg:width="${mm(2 * q.rx)}" svg:height="${mm(2 * q.ry)}"/>`);
        break;
      case 'poly': {
        const v = vb(q.pts);
        out.push(`<draw:polygon draw:style-name="${g(q.fill, q.stroke, q.sw)}" ${v.attrs} draw:points="${v.points}"/>`);
        break;
      }
      case 'line': {
        if (q.pts.length === 2) {
          const [[x1, y1], [x2, y2]] = q.pts;
          out.push(`<draw:line draw:style-name="${g(null, q.stroke, q.sw, undefined, q.arrow)}" svg:x1="${mm(x1)}" svg:y1="${mm(y1)}" svg:x2="${mm(x2)}" svg:y2="${mm(y2)}"/>`);
        } else {
          const v = vb(q.pts);
          out.push(`<draw:polyline draw:style-name="${g(null, q.stroke, q.sw, undefined, q.arrow)}" ${v.attrs} draw:points="${v.points}"/>`);
        }
        break;
      }
      case 'text': {
        const sizePt = q.size / PT_TO_MM;
        const w = textWidth(q.text, sizePt, !!q.bold, sc.font) * 1.08 + 1;
        const x0 = q.anchor === 'middle' ? q.x - w / 2 : q.anchor === 'end' ? q.x - w : q.x;
        const ps = S.add('paragraph', 'P', `<style:paragraph-properties fo:text-align="${q.anchor === 'middle' ? 'center' : q.anchor === 'end' ? 'end' : 'start'}"/>`);
        const ts = (bold?: boolean) =>
          S.add('text', 'T', `<style:text-properties style:font-name="${font}" fo:font-size="${Math.round(sizePt * 10) / 10}pt" fo:color="#${q.colour}"${bold ? ' fo:font-weight="bold"' : ''}/>`);
        const runs = q.runs ?? [{ text: q.text, bold: q.bold }];
        out.push(
          `<draw:frame draw:style-name="${textFrame}" svg:x="${mm(x0)}" svg:y="${mm(q.y - q.size * 0.93)}" svg:width="${mm(w)}" svg:height="${mm(q.size * 1.25)}"><draw:text-box><text:p text:style-name="${ps}">${runs
            .map((r) => `<text:span text:style-name="${ts(r.bold)}">${x(r.text)}</text:span>`)
            .join('')}</text:p></draw:text-box></draw:frame>`,
        );
      }
    }
  }
  return out.join('');
}

export async function exportOdp(p: Project, opts: { gantt: boolean; tables: TableId[] }): Promise<Blob> {
  const { L, G } = planChart(p);
  const S = new Styles();
  const pages: string[] = [];
  if (opts.gantt) for (const sc of buildScenes(p, L, G)) pages.push(odpShapes(S, sc));
  const codes = computeCodes(p);
  for (const id of opts.tables.filter((t) => hasTable(p, t)))
    for (const sc of tableScenes(p, docTable(p, id, codes), G.pageW, G.pageH, 12, Math.min(12, p.page.fontSizePt))) pages.push(odpShapes(S, sc));
  if (!pages.length) pages.push('');
  const font = L.theme.font === 'serif' ? 'Times New Roman' : 'Arial';
  const files: Record<string, string> = {};
  files['styles.xml'] = `<?xml version="1.0" encoding="UTF-8"?><office:document-styles ${NS} office:version="1.3">${fontDecls([font, 'Arial'])}<office:styles><draw:marker draw:name="Arrow" svg:viewBox="0 0 20 30" svg:d="M10 0l-10 30h20z"/><style:default-style style:family="graphic"><style:graphic-properties draw:shadow="hidden"/><style:paragraph-properties fo:margin-top="0mm" fo:margin-bottom="0mm"/><style:text-properties style:font-name="${font}" fo:language="en" fo:country="GB"/></style:default-style></office:styles><office:automatic-styles><style:page-layout style:name="PM1"><style:page-layout-properties fo:margin-top="0mm" fo:margin-bottom="0mm" fo:margin-left="0mm" fo:margin-right="0mm" fo:page-width="${mm(G.pageW)}" fo:page-height="${mm(G.pageH)}" style:print-orientation="${G.pageW > G.pageH ? 'landscape' : 'portrait'}"/></style:page-layout><style:style style:name="dp1" style:family="drawing-page"><style:drawing-page-properties draw:background-size="full" draw:fill="solid" draw:fill-color="#ffffff"/></style:style></office:automatic-styles><office:master-styles><style:master-page style:name="Default" style:page-layout-name="PM1" draw:style-name="dp1"/></office:master-styles></office:document-styles>`;
  files['content.xml'] = `<?xml version="1.0" encoding="UTF-8"?><office:document-content ${NS} office:version="1.3">${fontDecls([font, 'Arial'])}<office:automatic-styles><style:style style:name="dpc" style:family="drawing-page"/>${S.xml()}</office:automatic-styles><office:body><office:presentation>${pages
    .map((sh, i) => `<draw:page draw:name="page${i + 1}" draw:style-name="dpc" draw:master-page-name="Default">${sh}</draw:page>`)
    .join('')}</office:presentation></office:body></office:document-content>`;
  files['meta.xml'] = meta(p);
  return pack('application/vnd.oasis.opendocument.presentation', files, {});
}
