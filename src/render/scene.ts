// Format-neutral drawing of a Gantt page: a flat list of primitives in mm.
// SVG (preview, images), PowerPoint and ODP all render from this, so they
// match the preview exactly. TikZ has its own emitter (gantt-tex.ts) because
// it recomputes column widths from \linewidth.

import type { Project } from '../model/types';
import type { GanttLayout, LBar, LMarker, LRow } from '../layout/gantt-layout';
import type { GeoPage, Geometry, LegendToken } from '../layout/geometry';
import { arrowRoute } from '../layout/arrows';
import { PT_TO_MM, textWidth } from '../layout/measure';
import { shade, textOn, tint } from '../themes/colour';
import { hatchFor, hatchSegments, HATCH_WIDTH, milestoneAnchor, tileGap, type Hatch, type Theme } from '../themes/themes';
import { barLabelGap } from '../layout/geometry';

export type Prim =
  | { t: 'rect'; x: number; y: number; w: number; h: number; fill: string | null; stroke?: string | null; sw?: number; r?: number; opacity?: number; dash?: boolean }
  | { t: 'poly'; pts: [number, number][]; fill: string; stroke?: string | null; sw?: number }
  | { t: 'ellipse'; cx: number; cy: number; rx: number; ry: number; fill: string; stroke?: string | null; sw?: number }
  | { t: 'line'; pts: [number, number][]; stroke: string; sw: number; arrow?: boolean; dash?: boolean }
  | {
      t: 'text';
      x: number;
      /** Baseline. */
      y: number;
      text: string;
      /** Font size in mm. */
      size: number;
      bold?: boolean;
      colour: string;
      anchor: 'start' | 'middle' | 'end';
      /** Mixed-weight run, e.g. "Duration:" bold then normal text. */
      runs?: { text: string; bold?: boolean }[];
    };

export interface Scene {
  /** Size of the drawing in mm. */
  w: number;
  h: number;
  font: 'sans' | 'serif';
  fontMm: number;
  prims: Prim[];
}

export interface SceneOptions {
  /** Crop to the chart (no page margins). */
  crop?: boolean;
  /** Dashed outline of the text block (preview only). */
  pageFrame?: boolean;
}

interface Ctx {
  p: Project;
  L: GanttLayout;
  G: Geometry;
  t: Theme;
  fmm: number;
  out: Prim[];
  ox: number;
  oy: number;
  s: number;
}

export function buildScenes(p: Project, L: GanttLayout, G: Geometry, opts: SceneOptions = {}): Scene[] {
  return G.pages.map((pg) => buildScene(p, L, G, pg, opts));
}

function buildScene(p: Project, L: GanttLayout, G: Geometry, pg: GeoPage, opts: SceneOptions): Scene {
  const fmm = G.fontPt * PT_TO_MM;
  const ox = opts.crop ? 0 : G.margins.left;
  const oy = opts.crop ? 0 : G.margins.top;
  const ctx: Ctx = { p, L, G, t: L.theme, fmm, out: [], ox, oy, s: G.scale };
  if (opts.pageFrame && !opts.crop)
    ctx.out.push({ t: 'rect', x: ox, y: oy, w: G.contentW, h: G.contentH, fill: null, stroke: '99AABB', sw: 0.2, dash: true });
  if (pg.heading && G.heading) heading(ctx);
  if (pg.rows.length) {
    header(ctx, pg.headerY);
    body(ctx, pg);
  }
  if (pg.legend) legend(ctx, pg.legendY);
  return {
    w: opts.crop ? G.contentW * G.scale : G.pageW,
    h: opts.crop ? pg.height * G.scale : G.pageH,
    font: L.theme.font,
    fontMm: fmm * G.scale,
    prims: ctx.out,
  };
}

