// Page geometry in millimetres plus the "does it fit on one page" logic.
// All renderers (SVG preview, TikZ, PPTX/ODP shapes) consume this output.

import type { FitStrategy, Project } from '../model/types';
import { projectDates } from './time';
import type { GanttLayout, LRow } from './gantt-layout';
import { buildLegend, type LegendItem, type SwatchKind } from './legend';
import { PT_TO_MM, textWidth, truncate } from './measure';
import { milestoneAnchor, type Theme } from '../themes/themes';
import { pageSize } from './paper';

/** Space between a bar's end and its label (mm); dumbbell caps stick out. */
export function barLabelGap(t: Theme, kind: 'wp' | 'task', rowH: number): number {
  const shape = kind === 'wp' ? t.wp.shape : t.task.shape;
  return 1 + (shape === 'dumbbell' ? rowH * t.task.height * 0.36 : 0);
}

export type ExtraKey = 'lead' | 'start' | 'end' | 'duration';
const EXTRA_TITLES: Record<ExtraKey, string> = { lead: 'Lead', start: 'Start', end: 'End', duration: 'Dur.' };

export interface RowLabel {
  code: string;
  title: string;
  codeBold: boolean;
  titleBold: boolean;
  upper: boolean;
  truncated: boolean;
  indent: number; // mm
}

export interface LegendToken {
  x: number; // mm from content left
  kind: 'swatch' | 'text';
  text?: string;
  bold?: boolean;
  swatch?: { kind: SwatchKind; colour: string };
}

export interface LegendLine {
  tokens: LegendToken[];
}

export interface GeoPage {
  /** Indices into layout.rows. */
  rows: number[];
  heading: boolean;
  legend: boolean;
  /** Mm from the top of the content box. */
  headerY: number;
  bodyY: number;
  legendY: number;
  height: number;
}

export interface FitReport {
  fits: boolean;
  overflowMm: number;
  overflowRows: number;
  effectiveFontPt: number;
  belowMinimum: boolean;
  messages: string[];
  truncatedLabels: string[];
}

export interface Geometry {
  pageW: number;
  pageH: number;
  margins: Project['page']['margins'];
  contentW: number;
  contentH: number;
  font: 'sans' | 'serif';
  fontPt: number;
  /** Uniform scale applied to the whole chart ('scale' strategy). */
  scale: number;
  rowH: number;
  rowFactor: number;
  labelW: number;
  extras: { key: ExtraKey; title: string; w: number }[];
  chartX: number;
  chartW: number;
  periodW: number;
  headerRowH: number;
  headerH: number;
  /** Chosen header text per row and cell (same abbreviation level across a row). */
  headerLabels: string[][];
  /** Width in columns each header label may use, centred on its cell (more than the
   *  cell when only every k-th period is labelled). */
  headerRoom: number[][];
  /** `stacked`: title and author do not fit on one line, so the author gets its own. */
  heading: { left: string; right: string; second: string; lineH: number; h: number; stacked: boolean } | null;
  labels: RowLabel[];
  legend: { lines: LegendLine[]; lineH: number; h: number };
  milestoneSide: Map<string, 'right' | 'left'>;
  /** Where each bar's label goes, keyed `${row}:${bar}`; absent = no label. */
  barLabels: Map<string, 'right' | 'left' | 'inside'>;
  pages: GeoPage[];
  fit: FitReport;
}

interface Attempt {
  fontPt: number;
  rowFactor: number;
}

