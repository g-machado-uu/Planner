// "Gantt as an editable table": one column per period, shaded cells for bars,
// codes written into deliverable/event cells and ◆ for milestones. Shared by
// the DOCX and ODT exporters so both produce the same table.

import type { Project } from '../model/types';
import type { GanttLayout } from '../layout/gantt-layout';
import type { Geometry } from '../layout/geometry';
import { buildLegend, type LegendItem } from '../layout/legend';
import { textWidth } from '../layout/measure';
import { shade, textOn, tint } from '../themes/colour';
import { hatchFor, type Hatch } from '../themes/themes';

export interface GridCell {
  text: string;
  fill?: string;
  colour?: string;
  bold?: boolean;
  /** Columns spanned (header cells). */
  span?: number;
  /** Hatch pattern over `fill`, drawn in `patternColour` (Word only). */
  pattern?: Hatch;
  patternColour?: string;
  align?: 'left' | 'center';
}

export interface GanttGrid {
  /** Column widths in mm: label, extras…, then one per period. */
  widths: number[];
  header: GridCell[][];
  rows: GridCell[][];
  /** Body rows that start a new WP group (for a thicker top border). */
  groupStarts: boolean[];
  rowHeightMm: number;
  fontPt: number;
  font: string;
  legend: { swatch?: { glyph: string; colour: string }; code?: string; text: string }[][];
  heading: { left: string; right: string; second: string; stacked: boolean } | null;
  headerFill: string;
  headerText: string;
  border: string;
}

const GLYPH: Record<string, string> = {
  wp: '■',
  task: '■',
  deliverable: '■',
  milestone: '◆',
  event: '□',
  arrow: '→',
  shade: '■',
};