// All drawing goes through these helpers, which apply offset and scale.
function X(c: Ctx, x: number) {
  return c.ox + x * c.s;
}
function Y(c: Ctx, y: number) {
  return c.oy + y * c.s;
}
function rect(c: Ctx, x: number, y: number, w: number, h: number, fill: string | null, stroke: string | null = null, sw = 0.15, r = 0, opacity?: number) {
  c.out.push({ t: 'rect', x: X(c, x), y: Y(c, y), w: w * c.s, h: h * c.s, fill, stroke, sw: sw * c.s, r: r * c.s, opacity });
}
function poly(c: Ctx, pts: [number, number][], fill: string, stroke: string | null = null, sw = 0.15) {
  c.out.push({ t: 'poly', pts: pts.map(([x, y]) => [X(c, x), Y(c, y)]), fill, stroke, sw: sw * c.s });
}
function line(c: Ctx, pts: [number, number][], stroke: string, sw: number, arrow = false) {
  c.out.push({ t: 'line', pts: pts.map(([x, y]) => [X(c, x), Y(c, y)]), stroke, sw: sw * c.s, arrow });
}
function text(c: Ctx, x: number, y: number, s: string, o: { bold?: boolean; colour?: string; anchor?: 'start' | 'middle' | 'end'; size?: number } = {}) {
  if (!s) return;
  c.out.push({
    t: 'text',
    x: X(c, x),
    y: Y(c, y),
    text: s,
    size: (o.size ?? c.fmm) * c.s,
    bold: o.bold,
    colour: o.colour ?? '1A1A1A',
    anchor: o.anchor ?? 'start',
  });
}

function heading(c: Ctx) {
  const h = c.G.heading!;
  const y1 = h.lineH * 0.78;
  text(c, 0, y1, h.left, { bold: true, colour: '000000' });
  if (h.right && !h.stacked) text(c, c.G.contentW, y1, h.right, { bold: true, anchor: 'end', colour: '000000' });
  if (h.right && h.stacked) text(c, 0, y1 + h.lineH, h.right, { bold: true, colour: '000000' });
  const y2 = y1 + h.lineH * (h.stacked ? 2 : 1);
  const runs = h.second
    .split(/(Duration:|Start:|End:)/)
    .filter(Boolean)
    .map((s) => ({ text: s, bold: /^(Duration|Start|End):$/.test(s) }));
  c.out.push({ t: 'text', x: X(c, 0), y: Y(c, y2), text: h.second, size: c.fmm * c.s, colour: '000000', anchor: 'start', runs });
}

function header(c: Ctx, y0: number) {
  const { L, G, t, fmm } = c;
  const hs = t.header;
  const rh = G.headerRowH;
  L.header.forEach((row, ri) => {
    const y = y0 + ri * rh;
    const isTop = ri === 0 && L.header.length > 1;
    const per = Math.max(1, L.header[0].cells[0].to - L.header[0].cells[0].from);
    row.cells.forEach((cell, ci) => {
      const x = G.chartX + cell.from * G.periodW;
      const w = (cell.to - cell.from) * G.periodW;
      let fill = hs.fill;
      let fg = hs.text;
      if (hs.style === 'coloured') {
        if (isTop || L.header.length === 1) {
          fill = L.palette[cell.index % L.palette.length];
          fg = textOn(fill);
        } else fill = tint(L.palette[Math.floor(cell.from / per) % L.palette.length], 0.25);
      }
      if (hs.style !== 'plain') rect(c, x, y, w, rh, fill, hs.border, 0.18);
      text(c, x + w / 2, y + rh / 2 + fmm * 0.35, G.headerLabels[ri][ci], { anchor: 'middle', colour: fg, bold: row.bold || hs.bold });
    });
    if (hs.style === 'plain' && ri === L.header.length - 1) line(c, [[G.chartX, y + rh], [G.chartX + G.chartW, y + rh]], hs.border, 0.25);
  });
  let x = G.labelW;
  const ylast = y0 + (L.header.length - 1) * rh;
  for (const e of G.extras) {
    text(c, x + e.w / 2, ylast + rh / 2 + fmm * 0.35, e.title, { anchor: 'middle', bold: true, colour: hs.text });
    x += e.w;
  }
}