function measureAttempt(p: Project, L: GanttLayout, a: Attempt) {
  const { w: pageW, h: pageH } = pageSize(p.page);
  const m = p.page.margins;
  const contentW = pageW - m.left - m.right;
  const contentH = pageH - m.top - m.bottom;
  const f = a.fontPt;
  const fmm = f * PT_TO_MM;
  const font = L.theme.font;
  const rowH = a.rowFactor * fmm;
  const headerRowH = rowH;
  const headerH = L.header.length * headerRowH;
  const t = L.theme;
  const indentTasks = t.wp.labelUpper || t.wp.labelStyle === 'banner' ? 3 : 0;
  const stripeW = t.wp.stripe ? 1.6 : 0;
  const pad = 1.2;

  // Extra columns (Lead / Start / End / Duration).
  const extras = p.style.extraColumns.map((key) => {
    let w = textWidth(EXTRA_TITLES[key], f, true, font);
    for (const r of L.rows) w = Math.max(w, textWidth(r.extra[key] ?? '', f, r.bold, font));
    return { key, title: EXTRA_TITLES[key], w: w + 2.5 };
  });
  const extrasW = extras.reduce((s, e) => s + e.w, 0);

  // Label column.
  const rawLabels = L.rows.map((r) => labelFor(r, t, indentTasks));
  const gap = textWidth('  ', f, false, font);
  const natural = (l: RowLabel, r: LRow) => {
    const txt = l.upper ? r.title.toUpperCase() : r.title;
    return stripeW + pad + l.indent + (l.code ? textWidth(l.code, f, l.codeBold, font) + gap : 0) + textWidth(txt, f, l.titleBold, font) + pad;
  };
  let labelW = p.page.labelWidthMm;
  if (!labelW) {
    labelW = Math.max(25, ...L.rows.map((r, i) => natural(rawLabels[i], r)));
    labelW = Math.min(labelW, contentW * 0.48);
  }
  const truncatedLabels: string[] = [];
  const labels = rawLabels.map((l, i) => {
    const r = L.rows[i];
    const codeW = l.code ? textWidth(l.code, f, l.codeBold, font) + gap : 0;
    const room = labelW - stripeW - 2 * pad - l.indent - codeW;
    const txt = l.upper ? r.title.toUpperCase() : r.title;
    const fitted = truncate(txt, room + 0.05, f, l.titleBold, font);
    if (fitted !== txt) {
      truncatedLabels.push(l.code || r.title);
      return { ...l, title: fitted, truncated: true };
    }
    return { ...l, title: txt };
  });

  const chartX = labelW + extrasW;
  const chartW = Math.max(10, contentW - chartX);
  const periodW = chartW / Math.max(1, L.n);

  // Header labels: the longest form that fits every cell of the row. When even the
  // shortest form does not fit one column (e.g. "10" in a narrow weekly chart), label
  // only every k-th period (1, 5, 10, 15…) and let each label use the free columns.
  const headerRoom: number[][] = [];
  const headerLabels = L.header.map((row, ri) => {
    const bold = row.bold || t.header.bold;
    const levels = Math.max(...row.cells.map((c) => 1 + (c.alt?.length ?? 0)));
    const at = (c: (typeof row.cells)[number], lv: number) => [c.label, ...(c.alt ?? [])][Math.min(lv, c.alt?.length ?? 0)];
    const fitsIn = (s: string, cols: number) => textWidth(s, f, bold, font) <= cols * periodW - 0.8;
    const fits = (c: (typeof row.cells)[number], s: string) => fitsIn(s, c.to - c.from);
    headerRoom[ri] = row.cells.map((c) => c.to - c.from);
    for (let lv = 0; lv < levels; lv++) if (row.cells.every((c) => fits(c, at(c, lv)))) return row.cells.map((c) => at(c, lv));
    const n = row.cells.length;
    if (n > 2 && row.cells.every((c) => c.to - c.from === 1)) {
      for (const k of [2, 4, 5, 10, 20, 25, 50, 100]) {
        if (k >= n) break;
        const shown = row.cells.map((_, i) => (i + 1) % k === 0 || (i === 0 && k > 2)).flatMap((on, i) => (on ? [i] : []));
        // Room = distance to the nearest labelled neighbour (centre to centre).
        const nb = shown.map((i, j) => Math.min(j > 0 ? i - shown[j - 1] : Infinity, j < shown.length - 1 ? shown[j + 1] - i : Infinity));
        const edge = shown.map((i) => 2 * Math.min(i + 0.5, n - i - 0.5));
        for (let lv = 0; lv < levels; lv++) {
          if (!shown.every((i, j) => fitsIn(at(row.cells[i], lv), nb[j]))) continue;
          const out = row.cells.map(() => '');
          const room = row.cells.map(() => 1);
          shown.forEach((i, j) => {
            room[i] = Math.min(nb[j], edge[j]);
            const s = at(row.cells[i], lv);
            if (fitsIn(s, room[i])) out[i] = s; // a label squeezed by the chart edge is left out
          });
          headerRoom[ri] = room;
          return out;
        }
      }
    }
    return row.cells.map((c) => {
      const s = at(c, levels - 1);
      return fits(c, s) ? s : '';
    });
  });

  // Heading.
  let heading: Geometry['heading'] = null;
  if (p.page.showHeading) {
    const d = projectDates(p);
    const lineH = fmm * 1.3;
    const left = [p.meta.acronym, p.meta.title].filter(Boolean).join(': ');
    const right = [p.meta.author, p.meta.institution].filter(Boolean).join(', ');
    const stacked = !!right && textWidth(left, f, true, font) + textWidth(right, f, true, font) + 2 * fmm > contentW;
    heading = {
      left,
      right,
      second: `Duration: ${d.months} months. Start: ${d.start}. End: ${d.end}.`,
      lineH,
      h: lineH * (stacked ? 3 : 2) + fmm * 0.7,
      stacked,
    };
  }

  // Legend, wrapped to the content width.
  const legendParas = buildLegend(p, L);
  const lineH = fmm * 1.32;
  const lines = wrapLegend(legendParas, contentW, f, font);
  const legendH = lines.length ? fmm * 0.9 + lines.length * lineH : 0;

  // Milestone label sides.
  const milestoneSide = new Map<string, 'right' | 'left'>();
  const busy: [number, number][][] = L.rows.map(() => []); // occupied x ranges per row (mm)
  L.rows.forEach((r, ri) => {
    for (const b of r.bars) busy[ri].push([b.from * periodW, b.to * periodW]);
    for (const mk of r.markers) {
      if (mk.kind !== 'milestone') {
        busy[ri].push([mk.from * periodW, mk.to * periodW]);
        continue;
      }
      const a = milestoneAnchor(t, mk.to, rowH, L.n);
      const x = a.col * periodW + a.dx;
      const lw = mk.label ? textWidth(mk.label, f, t.milestone.labelBold, font) + 0.8 : 0;
      const side = x + a.right + lw > chartW ? 'left' : 'right';
      milestoneSide.set(mk.id, side);
      busy[ri].push(side === 'right' ? [x - a.left, x + a.right + lw] : [x - a.left - lw, x + a.right]);
    }
  });

  // Bar labels: to the right if there is room, else to the left, else inside,
  // else omitted; never outside the chart or on top of another item.
  const barLabels = new Map<string, 'right' | 'left' | 'inside'>();
  const mode = p.style.barLabels ?? t.barLabels;
  if (mode !== 'none') {
    const free = (ri: number, a: number, b: number, skip: number) =>
      a >= -0.01 && b <= chartW + 0.01 && busy[ri].every(([x0, x1], k) => k === skip || b <= x0 + 0.01 || a >= x1 - 0.01);
    L.rows.forEach((r, ri) =>
      r.bars.forEach((b, bi) => {
        const w = textWidth(b.label, f, false, font);
        const g = barLabelGap(t, b.kind, rowH);
        const x0 = b.from * periodW;
        const x1 = b.to * periodW;
        const shape = b.kind === 'wp' ? t.wp.shape : t.task.shape;
        const thick = !['thin', 'summary', 'dumbbell'].includes(shape) && (b.kind === 'wp' ? t.wp.height : t.task.height) >= 0.5;
        const inside = thick && w < x1 - x0 - 2 && busy[ri].every(([m0, m1], k) => k === bi || m1 <= x0 + 1 || m0 >= x0 + 1 + w);
        let side: 'right' | 'left' | 'inside' | null = null;
        if (mode === 'right') {
          if (free(ri, x1 + g, x1 + g + w, bi)) side = 'right';
          else if (free(ri, x0 - g - w, x0 - g, bi)) side = 'left';
          else if (inside) side = 'inside';
        } else if (inside) side = 'inside';
        if (side) {
          barLabels.set(`${ri}:${bi}`, side);
          if (side === 'right') busy[ri].push([x1, x1 + g + w]);
          if (side === 'left') busy[ri].push([x0 - g - w, x0]);
        }
      }),
    );
  }

  return {
    pageW,
    pageH,
    contentW,
    contentH,
    fmm,
    rowH,
    headerRowH,
    headerH,
    labelW,
    extras,
    chartX,
    chartW,
    periodW,
    heading,
    headerLabels,
    headerRoom,
    labels,
    truncatedLabels,
    legendLines: lines,
    legendLineH: lineH,
    legendH,
    milestoneSide,
    barLabels,
    total: (heading?.h ?? 0) + headerH + L.rows.length * rowH + legendH,
  };
}

