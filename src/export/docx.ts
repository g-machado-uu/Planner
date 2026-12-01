// Word (.docx) export via the `docx` library.

import {
  AlignmentType,
  BorderStyle,
  Document,
  HeightRule,
  ImageRun,
  Packer,
  PageOrientation,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TabStopType,
  TextRun,
  VerticalAlign,
  WidthType,
  type ISectionOptions,
} from 'docx';
import type { Project } from '../model/types';
import { planChart } from '../layout/plan';
import { paperSize, portraitTextWidth } from '../layout/paper';
import { computeCodes } from '../model/codes';
import { docTable, hasTable, type DocTable, type TableId } from '../model/tables';
import { cellColours, getRiskStyle } from '../themes/risk-styles';
import type { Hatch } from '../themes/themes';
import { ganttGrid, type GanttGrid, type GridCell } from './table-model';

export interface OfficeOptions {
  gantt: 'table' | 'picture' | 'none';
  /** Tables to add after the chart, in this order (empty ones are skipped). */
  tables: TableId[];
  /** Pre-rendered picture of the chart (required when gantt = 'picture'). */
  picture?: { svg: string; png: Uint8Array; wMm: number; hMm: number }[];
}

const TW = 56.6929; // twips per mm
const tw = (mm: number) => Math.round(mm * TW);
const half = (pt: number) => Math.round(pt * 2);

function run(text: string, o: { bold?: boolean; colour?: string; size: number; font: string; italics?: boolean }) {
  return new TextRun({ text, bold: o.bold, color: o.colour, size: half(o.size), font: o.font, italics: o.italics });
}

const SHADING: Record<Hatch, (typeof ShadingType)[keyof typeof ShadingType]> = {
  ne: ShadingType.THIN_REVERSE_DIAGONAL_STRIPE,
  nw: ShadingType.THIN_DIAGONAL_STRIPE,
  h: ShadingType.HORIZONTAL_STRIPE,
  v: ShadingType.THIN_VERTICAL_STRIPE,
  cross: ShadingType.THIN_HORIZONTAL_CROSS,
  diag: ShadingType.THIN_DIAGONAL_CROSS,
};

function cell(c: GridCell, width: number, g: { font: string; size: number; padMm?: number }): TableCell {
  return new TableCell({
    width: { size: tw(width), type: WidthType.DXA },
    columnSpan: c.span && c.span > 1 ? c.span : undefined,
    shading: c.fill
      ? c.pattern
        ? { type: SHADING[c.pattern], color: c.patternColour ?? '000000', fill: c.fill }
        : { type: ShadingType.CLEAR, color: 'auto', fill: c.fill }
      : undefined,
    verticalAlign: VerticalAlign.CENTER,
    margins: { left: tw(g.padMm ?? 0.8), right: tw(g.padMm ?? 0.8), top: 0, bottom: 0 },
    children: [
      new Paragraph({
        alignment: c.align === 'center' ? AlignmentType.CENTER : AlignmentType.LEFT,
        spacing: { before: 0, after: 0 },
        children: c.text ? [run(c.text, { bold: c.bold, colour: c.colour, size: g.size, font: g.font })] : [],
      }),
    ],
  });
}

function borders(colour: string) {
  const b = { style: BorderStyle.SINGLE, size: 4, color: colour };
  return { top: b, bottom: b, left: b, right: b, insideHorizontal: b, insideVertical: b };
}

function headingParas(g: GanttGrid, contentW: number): Paragraph[] {
  if (!g.heading) return [];
  const o = { size: g.fontPt, font: g.font };
  const parts = g.heading.second.split(/(Duration:|Start:|End:)/).filter(Boolean);
  return [
    new Paragraph({
      tabStops: [{ type: TabStopType.RIGHT, position: tw(contentW) }],
      spacing: { after: 0 },
      children: [
        run(g.heading.left, { ...o, bold: true }),
        ...(g.heading.right ? [new TextRun({ text: g.heading.stacked ? '' : '\t', break: g.heading.stacked ? 1 : undefined }), run(g.heading.right, { ...o, bold: true })] : []),
      ],
    }),
    new Paragraph({ spacing: { after: 120 }, children: parts.map((s) => run(s, { ...o, bold: /^(Duration|Start|End):$/.test(s) })) }),
  ];
}

function ganttTable(g: GanttGrid): Table {
  const fmt = { font: g.font, size: g.fontPt };
  const rowH = { value: tw(g.rowHeightMm), rule: HeightRule.ATLEAST };
  const mk = (cells: GridCell[], header: boolean) => {
    const out: TableCell[] = [];
    let col = 0;
    for (const c of cells) {
      const span = c.span ?? 1;
      const w = g.widths.slice(col, col + span).reduce((a, b) => a + b, 0);
      out.push(cell(c, w, { ...fmt, padMm: col === 0 ? 1.2 : 0.3 }));
      col += span;
    }
    return new TableRow({ children: out, height: rowH, tableHeader: header, cantSplit: true });
  };
  return new Table({
    width: { size: tw(g.widths.reduce((a, b) => a + b, 0)), type: WidthType.DXA },
    columnWidths: g.widths.map(tw),
    layout: TableLayoutType.FIXED,
    borders: borders(g.border),
    rows: [...g.header.map((r) => mk(r, true)), ...g.rows.map((r) => mk(r, false))],
  });
}

