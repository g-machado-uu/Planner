// A document table (risks, deliverables, milestones, person-months) drawn as
// primitives (rectangles + wrapped text), paginated to a page. Used for ODP slides.

import type { Project } from '../model/types';
import type { DocTable } from '../model/doc-table';
import { PT_TO_MM, textWidth } from '../layout/measure';
import { cellColours, getRiskStyle } from '../themes/risk-styles';
import type { Prim, Scene } from './scene';

export function wrap(text: string, widthMm: number, sizePt: number, bold = false): string[] {
  const lines: string[] = [];
  for (const para of text.split('\n')) {
    let cur = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = cur ? `${cur} ${word}` : word;
      if (cur && textWidth(next, sizePt, bold) > widthMm) {
        lines.push(cur);
        cur = word;
      } else cur = next;
    }
    lines.push(cur);
  }
  return lines;
}

/** Scenes (pages) of a table on a `pageW` × `pageH` mm page with margin `m`. */
export function tableScenes(p: Project, T: DocTable, pageW: number, pageH: number, m = 12, sizePt = 11): Scene[] {
  const st = getRiskStyle(p.riskSettings.tableStyle);
  const fmm = sizePt * PT_TO_MM;
  const lineH = fmm * 1.2;
  const pad = 1.2;
  const W = pageW - 2 * m;
  const widths = T.columns.map((c) => c.frac * W);
  const cellLines = (text: string, ci: number, bold?: boolean) => wrap(text, widths[ci] - 2 * pad, sizePt, bold);
  const head = T.columns.map((c, ci) => cellLines(c.title, ci, true));
  const headH = Math.max(...head.map((l) => l.length)) * lineH + 2 * pad;
  const rows = T.rows.map((row) => {
    const lines = row.map((c, ci) => cellLines(c.text, ci, c.bold));
    return { row, lines, h: Math.max(...lines.map((l) => l.length)) * lineH + 2 * pad };
  });

  const scenes: Scene[] = [];
  let prims: Prim[] = [];
  let y = m;
  const caption = T.caption;
  const newPage = () => {
    if (prims.length) scenes.push({ w: pageW, h: pageH, font: 'sans', fontMm: fmm, prims });
    prims = [];
    y = m;
    if (caption) {
      prims.push({ t: 'text', x: m, y: y + fmm * 1.2, text: caption, size: fmm * 1.3, bold: true, colour: '1A1A1A', anchor: 'start' });
      y += fmm * 2.4;
    }
    drawRow(head, headH, T.columns.map(() => ({ fill: st.headFill ?? null, colour: st.headText, bold: true })));
  };
  const drawRow = (lines: string[][], h: number, style: { fill: string | null; colour: string; bold?: boolean }[]) => {
    let x = m;
    lines.forEach((ls, ci) => {
      const s = style[ci];
      prims.push({ t: 'rect', x, y, w: widths[ci], h, fill: s.fill, stroke: st.ruleColour, sw: 0.18 });
      const centre = T.columns[ci].centre;
      ls.forEach((ln, k) =>
        prims.push({
          t: 'text',
          x: centre ? x + widths[ci] / 2 : x + pad,
          y: y + pad + k * lineH + fmm * 0.9,
          text: ln,
          size: fmm,
          bold: s.bold,
          colour: s.colour,
          anchor: centre ? 'middle' : 'start',
        }),
      );
      x += widths[ci];
    });
    y += h;
  };

  newPage();
  rows.forEach((r, ri) => {
    if (y + r.h > pageH - m) newPage();
    const style = r.row.map((c) => {
      const col = cellColours(c, st, ri, T.totals && ri === rows.length - 1);
      return { fill: col.fill ?? 'FFFFFF', colour: col.text, bold: c.bold };
    });
    drawRow(r.lines, r.h, style);
  });
  scenes.push({ w: pageW, h: pageH, font: 'sans', fontMm: fmm, prims });
  return scenes;
}