function labelFor(r: LRow, t: GanttLayout['theme'], indentTasks: number): RowLabel {
  if (r.kind === 'wp' || r.kind === 'misc')
    return { code: r.code, title: r.title, codeBold: true, titleBold: t.wp.labelBold, upper: t.wp.labelUpper, truncated: false, indent: 0 };
  return {
    code: r.code,
    title: r.title,
    codeBold: t.task.codeBold,
    titleBold: false,
    upper: false,
    truncated: false,
    indent: r.groupId ? indentTasks : 0,
  };
}

function wrapLegend(paras: LegendItem[][], width: number, f: number, font: 'sans' | 'serif'): LegendLine[] {
  const lines: LegendLine[] = [];
  const fmm = f * PT_TO_MM;
  const sw = fmm * 1.5; // swatch width
  const space = textWidth(' ', f, false, font);
  const quad = fmm * 1.0;
  for (const para of paras) {
    let cur: LegendToken[] = [];
    let x = 0;
    const newline = () => {
      if (cur.length) lines.push({ tokens: cur });
      cur = [];
      x = 0;
    };
    para.forEach((item, idx) => {
      if (idx > 0) x += quad;
      // Words of the item; the swatch and the code stick to the first word.
      const words = item.text.split(/\s+/).filter(Boolean);
      const head: { w: number; tokens: Omit<LegendToken, 'x'>[] } = { w: 0, tokens: [] };
      if (item.swatch) {
        head.tokens.push({ kind: 'swatch', swatch: item.swatch });
        head.w += sw + space;
      }
      if (item.code) {
        head.tokens.push({ kind: 'text', text: item.code, bold: true });
        head.w += textWidth(item.code, f, true, font) + space;
      }
      const first = words.shift() ?? '';
      head.tokens.push({ kind: 'text', text: first });
      head.w += textWidth(first, f, false, font);
      if (x > 0 && x + head.w > width) newline();
      let hx = x;
      for (const tk of head.tokens) {
        cur.push({ ...tk, x: hx });
        if (tk.kind === 'swatch') hx += sw + space;
        else hx += textWidth(tk.text!, f, !!tk.bold, font) + (tk.bold ? space : 0);
      }
      x += head.w;
      for (const w of words) {
        const ww = textWidth(w, f, false, font);
        if (x + space + ww > width) {
          newline();
          cur.push({ kind: 'text', text: w, x: 0 });
          x = ww;
        } else {
          cur.push({ kind: 'text', text: w, x: x + space });
          x += space + ww;
        }
      }
    });
    newline();
  }
  return lines;
}