function body(c: Ctx, pg: GeoPage) {
  const { L, G, t, fmm } = c;
  const rh = G.rowH;
  const y0 = pg.bodyY;
  const rows = pg.rows.map((i) => L.rows[i]);
  const bodyH = rows.length * rh;
  const cx = G.chartX;
  const cw = G.chartW;

  // Swimlanes: one tinted band per run of rows in the same group.
  if (t.grid.lanes) {
    for (let k = 0; k < rows.length; ) {
      const g = rows[k].groupId;
      let e = k + 1;
      while (e < rows.length && g && rows[e].groupId === g && !rows[e].groupStart) e++;
      if (g) rect(c, 0, y0 + k * rh + 0.35, cx + cw, (e - k) * rh - 0.7, tint(rows[k].colour, 0.13), null, 0, 1.4);
      k = e;
    }
  }
  rows.forEach((r, k) => {
    const y = y0 + k * rh;
    if (t.grid.zebra && k % 2 === 1) rect(c, 0, y, cx + cw, rh, t.grid.zebra, null);
    if (r.kind === 'wp' && t.wp.labelStyle === 'banner') rect(c, 0, y, G.labelW, rh, r.colour, null);
  });
  for (const s of L.shades) rect(c, cx + s.from * G.periodW, y0, (s.to - s.from) * G.periodW, bodyH, '000000', null, 0, 0, 0.07);
  if (t.grid.h) for (let k = 1; k < rows.length; k++) line(c, [[cx, y0 + k * rh], [cx + cw, y0 + k * rh]], t.grid.h, 0.15);
  if (t.grid.v)
    for (let i = 1; i < L.n; i++) if (!L.majors.includes(i)) line(c, [[cx + i * G.periodW, y0], [cx + i * G.periodW, y0 + bodyH]], t.grid.v, 0.15);
  if (t.grid.vMajor) for (const i of L.majors) line(c, [[cx + i * G.periodW, y0], [cx + i * G.periodW, y0 + bodyH]], t.grid.vMajor, 0.22);
  if (t.grid.groupRule)
    rows.forEach((r, k) => {
      if (k > 0 && r.groupStart) line(c, [[0, y0 + k * rh], [cx + cw, y0 + k * rh]], t.grid.groupRule!, 0.25);
    });
  if (t.grid.border) rect(c, cx, y0, cw, bodyH, null, t.grid.border, 0.22);
  if (t.wp.stripe) rows.forEach((r, k) => r.groupId && rect(c, 0, y0 + k * rh, 1.6, rh, r.colour, null));

  // Labels and extra columns.
  rows.forEach((r, k) => {
    const lab = G.labels[pg.rows[k]];
    const yb = y0 + k * rh + rh / 2 + fmm * 0.35;
    let x = (t.wp.stripe ? 1.6 : 0) + 1.2 + lab.indent;
    const banner = r.kind === 'wp' && t.wp.labelStyle === 'banner';
    const colour = banner ? textOn(r.colour) : r.kind === 'wp' && t.wp.labelStyle === 'coloured' ? shade(r.colour, 0.8) : '1A1A1A';
    if (lab.code) {
      text(c, x, yb, lab.code, { bold: lab.codeBold, colour });
      x += textWidth(lab.code, G.fontPt, lab.codeBold, t.font) + textWidth('  ', G.fontPt, false, t.font);
    }
    text(c, x, yb, lab.title, { bold: lab.titleBold, colour });
    let ex = G.labelW;
    for (const e of G.extras) {
      text(c, ex + e.w / 2, yb, r.extra[e.key] ?? '', { anchor: 'middle', colour: '333333', bold: r.bold });
      ex += e.w;
    }
  });

  // Tracks, then dependency arrows (behind bars), then bars and markers.
  rows.forEach((r, k) => {
    if (!t.task.track) return;
    const h = rh * (r.kind === 'wp' ? t.wp.height : t.task.height);
    const y = y0 + k * rh + rh / 2 - h / 2;
    if (t.task.shape === 'tiles') {
      // Empty tiles in every period of every row, so effort can be counted.
      const g = tileGap(G.periodW);
      for (let i = 0; i < L.n; i++) rect(c, cx + i * G.periodW + g / 2, y, G.periodW - g, h, t.task.track, null, 0, Math.min(h * 0.22, 1));
    } else if (r.kind === 'task' || r.kind === 'wp') rect(c, cx, y, cw, h, t.task.track, null, 0, h / 2);
  });
  const local = new Map(pg.rows.map((ri, k) => [ri, k]));
  for (const a of L.arrows) {
    const f = local.get(a.fromRow);
    const to = local.get(a.toRow);
    if (f === undefined || to === undefined) continue;
    const pts = arrowRoute(a, f, to, G.periodW).map((q) => [cx + q.col * G.periodW + q.dmm, y0 + q.row * rh] as [number, number]);
    line(c, pts, a.colour, t.arrow.width * PT_TO_MM, true);
  }
  rows.forEach((r, k) => r.bars.forEach((b, bi) => bar(c, r, b, y0 + k * rh + rh / 2, `${pg.rows[k]}:${bi}`)));
  rows.forEach((r, k) => r.markers.forEach((m) => marker(c, m, y0 + k * rh + rh / 2)));
}