function legendParas(g: GanttGrid): Paragraph[] {
  const o = { size: g.fontPt, font: g.font };
  return g.legend.map(
    (para, i) =>
      new Paragraph({
        spacing: { before: i === 0 ? 120 : 0, after: 0 },
        children: para.flatMap((it, k) => [
          ...(k > 0 ? [run('    ', o)] : []),
          ...(it.swatch ? [run(it.swatch.glyph + ' ', { ...o, colour: it.swatch.colour })] : []),
          ...(it.code ? [run(it.code + ' ', { ...o, bold: true })] : []),
          run(it.text, o),
        ]),
      }),
  );
}

/** One document table (risks, deliverables, milestones, person-months). */
function docTableParas(p: Project, T: DocTable, number: number): (Paragraph | Table)[] {
  const st = getRiskStyle(p.riskSettings.tableStyle);
  const width = portraitTextWidth(p.page);
  const font = 'Arial';
  const size = Math.min(p.page.fontSizePt, 11);
  const widths = T.columns.map((c) => c.frac * width);
  const head = new TableRow({
    tableHeader: true,
    children: T.columns.map((c, i) =>
      cell({ text: c.title, bold: true, fill: st.headFill ?? undefined, colour: st.headText, align: c.centre ? 'center' : 'left' }, widths[i], { font, size, padMm: 1.2 }),
    ),
  });
  const rows = T.rows.map(
    (row, ri) =>
      new TableRow({
        cantSplit: true,
        children: row.map((c, ci) => {
          const col = cellColours(c, st, ri, T.totals && ri === T.rows.length - 1);
          return cell({ text: c.text, bold: c.bold, fill: col.fill, colour: col.text, align: T.columns[ci].centre ? 'center' : 'left' }, widths[ci], { font, size, padMm: 1.2 });
        }),
      }),
  );
  const out: (Paragraph | Table)[] = [];
  if (T.caption)
    out.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: number > 1 ? 240 : 0, after: 120 }, keepNext: true, children: [run(`Table ${number}: ${T.caption}`, { size, font })] }));
  out.push(
    new Table({
      width: { size: tw(width), type: WidthType.DXA },
      columnWidths: widths.map(tw),
      layout: TableLayoutType.FIXED,
      borders: borders(st.ruleColour),
      rows: [head, ...rows],
    }),
  );
  return out;
}

export async function exportDocx(p: Project, opts: OfficeOptions): Promise<Blob> {
  const { L, G } = planChart(p);
  const g = ganttGrid(p, L, G);
  const paper = paperSize(p.page);
  const m = p.page.margins;
  const page = (orientation: 'portrait' | 'landscape') => ({
    size: { width: tw(paper.w), height: tw(paper.h), orientation: orientation === 'landscape' ? PageOrientation.LANDSCAPE : PageOrientation.PORTRAIT },
    margin: { top: tw(m.top), bottom: tw(m.bottom), left: tw(m.left), right: tw(m.right) },
  });
  const sections: ISectionOptions[] = [];

  if (opts.gantt !== 'none') {
    const children: (Paragraph | Table)[] = [];
    if (opts.gantt === 'table') {
      children.push(...headingParas(g, G.contentW), ganttTable(g), ...legendParas(g));
    } else {
      for (const [i, pic] of (opts.picture ?? []).entries()) {
        const px = (mm: number) => Math.round((mm / 25.4) * 96);
        children.push(
          new Paragraph({
            pageBreakBefore: i > 0,
            children: [
              new ImageRun({
                type: 'svg',
                data: new TextEncoder().encode(pic.svg),
                fallback: { type: 'png', data: pic.png },
                transformation: { width: px(pic.wMm), height: px(pic.hMm) },
                altText: { name: 'Gantt chart', description: `Gantt chart for ${p.meta.title}`, title: 'Gantt chart' },
              }),
            ],
          }),
        );
      }
    }
    sections.push({ properties: { page: page(p.page.orientation) }, children });
  }
  const tables = opts.tables.filter((id) => hasTable(p, id));
  if (tables.length) {
    const codes = computeCodes(p);
    sections.push({ properties: { page: page('portrait') }, children: tables.flatMap((id, i) => docTableParas(p, docTable(p, id, codes), i + 1)) });
  }
  if (!sections.length) sections.push({ children: [new Paragraph('Nothing to export.')] });

  const doc = new Document({
    creator: 'Planner',
    title: p.meta.title,
    styles: { default: { document: { run: { font: g.font, size: half(p.page.fontSizePt) } } } },
    sections,
  });
  const buf = await Packer.toArrayBuffer(doc);
  return new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
}