/** `opts.fit` overrides the page's strategy ('merge' compresses here; the row
 *  merging itself happens in planChart). */
export function computeGeometry(p: Project, L: GanttLayout, opts: { fit?: FitStrategy } = {}): Geometry {
  const strategy = opts.fit ?? p.page.fit;
  const fitMode = strategy === 'merge' ? 'compress' : strategy;
  const base: Attempt = { fontPt: p.page.fontSizePt, rowFactor: p.page.rowHeight };
  const minFont = Math.min(p.page.minFontSizePt, p.page.fontSizePt);
  const messages: string[] = [];
  let a = base;
  let M = measureAttempt(p, L, a);
  // Keep one line of slack: the final document font may differ from the metrics used here.
  const slack = (m: typeof M) => m.fmm * 1.3;
  const fits = (m: typeof M) => m.total <= m.contentH - slack(m) + 0.01;

  if (fitMode === 'compress' && !fits(M)) {
    // 1. Tighten rows. 2. Then smaller font, never below the funder minimum.
    for (let rf = base.rowFactor; rf >= 1.25 - 1e-9 && !fits(M); rf = +(rf - 0.05).toFixed(2)) {
      a = { ...a, rowFactor: rf };
      M = measureAttempt(p, L, a);
    }
    if (a.rowFactor !== base.rowFactor) messages.push(`Rows tightened to ${a.rowFactor.toFixed(2)}× the font size.`);
    for (let fp = base.fontPt - 0.5; fp >= minFont - 1e-9 && !fits(M); fp -= 0.5) {
      a = { ...a, fontPt: fp };
      M = measureAttempt(p, L, a);
    }
    if (a.fontPt !== base.fontPt) messages.push(`Font reduced to ${a.fontPt}pt (funder minimum ${p.page.minFontSizePt}pt).`);
  }

  let scale = 1;
  if (fitMode === 'scale' && !fits(M)) {
    scale = (M.contentH - slack(M)) / M.total;
    messages.push(`Chart scaled to ${Math.round(scale * 100)}% to fit the page.`);
  }

  const effectiveFontPt = +(a.fontPt * scale).toFixed(2);
  const belowMinimum = effectiveFontPt < p.page.minFontSizePt - 0.01;
  if (belowMinimum) messages.push(`Effective font ${effectiveFontPt}pt is below the funder minimum of ${p.page.minFontSizePt}pt.`);

  // Pagination.
  const pages: GeoPage[] = [];
  const headingH = M.heading?.h ?? 0;
  const allRows = L.rows.map((_, i) => i);
  let overflowMm = 0;
  let overflowRows = 0;

  if (fitMode === 'split' && !fits(M)) {
    let i = 0;
    let first = true;
    while (i < allRows.length) {
      const top = first ? headingH : 0;
      const room = M.contentH - slack(M) - top - M.headerH;
      let cap = Math.max(1, Math.floor((room + 0.01) / M.rowH));
      let end = Math.min(allRows.length, i + cap);
      if (end < allRows.length) {
        // Prefer to break at the start of a work package.
        for (let j = end; j > i + Math.floor(cap / 2); j--)
          if (L.rows[j].groupStart) {
            end = j;
            break;
          }
      }
      const rows = allRows.slice(i, end);
      pages.push({ rows, heading: first, legend: false, headerY: top, bodyY: top + M.headerH, legendY: 0, height: 0 });
      i = end;
      first = false;
    }
    const last = pages[pages.length - 1];
    const used = last.bodyY + last.rows.length * M.rowH;
    if (M.legendH > 0) {
      if (used + M.legendH <= M.contentH + 0.01) {
        last.legend = true;
        last.legendY = used;
      } else {
        pages.push({ rows: [], heading: false, legend: true, headerY: 0, bodyY: 0, legendY: 0, height: M.legendH });
      }
    }
    for (const pg of pages) pg.height = pg.rows.length ? pg.bodyY + pg.rows.length * M.rowH + (pg.legend ? M.legendH : 0) : M.legendH;
    messages.push(`Chart split over ${pages.length} pages; the header repeats on each page.`);
  } else {
    const bodyY = headingH + M.headerH;
    const legendY = bodyY + allRows.length * M.rowH;
    pages.push({ rows: allRows, heading: true, legend: M.legendH > 0, headerY: headingH, bodyY, legendY, height: M.total });
    if (scale === 1 && !fits(M)) {
      overflowMm = M.total - (M.contentH - slack(M));
      overflowRows = Math.ceil(overflowMm / M.rowH);
    }
  }

  if (M.truncatedLabels.length)
    messages.push(`${M.truncatedLabels.length} label(s) are cut short: add a short title or widen the label column.`);

  return {
    pageW: M.pageW,
    pageH: M.pageH,
    margins: p.page.margins,
    contentW: M.contentW,
    contentH: M.contentH,
    font: L.theme.font,
    fontPt: a.fontPt,
    scale,
    rowH: M.rowH,
    rowFactor: a.rowFactor,
    labelW: M.labelW,
    extras: M.extras,
    chartX: M.chartX,
    chartW: M.chartW,
    periodW: M.periodW,
    headerRowH: M.headerRowH,
    headerH: M.headerH,
    headerLabels: M.headerLabels,
    headerRoom: M.headerRoom,
    heading: M.heading,
    labels: M.labels,
    legend: { lines: M.legendLines, lineH: M.legendLineH, h: M.legendH },
    milestoneSide: M.milestoneSide,
    barLabels: M.barLabels,
    pages,
    fit: {
      fits: overflowMm <= 0.01 && !belowMinimum,
      overflowMm,
      overflowRows,
      effectiveFontPt,
      belowMinimum,
      messages,
      truncatedLabels: M.truncatedLabels,
    },
  };
}