function bar(c: Ctx, r: LRow, b: LBar, yc: number, key: string) {
  const { G, t, fmm } = c;
  const x = G.chartX + b.from * G.periodW;
  const w = (b.to - b.from) * G.periodW;
  const isWp = b.kind === 'wp';
  const h = G.rowH * (isWp ? t.wp.height : t.task.height);
  const y = yc - h / 2;
  const fill = tint(r.colour, isWp ? t.wp.tint : t.task.tint);
  const shape = isWp ? t.wp.shape : t.task.shape;
  const border = isWp ? shape === 'rect' || shape === 'rounded' : t.task.border;
  const stroke = border ? shade(r.colour, 0.65) : null;
  if (shape === 'summary' || shape === 'thin') {
    rect(c, x, y, w, h, fill, null);
    if (shape === 'summary') {
      const pk = Math.min(h * 0.9, w / 2);
      poly(c, [[x, y + h], [x, y + h + pk], [x + pk, y + h]], fill);
      poly(c, [[x + w, y + h], [x + w, y + h + pk], [x + w - pk, y + h]], fill);
    }
  } else if (shape === 'tiles') {
    const g = tileGap(G.periodW);
    for (let i = b.from; i < b.to; i++) rect(c, G.chartX + i * G.periodW + g / 2, y, G.periodW - g, h, fill, stroke, 0.15, Math.min(h * 0.22, 1));
  } else if (shape === 'dumbbell') {
    const th = Math.max(0.35, h * 0.26);
    const rad = h * 0.36;
    rect(c, x, yc - th / 2, w, th, fill, null, 0, th / 2);
    for (const cxp of [x, x + w]) c.out.push({ t: 'ellipse', cx: X(c, cxp), cy: Y(c, yc), rx: rad * c.s, ry: rad * c.s, fill, stroke: 'FFFFFF', sw: 0.35 * c.s });
  } else {
    const r0 = shape === 'pill' ? Math.min(h / 2, w / 2) : shape === 'rounded' ? Math.min(h * 0.28, w / 2) : 0;
    rect(c, x, y, w, h, fill, stroke, 0.15, r0);
    const hk = !isWp && r0 === 0 ? hatchFor(t, r.pattern) : null;
    if (hk) hatch(c, hk, x, y, w, h, shade(r.colour, 0.8));
  }
  const side = G.barLabels.get(key);
  const gap = barLabelGap(t, b.kind, G.rowH);
  const yb = yc + fmm * 0.35;
  if (side === 'right') text(c, x + w + gap, yb, b.label, { colour: '444444' });
  else if (side === 'left') text(c, x - gap, yb, b.label, { colour: '444444', anchor: 'end' });
  else if (side === 'inside') text(c, x + 1, yb, b.label, { colour: textOn(fill) });
}