export function ganttGrid(p: Project, L: GanttLayout, G: Geometry): GanttGrid {
  const t = L.theme;
  const n = L.n;
  const ex = G.extras;
  // Word/ODF cell padding eats into the label column: borrow 3 mm from the periods.
  const extra = Math.min(3, G.periodW * n * 0.05);
  const widths = [G.labelW + extra, ...ex.map((e) => e.w), ...Array.from({ length: n }, () => G.periodW - extra / n)];
  const hs = t.header;

  const header: GridCell[][] = L.header.map((row, ri) => {
    const cells: GridCell[] = [{ text: '' }];
    ex.forEach((e) => cells.push({ text: ri === L.header.length - 1 ? e.title : '', bold: true, align: 'center' }));
    const per = Math.max(1, L.header[0].cells[0].to - L.header[0].cells[0].from);
    // Only every k-th period labelled: a cell cannot overflow into its neighbours, so
    // each label spans up to the next labelled period, left-aligned.
    const thinned = G.headerRoom[ri].some((r, ci) => r > row.cells[ci].to - row.cells[ci].from);
    if (thinned) {
      const starts = row.cells.flatMap((_, ci) => (ci === 0 || G.headerLabels[ri][ci] ? [ci] : []));
      starts.forEach((ci, j) => {
        const end = j < starts.length - 1 ? starts[j + 1] : row.cells.length;
        let fill = hs.style === 'plain' ? undefined : hs.fill;
        let colour = hs.text;
        if (hs.style === 'coloured') {
          if (ri === 0 && L.header.length > 1) {
            fill = L.palette[row.cells[ci].index % L.palette.length];
            colour = textOn(fill);
          } else fill = tint(L.palette[Math.floor(row.cells[ci].from / per) % L.palette.length], 0.25);
        }
        cells.push({ text: G.headerLabels[ri][ci], span: row.cells[end - 1].to - row.cells[ci].from, fill, colour, bold: row.bold || hs.bold, align: 'left' });
      });
      return cells;
    }
    row.cells.forEach((cell, ci) => {
      let fill = hs.style === 'plain' ? undefined : hs.fill;
      let colour = hs.text;
      if (hs.style === 'coloured') {
        if (ri === 0 && L.header.length > 1) {
          fill = L.palette[cell.index % L.palette.length];
          colour = textOn(fill);
        } else fill = tint(L.palette[Math.floor(cell.from / per) % L.palette.length], 0.25);
      }
      cells.push({ text: G.headerLabels[ri][ci], span: cell.to - cell.from, fill, colour, bold: row.bold || hs.bold, align: 'center' });
    });
    return cells;
  });

  const rows: GridCell[][] = L.rows.map((r, ri) => {
    const lab = G.labels[ri];
    const label = [lab.code, lab.title].filter(Boolean).join('  ');
    const banner = r.kind === 'wp' && t.wp.labelStyle === 'banner';
    const cells: GridCell[] = [
      {
        text: label,
        bold: r.bold,
        fill: banner ? r.colour : undefined,
        colour: banner ? textOn(r.colour) : r.kind === 'wp' && t.wp.labelStyle === 'coloured' ? shade(r.colour, 0.8) : '1A1A1A',
      },
    ];
    ex.forEach((e) => cells.push({ text: r.extra[e.key] ?? '', align: 'center', bold: r.bold }));
    const period: GridCell[] = Array.from({ length: n }, () => ({ text: '', align: 'center' as const }));
    for (const s of L.shades) for (let i = s.from; i < s.to; i++) period[i].fill = 'EDEDED';
    for (const b of r.bars) {
      const isWp = b.kind === 'wp';
      const taskTint = t.task.shape === 'dumbbell' ? 0.4 : Math.max(t.task.tint, 0.28);
      const fill = tint(r.colour, isWp ? Math.max(t.wp.tint, 0.55) : taskTint);
      const hk = isWp ? null : hatchFor(t, r.pattern);
      for (let i = Math.max(0, b.from); i < Math.min(n, b.to); i++) {
        period[i].fill = fill;
        if (hk) {
          period[i].pattern = hk;
          period[i].patternColour = shade(r.colour, 0.8);
        }
      }
    }
    for (const m of r.markers) {
      if (m.kind === 'milestone') {
        const i = Math.max(0, Math.min(n - 1, m.to - 1));
        const label = textWidth(`◆ ${m.label}`, G.fontPt, true) < G.periodW - 1 ? `◆ ${m.label}` : '◆';
        period[i].text = label;
        period[i].colour = t.milestone.colour ?? shade(m.colour, 0.7);
        period[i].bold = true;
        continue;
      }
      const i = Math.max(0, Math.min(n - 1, m.from));
      const fill = m.kind === 'event' ? t.event.fill : tint(m.colour, t.deliverable.tint);
      period[i] = { text: m.label, fill, colour: textOn(fill), bold: true, align: 'center' };
    }
    return [...cells, ...period];
  });

  const legend = buildLegend(p, L).map((para) =>
    para.map((it: LegendItem) => ({
      swatch: it.swatch
        ? {
            glyph: GLYPH[it.swatch.kind],
            colour:
              it.swatch.kind === 'task'
                ? tint(it.swatch.colour, Math.max(t.task.tint, 0.35))
                : it.swatch.kind === 'shade'
                  ? 'BFBFBF'
                  : it.swatch.kind === 'event'
                    ? '737373'
                    : it.swatch.colour,
          }
        : undefined,
      code: it.code || undefined,
      text: it.text,
    })),
  );

  return {
    widths,
    header,
    rows,
    groupStarts: L.rows.map((r, i) => i > 0 && r.groupStart),
    rowHeightMm: G.rowH,
    fontPt: G.fontPt,
    font: t.font === 'serif' ? 'Times New Roman' : 'Arial',
    legend,
    heading: G.heading ? { left: G.heading.left, right: G.heading.right, second: G.heading.second, stacked: G.heading.stacked } : null,
    headerFill: hs.fill,
    headerText: hs.text,
    border: t.grid.h ?? t.grid.border ?? 'D9D9D9',
  };
}