/** Hatch lines inside a rectangle (inset by half the border). */
function hatch(c: Ctx, kind: Hatch, x: number, y: number, w: number, h: number, colour: string) {
  const i = 0.1;
  for (const [ax, ay, bx, by] of hatchSegments(kind, x + i, y + i, w - 2 * i, h - 2 * i)) line(c, [[ax, ay], [bx, by]], colour, HATCH_WIDTH);
}

/** Marker centred on (xc, yc) with size s; a flag's pole is at xc. */
function markerShape(c: Ctx, shape: string, xc: number, yc: number, s: number, fill: string, stroke: string) {
  const h = s / 2;
  if (shape === 'square') rect(c, xc - h * 0.85, yc - h * 0.85, s * 0.85, s * 0.85, fill, stroke);
  else if (shape === 'circle')
    c.out.push({ t: 'ellipse', cx: X(c, xc), cy: Y(c, yc), rx: h * 0.9 * c.s, ry: h * 0.9 * c.s, fill, stroke, sw: 0.15 * c.s });
  else if (shape === 'triangle') poly(c, [[xc, yc - h], [xc + h, yc + h], [xc - h, yc + h]], fill, stroke);
  else if (shape === 'flag') poly(c, flagPoints(xc, yc, s), fill, stroke, 0.25);
  else if (shape === 'star') poly(c, starPoints(xc, yc, h), fill, stroke);
  else poly(c, [[xc, yc - h], [xc + h * 0.75, yc], [xc, yc + h], [xc - h * 0.75, yc]], fill, stroke);
}

/** Flag on a pole: the pole is the polygon's left edge (drawn by its stroke). */
export function flagPoints(x: number, yc: number, s: number): [number, number][] {
  const h = s / 2;
  return [
    [x, yc + h],
    [x, yc - h],
    [x + s * 0.7, yc - h * 0.45],
    [x, yc + h * 0.1],
  ];
}

export function starPoints(xc: number, yc: number, r: number): [number, number][] {
  return Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    return [xc + rr * Math.cos(a), yc + rr * Math.sin(a)] as [number, number];
  });
}

function marker(c: Ctx, m: LMarker, yc: number) {
  const { G, t, fmm } = c;
  if (m.kind === 'milestone') {
    const a = milestoneAnchor(t, m.to, G.rowH, c.L.n);
    const xc = G.chartX + a.col * G.periodW + a.dx;
    markerShape(c, t.milestone.shape, xc, yc, a.s, m.colour, shade(m.colour, 0.6));
    const side = G.milestoneSide.get(m.id) ?? 'right';
    text(c, side === 'right' ? xc + a.right + 0.8 : xc - a.left - 0.8, yc + fmm * 0.35, m.label, {
      bold: t.milestone.labelBold,
      colour: t.milestone.colour ?? shade(m.colour, 0.75),
      anchor: side === 'right' ? 'start' : 'end',
    });
    return;
  }
  let x = G.chartX + m.from * G.periodW;
  let w = (m.to - m.from) * G.periodW;
  let h = G.rowH * t.task.height;
  const outline = t.deliverable.shape === 'outline' && m.kind !== 'event';
  let fill = m.kind === 'event' ? t.event.fill : tint(m.colour, t.deliverable.tint);
  let stroke = m.kind === 'event' ? t.event.border : shade(m.colour, 0.65);
  let sw = 0.15;
  let r0 = t.deliverable.shape === 'circle' ? h / 2 : t.deliverable.shape === 'square' ? h * 0.28 : 0;
  if (t.task.shape === 'tiles') {
    const g = tileGap(G.periodW);
    x += g / 2;
    w -= g;
    r0 = Math.min(h * 0.22, 1);
  } else {
    x += 0.05;
    w -= 0.1;
  }
  if (outline) {
    h *= 0.86;
    x += 0.35;
    w -= 0.7;
    fill = 'FFFFFF';
    stroke = m.colour;
    sw = 0.3;
    r0 = h * 0.3;
  }
  rect(c, x, yc - h / 2, w, h, fill, stroke, sw, r0);
  const tw = textWidth(m.label, G.fontPt, true, t.font);
  const k = tw > w - 0.6 ? Math.max(0.6, (w - 0.6) / tw) : 1;
  text(c, x + w / 2, yc + fmm * 0.35 * k, m.label, { anchor: 'middle', bold: true, colour: outline ? shade(m.colour, 0.8) : textOn(fill), size: fmm * k });
}

function legend(c: Ctx, y0: number) {
  const { G, t, fmm } = c;
  const lg = G.legend;
  line(c, [[0, y0 + fmm * 0.35], [G.contentW, y0 + fmm * 0.35]], '8C8C8C', 0.15);
  lg.lines.forEach((ln, i) => {
    const yb = y0 + fmm * 0.9 + i * lg.lineH + lg.lineH * 0.75;
    for (const tk of ln.tokens) legendToken(c, tk, yb, t);
  });
}

function legendToken(c: Ctx, tk: LegendToken, yb: number, t: Theme) {
  const fmm = c.fmm;
  if (tk.kind === 'text') return text(c, tk.x, yb, tk.text ?? '', { bold: tk.bold, colour: '000000' });
  const sw = fmm * 1.5;
  const sh = fmm * 0.62;
  const y = yb - sh - fmm * 0.02;
  const col = tk.swatch!.colour;
  switch (tk.swatch!.kind) {
    case 'wp':
      return rect(c, tk.x, y, sw, sh, tint(col, t.wp.tint), shade(col, 0.65), 0.12);
    case 'task':
      if (t.task.shape === 'dumbbell') {
        rect(c, tk.x + sh * 0.4, y + sh * 0.37, sw - sh * 0.8, sh * 0.26, col, null);
        for (const cx of [tk.x + sh * 0.4, tk.x + sw - sh * 0.4])
          c.out.push({ t: 'ellipse', cx: X(c, cx), cy: Y(c, y + sh / 2), rx: sh * 0.4 * c.s, ry: sh * 0.4 * c.s, fill: col, stroke: 'FFFFFF', sw: 0.2 * c.s });
        return;
      }
      if (t.task.shape === 'tiles') {
        rect(c, tk.x, y, sw * 0.47, sh, tint(col, t.task.tint), null, 0, 0.4);
        return rect(c, tk.x + sw * 0.53, y, sw * 0.47, sh, tint(col, t.task.tint), null, 0, 0.4);
      }
      rect(c, tk.x, y, sw, sh, tint(col, t.task.tint), shade(col, 0.65), 0.12);
      if (t.task.hatch) hatch(c, 'ne', tk.x, y, sw, sh, shade(col, 0.8));
      return;
    case 'deliverable':
      if (t.deliverable.shape === 'outline') return rect(c, tk.x, y, sw, sh, 'FFFFFF', col, 0.3, sh * 0.3);
      return rect(c, tk.x, y, sw, sh, tint(col, t.deliverable.tint), shade(col, 0.65), 0.12);
    case 'event':
      return rect(c, tk.x, y, sw, sh, 'FFFFFF', t.event.border, 0.15);
    case 'shade':
      return rect(c, tk.x, y, sw, sh, '000000', null, 0, 0, 0.1);
    case 'milestone':
      return markerShape(c, t.milestone.shape, tk.x + (t.milestone.shape === 'flag' ? sw * 0.25 : sw / 2), y + sh / 2, fmm * 0.85, col, shade(col, 0.6));
    case 'arrow':
      return line(c, [[tk.x, y + sh / 2], [tk.x + sw - 0.2, y + sh / 2]], col, 0.2, true);
  }
}
