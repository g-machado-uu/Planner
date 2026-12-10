// LaTeX (TikZ) export of the Gantt chart. Reads the same layout/geometry as
// the SVG preview; column widths are recomputed by TeX from \linewidth so the
// chart always fills the text block while text stays at the document size.

import type { Project } from '../../model/types';
import type { GanttLayout, LBar, LMarker, LRow } from '../../layout/gantt-layout';
import type { GeoPage, Geometry } from '../../layout/geometry';
import { arrowRoute, type RoutePoint } from '../../layout/arrows';
import { buildLegend, type LegendItem } from '../../layout/legend';
import { PT_TO_MM, textWidth } from '../../layout/measure';
import { normHex, shade, textOn, tint } from '../../themes/colour';
import { hatchFor, HATCH_GAP, HATCH_WIDTH, milestoneAnchor, tileGap, type Hatch, type Theme } from '../../themes/themes';
import { barLabelGap } from '../../layout/geometry';
import { num, tex } from './escape';

export interface LatexOptions {
  /** Folder the files live in, relative to the main .tex file. */
  folder: string;
  legend: 'below' | 'separate' | 'none';
  font: 'document' | 'sans' | 'serif';
  /** 'document': inherit \normalsize; 'chart': use the font size set in Planner. */
  fontSize: 'document' | 'chart';
  heading: boolean;
}

export const defaultLatexOptions = (): LatexOptions => ({
  folder: 'planner',
  legend: 'below',
  font: 'document',
  fontSize: 'document',
  heading: true,
});

/** Collects colours used by the chart and names them for \definecolor. */
export class ColourBook {
  private names = new Map<string, string>();
  private notes = new Map<string, string>();
  private fixed: [string, string, string][] = [];
  use(hex: string, note = ''): string {
    const h = normHex(hex);
    let n = this.names.get(h);
    if (!n) {
      n = `planner${String.fromCharCode(65 + (this.names.size % 26))}${this.names.size >= 26 ? Math.floor(this.names.size / 26) : ''}`;
      this.names.set(h, n);
      if (note) this.notes.set(h, note);
    }
    return n;
  }
  named(name: string, hex: string, note = '') {
    this.fixed.push([name, normHex(hex), note]);
    return name;
  }
  definitions(): string {
    const out: string[] = [];
    for (const [name, h, note] of this.fixed) out.push(`\\definecolor{${name}}{HTML}{${h}}${note ? ` % ${note}` : ''}`);
    for (const [h, name] of this.names) out.push(`\\definecolor{${name}}{HTML}{${h}}${this.notes.get(h) ? ` % ${this.notes.get(h)}` : ''}`);
    return out.join('\n');
  }
}

const pct = (v: number) => Math.round(v * 100);
/** xcolor expression for a tint of colour `name`. */
const tintExpr = (name: string, amount: number) => (amount >= 0.999 ? name : `${name}!${pct(amount)}`);

/** The part of planner.sty that styles the Gantt chart. */
export function ganttStyDefs(t: Theme, G: Geometry, book: ColourBook): string {
  const rf = G.rowFactor;
  const em = (v: number) => `${num(v)}em`;
  const radius = (shape: string, hFrac: number) =>
    shape === 'pill' ? `, rounded corners=${em((rf * hFrac) / 2)}` : shape === 'rounded' ? `, rounded corners=${em(rf * hFrac * 0.28)}` : '';
  const hd = t.header;
  book.named('plannerHeaderFill', hd.fill, 'header cells');
  book.named('plannerHeaderText', hd.text);
  book.named('plannerHeaderBorder', hd.border);
  book.named('plannerGridH', t.grid.h ?? 'FFFFFF', 'horizontal grid');
  book.named('plannerGridV', t.grid.v ?? 'FFFFFF', 'vertical grid');
  book.named('plannerGridMajor', t.grid.vMajor ?? 'FFFFFF', 'year boundaries');
  book.named('plannerBorder', t.grid.border ?? 'FFFFFF', 'chart frame');
  book.named('plannerGroupRule', t.grid.groupRule ?? 'FFFFFF');
  book.named('plannerZebra', t.grid.zebra ?? 'FFFFFF');
  book.named('plannerTrack', t.task.track ?? 'FFFFFF');
  book.named('plannerEventFill', t.event.fill);
  book.named('plannerEventBorder', t.event.border);
  book.named('plannerArrow', t.arrow.colour ?? '595959', 'dependency arrows');
  if (t.milestone.colour) book.named('plannerMS', t.milestone.colour, 'milestones');
  const taskBorder = t.task.border ? ', draw=#1!65!black, line width=.4pt' : '';
  const wpBorder = t.wp.shape === 'rect' || t.wp.shape === 'rounded' ? ', draw=#1!65!black, line width=.4pt' : '';
  const dshape = t.deliverable.shape === 'circle' ? 'pill' : t.deliverable.shape === 'square' ? 'rounded' : 'rect';
  const hatchDefs = t.task.hatch
    ? `\\usetikzlibrary{patterns.meta}
% Hatch patterns, one per work package (monochrome printing).
\\tikzset{
${(Object.entries(HATCH_TIKZ) as [Hatch, string][]).map(([k, v]) => `  planner hatch ${k}/.style={pattern={${v}}, pattern color=#1},`).join('\n')}
}
\\newcommand\\plannerhatchswatch[1]{\\tikz[baseline=-.1em]{\\path[planner task=#1, rounded corners=0pt] (0,0) rectangle (1.5em,.62em); \\path[planner hatch ne=#1!80!black] (0,0) rectangle (1.5em,.62em);}}
`
    : '';
  return `% ---------------------------------------------------------------- Gantt --
\\newlength\\plannerlabelwidth
\\newlength\\plannerextrawidth
\\newlength\\plannerx
\\newlength\\planneryunit
\\newlength\\plannerwidth
% \\plannersetup{label column}{extra columns}{periods}{row height}{scale}
% Column width = (\\linewidth / scale - label - extras) / periods.
\\newcommand\\plannersetup[5]{%
  \\setlength\\plannerlabelwidth{#1}%
  \\setlength\\plannerextrawidth{#2}%
  \\setlength\\planneryunit{#4}%
  \\pgfmathsetlength\\plannerwidth{\\linewidth/#5}%
  \\pgfmathsetlength\\plannerx{(\\plannerwidth-\\plannerlabelwidth-\\plannerextrawidth)/#3}%
  \\pgfmathsetmacro\\plannerLx{-(\\plannerlabelwidth+\\plannerextrawidth)/\\plannerx}%
}
\\tikzset{
  planner/.style={line join=round, font=\\plannerfont},
  planner header/.style={fill=plannerHeaderFill, draw=plannerHeaderBorder, line width=.5pt},
  planner header text/.style={inner sep=0pt, text=plannerHeaderText, font=\\plannerfont${hd.bold ? '\\bfseries' : ''}},
  planner hgrid/.style={draw=plannerGridH, line width=.4pt},
  planner vgrid/.style={draw=plannerGridV, line width=.4pt},
  planner vmajor/.style={draw=plannerGridMajor, line width=.6pt},
  planner border/.style={draw=plannerBorder, line width=.6pt},
  planner group rule/.style={draw=plannerGroupRule, line width=.7pt},
  planner zebra/.style={fill=plannerZebra},
  planner label/.style={anchor=west, inner sep=0pt, font=\\plannerfont},
  planner wp/.style={fill=${tintExpr('#1', t.wp.tint)}${wpBorder}${radius(t.wp.shape, t.wp.height)}},
  planner task/.style={fill=${tintExpr('#1', t.task.tint)}${taskBorder}${radius(t.task.shape, t.task.height)}},
  planner track/.style={fill=plannerTrack${radius('pill', t.task.height)}},
  planner deliverable/.style={fill=${tintExpr('#1', t.deliverable.tint)}, draw=#1!65!black, line width=.4pt${radius(dshape, t.task.height)}},
  planner event/.style={fill=plannerEventFill, draw=plannerEventBorder, line width=.4pt${radius(dshape, t.task.height)}},
  planner cell text/.style={inner sep=0pt, font=\\plannerfont\\bfseries},
  planner milestone/.style={fill=#1, draw=#1!60!black, line width=.4pt},
  planner ms label/.style={inner sep=0pt, text=#1, font=\\plannerfont${t.milestone.labelBold ? '\\bfseries' : ''}},
  planner arrow/.style={draw=plannerArrow, line width=${num(t.arrow.width)}pt, -{Stealth[length=3.2pt, width=2.8pt]}},
  planner shade/.style={fill=black, fill opacity=.07},
}
% Legend swatches: \\plannerswatch{<tikz style>}, \\plannermsswatch{<colour>}
\\newcommand\\plannerswatch[1]{\\tikz[baseline=-.1em]\\path[#1, rounded corners=0pt] (0,0) rectangle (1.5em,.62em);}
\\newcommand\\plannermsswatch[1]{\\tikz[baseline=-.1em]{\\path (0,0) rectangle (1.5em,.62em); \\filldraw[planner milestone=#1] (${t.milestone.shape === 'flag' ? '.4em' : '.75em'},.31em) ${diamondPath(t.milestone.shape, 0.42)};}}
\\newcommand\\plannerarrowswatch{\\tikz[baseline=-.1em]\\draw[planner arrow] (0,.31em) -- (1.5em,.31em);}
\\newcommand\\plannerdumbbellswatch[1]{\\tikz[baseline=-.1em]{\\draw[#1, line width=.18em] (.25em,.31em) -- (1.25em,.31em); \\filldraw[fill=#1, draw=white, line width=.4pt] (.25em,.31em) circle[radius=.25em] (1.25em,.31em) circle[radius=.25em];}}
\\newcommand\\plannertilesswatch[1]{\\tikz[baseline=-.1em]\\path[#1, rounded corners=.1em] (0,0) rectangle (.7em,.62em) (.8em,0) rectangle (1.5em,.62em);}
${hatchDefs}`;
}

const L_ = (angle: number) => `Lines[angle=${angle}, distance=${HATCH_GAP}mm, line width=${HATCH_WIDTH}mm]`;
const H_ = (angle: number) => `Hatch[angle=${angle}, distance=${HATCH_GAP}mm, line width=${HATCH_WIDTH}mm]`;
/** patterns.meta equivalents of the scene's hatch kinds. */
const HATCH_TIKZ: Record<Hatch, string> = { ne: L_(45), h: L_(0), nw: L_(-45), v: L_(90), cross: H_(0), diag: H_(45) };

/** Relative TikZ path for a milestone marker of half-height `h` em. */
function diamondPath(shape: string, h: number): string {
  const e = (v: number) => `${num(v)}em`;
  switch (shape) {
    case 'square':
      return `+(-${e(h * 0.85)},-${e(h * 0.85)}) rectangle +(${e(h * 0.85)},${e(h * 0.85)})`;
    case 'circle':
      return `circle[radius=${e(h * 0.9)}]`;
    case 'triangle':
      return `+(0,${e(h)}) -- +(${e(h)},-${e(h)}) -- +(-${e(h)},-${e(h)}) -- cycle`;
    case 'flag':
      return `+(0,-${e(h)}) -- +(0,${e(h)}) -- +(${e(h * 1.4)},${e(h * 0.45)}) -- +(0,-${e(h * 0.1)}) -- cycle`;
    case 'star':
      return (
        Array.from({ length: 10 }, (_, i) => {
          const a = -Math.PI / 2 + (i * Math.PI) / 5;
          const r = i % 2 ? h * 0.45 : h;
          return `+(${e(r * Math.cos(a))},${e(-r * Math.sin(a))})`;
        }).join(' -- ') + ' -- cycle'
      );
    default:
      return `+(0,${e(h)}) -- +(${e(h * 0.75)},0) -- +(0,-${e(h)}) -- +(-${e(h * 0.75)},0) -- cycle`;
  }
}

interface Ctx {
  p: Project;
  L: GanttLayout;
  G: Geometry;
  t: Theme;
  book: ColourBook;
  out: string[];
  H: number; // header rows
}

const pt = (x: number, y: number, dmm = 0) => (dmm ? `([xshift=${num(dmm, 2)}mm]${num(x)},${num(-y)})` : `(${num(x)},${num(-y)})`);

/** The \input-able chart file (without legend if opts.legend !== 'below'). */
export function ganttTex(p: Project, L: GanttLayout, G: Geometry, book: ColourBook, opts: LatexOptions): string {
  const t = L.theme;
  const fmm = G.fontPt * PT_TO_MM;
  const emOf = (mm: number) => num(mm / fmm);
  const out: string[] = [];
  const land = p.page.orientation === 'landscape';
  out.push(`% Gantt chart generated by Planner: ${tex(p.meta.title).replace(/\n/g, ' ')}`);
  out.push(`% Include with \\input{${opts.folder}/gantt}; needs \\usepackage{${opts.folder}/planner} in the preamble.`);
  out.push(`% Re-export from Planner after changes; edits made here will be overwritten.`);
  if (land) out.push('\\begin{landscape}');
  out.push('\\begingroup');
  if (opts.fontSize === 'chart') out.push(`\\fontsize{${num(G.fontPt, 1)}}{${num(G.fontPt * 1.2, 1)}}\\selectfont`);
  out.push('\\plannerfont');
  out.push('\\setlength{\\parindent}{0pt}');

  G.pages.forEach((pg, i) => {
    if (i > 0) out.push('\\clearpage');
    if (pg.heading && G.heading && opts.heading) {
      const h = G.heading;
      const sep = h.stacked ? '\\\\' : '\\hfill';
      out.push(`{\\bfseries ${tex(h.left)}}${h.right ? `${sep}{\\bfseries ${tex(h.right)}}` : ''}\\\\[1pt]`);
      out.push(tex(h.second).replace(/(Duration|Start|End):/g, '\\textbf{$1:}') + '\\par\\vspace{.4em}');
    }
    if (pg.rows.length) {
      out.push(
        `\\plannersetup{${emOf(G.labelW)}em}{${emOf(G.extras.reduce((s, e) => s + e.w, 0))}em}{${L.n}}{${num(G.rowFactor)}em}{${num(G.scale)}}%`,
      );
      if (G.scale < 0.999) out.push(`\\scalebox{${num(G.scale)}}{%`);
      out.push('\\begin{tikzpicture}[planner, x=\\plannerx, y=\\planneryunit]');
      const ctx: Ctx = { p, L, G, t, book, out, H: L.header.length };
      out.push(`\\useasboundingbox (\\plannerLx,0) rectangle ${pt(L.n, ctx.H + pg.rows.length)};`);
      header(ctx);
      body(ctx, pg);
      out.push('\\end{tikzpicture}' + (G.scale < 0.999 ? '}' : '') + '\\par');
    }
    if (pg.legend && opts.legend === 'below') out.push(legendTex(p, L, book));
  });
  out.push('\\endgroup');
  if (land) out.push('\\end{landscape}');
  return out.join('\n') + '\n';
}

function header(ctx: Ctx) {
  const { L, G, t, out, book } = ctx;
  const hs = t.header;
  out.push('% header');
  L.header.forEach((row, ri) => {
    const isTop = ri === 0 && L.header.length > 1;
    row.cells.forEach((cell, ci) => {
      const label = G.headerLabels[ri][ci];
      let fillOpt = '';
      let textOpt = '';
      if (hs.style === 'coloured') {
        if (isTop || L.header.length === 1) {
          const col = L.palette[cell.index % L.palette.length];
          fillOpt = `, fill=${book.use(col)}`;
          if (textOn(col) === 'FFFFFF') textOpt = ', text=white';
        } else {
          const per = Math.max(1, L.header[0].cells[0].to - L.header[0].cells[0].from);
          fillOpt = `, fill=${book.use(L.palette[Math.floor(cell.from / per) % L.palette.length])}!25`;
        }
      }
      if (hs.style !== 'plain') out.push(`\\draw[planner header${fillOpt}] ${pt(cell.from, ri)} rectangle ${pt(cell.to, ri + 1)};`);
      if (label) {
        const bold = row.bold && !hs.bold ? ', font=\\plannerfont\\bfseries' : '';
        const room = `\\dimexpr${num(G.headerRoom[ri][ci])}\\plannerx-.8mm\\relax`;
        out.push(`\\node[planner header text${textOpt}${bold}] at ${pt((cell.from + cell.to) / 2, ri + 0.5)} {\\plannerfitbox{${room}}{${tex(label)}}};`);
      }
    });
  });
  if (hs.style === 'plain') out.push(`\\draw[draw=plannerHeaderBorder, line width=.6pt] ${pt(0, L.header.length)} -- ${pt(L.n, L.header.length)};`);
  // Extra column titles.
  let x = G.labelW;
  const fmm = G.fontPt * PT_TO_MM;
  for (const e of G.extras) {
    out.push(`\\node[planner header text] at ([xshift=${num((x + e.w / 2) / fmm)}em]\\plannerLx,${num(-(L.header.length - 0.5))}) {${e.title}};`);
    x += e.w;
  }
}

function body(ctx: Ctx, pg: GeoPage) {
  const { L, G, t, out, H, book } = ctx;
  const rows = pg.rows.map((i) => L.rows[i]);
  const R = rows.length;
  const fmm = G.fontPt * PT_TO_MM;
  const em = (mm: number) => `${num(mm / fmm)}em`;
  const yc = (k: number) => H + k + 0.5;
  const colour = (hex: string) => book.use(hex);

  out.push('% background');
  if (t.grid.lanes) {
    for (let k = 0; k < R; ) {
      const g = rows[k].groupId;
      let e = k + 1;
      while (e < R && g && rows[e].groupId === g && !rows[e].groupStart) e++;
      if (g) out.push(`\\fill[${colour(rows[k].colour)}!13, rounded corners=1.4mm] ([yshift=-.35mm]\\plannerLx,${num(-(H + k))}) rectangle ([yshift=.35mm]${num(L.n)},${num(-(H + e))});`);
      k = e;
    }
  }
  rows.forEach((r, k) => {
    if (t.grid.zebra && k % 2 === 1) out.push(`\\fill[planner zebra] (\\plannerLx,${num(-(H + k))}) rectangle ${pt(L.n, H + k + 1)};`);
    if (r.kind === 'wp' && t.wp.labelStyle === 'banner')
      out.push(`\\fill[${colour(r.colour)}] (\\plannerLx,${num(-(H + k))}) rectangle ([xshift=${em(G.labelW)}]\\plannerLx,${num(-(H + k + 1))});`);
  });
  for (const s of L.shades) out.push(`\\fill[planner shade] ${pt(s.from, H)} rectangle ${pt(s.to, H + R)};`);
  if (t.grid.h) for (let k = 1; k < R; k++) out.push(`\\draw[planner hgrid] ${pt(0, H + k)} -- ${pt(L.n, H + k)};`);
  if (t.grid.v) for (let i = 1; i < L.n; i++) if (!L.majors.includes(i)) out.push(`\\draw[planner vgrid] ${pt(i, H)} -- ${pt(i, H + R)};`);
  if (t.grid.vMajor) for (const i of L.majors) out.push(`\\draw[planner vmajor] ${pt(i, H)} -- ${pt(i, H + R)};`);
  if (t.grid.groupRule)
    rows.forEach((r, k) => {
      if (k > 0 && r.groupStart) out.push(`\\draw[planner group rule] (\\plannerLx,${num(-(H + k))}) -- ${pt(L.n, H + k)};`);
    });
  if (t.grid.border) out.push(`\\draw[planner border] ${pt(0, H)} rectangle ${pt(L.n, H + R)};`);
  if (t.wp.stripe)
    rows.forEach((r, k) => {
      if (r.groupId) out.push(`\\fill[${colour(r.colour)}] (\\plannerLx,${num(-(H + k))}) rectangle ([xshift=1.6mm]\\plannerLx,${num(-(H + k + 1))});`);
    });

  out.push('% labels');
  rows.forEach((r, k) => {
    const lab = G.labels[pg.rows[k]];
    const x0 = (t.wp.stripe ? 1.6 : 0) + 1.2 + lab.indent;
    const banner = r.kind === 'wp' && t.wp.labelStyle === 'banner';
    const textCol = banner ? (textOn(r.colour) === 'FFFFFF' ? ', text=white' : '') : r.kind === 'wp' && t.wp.labelStyle === 'coloured' ? `, text=${colour(r.colour)}!80!black` : '';
    const code = lab.code ? (lab.codeBold ? `\\textbf{${tex(lab.code)}}~~` : `${tex(lab.code)}~~`) : '';
    const title = lab.titleBold ? `\\textbf{${tex(lab.title)}}` : tex(lab.title);
    const room = `\\dimexpr\\plannerlabelwidth-${num(x0 + 1.2, 2)}mm\\relax`;
    out.push(`\\node[planner label${textCol}] at ([xshift=${num(x0, 2)}mm]\\plannerLx,${num(-yc(k))}) {\\plannerfitbox{${room}}{${code}${title}}};`);
    let ex = G.labelW;
    for (const e of G.extras) {
      const v = r.extra[e.key] ?? '';
      if (v) out.push(`\\node[inner sep=0pt${r.bold ? ', font=\\plannerfont\\bfseries' : ''}] at ([xshift=${em(ex + e.w / 2)}]\\plannerLx,${num(-yc(k))}) {${tex(v)}};`);
      ex += e.w;
    }
  });

  if (t.task.track) {
    out.push('% tracks');
    const g = tileGap(G.periodW) / 2;
    rows.forEach((r, k) => {
      const h = r.kind === 'wp' ? t.wp.height : t.task.height;
      if (t.task.shape === 'tiles') {
        const rc = num(Math.min(G.rowH * h * 0.22, 1), 2);
        for (let i = 0; i < L.n; i++)
          out.push(`\\fill[plannerTrack, rounded corners=${rc}mm] ${pt(i, yc(k) - h / 2, g)} rectangle ${pt(i + 1, yc(k) + h / 2, -g)};`);
      } else if (r.kind === 'task' || r.kind === 'wp') out.push(`\\fill[planner track] ${pt(0, yc(k) - h / 2)} rectangle ${pt(L.n, yc(k) + h / 2)};`);
    });
  }

  const local = new Map(pg.rows.map((ri, k) => [ri, k]));
  const arrows = L.arrows.filter((a) => local.has(a.fromRow) && local.has(a.toRow));
  if (arrows.length) {
    out.push('% dependencies');
    for (const a of arrows) {
      const route = arrowRoute(a, local.get(a.fromRow)!, local.get(a.toRow)!, G.periodW);
      const draw = t.arrow.colour ? '' : `, draw=${colour(a.colour)}`;
      out.push(`\\draw[planner arrow${draw}] ${route.map((q: RoutePoint) => pt(q.col, H + q.row, q.dmm)).join(' -- ')};`);
    }
  }

  out.push('% bars and markers');
  rows.forEach((r, k) => r.bars.forEach((b, bi) => bar(ctx, r, b, yc(k), `${pg.rows[k]}:${bi}`)));
  rows.forEach((r, k) => {
    for (const m of r.markers) marker(ctx, r, m, yc(k));
  });
}

function bar(ctx: Ctx, r: LRow, b: LBar, y: number, key: string) {
  const { G, t, out, book } = ctx;
  const isWp = b.kind === 'wp';
  const h = isWp ? t.wp.height : t.task.height;
  const col = book.use(r.colour);
  const shape = isWp ? t.wp.shape : t.task.shape;
  const fill = tintExpr(col, isWp ? t.wp.tint : t.task.tint);
  if (shape === 'summary' || shape === 'thin') {
    out.push(`\\fill[${fill}] ${pt(b.from, y - h / 2)} rectangle ${pt(b.to, y + h / 2)};`);
    if (shape === 'summary') {
      const pk = `${num(G.rowFactor * h * 0.9)}em`;
      out.push(`\\fill[${fill}] ${pt(b.from, y + h / 2)} -- ++(0,-${pk}) -- ++(${pk},${pk}) -- cycle;`);
      out.push(`\\fill[${fill}] ${pt(b.to, y + h / 2)} -- ++(0,-${pk}) -- ++(-${pk},${pk}) -- cycle;`);
    }
  } else if (shape === 'tiles') {
    const g = tileGap(G.periodW) / 2;
    const rc = num(Math.min(G.rowH * h * 0.22, 1), 2);
    for (let i = b.from; i < b.to; i++)
      out.push(`\\path[planner ${isWp ? 'wp' : 'task'}=${col}, rounded corners=${rc}mm] ${pt(i, y - h / 2, g)} rectangle ${pt(i + 1, y + h / 2, -g)};`);
  } else if (shape === 'dumbbell') {
    const hm = G.rowH * h;
    out.push(`\\draw[${fill}, line width=${num(Math.max(0.35, hm * 0.26), 2)}mm] ${pt(b.from, y)} -- ${pt(b.to, y)};`);
    out.push(`\\filldraw[fill=${fill}, draw=white, line width=.9pt] ${pt(b.from, y)} circle[radius=${num(hm * 0.36, 2)}mm] ${pt(b.to, y)} circle[radius=${num(hm * 0.36, 2)}mm];`);
  } else {
    out.push(`\\draw[planner ${isWp ? 'wp' : 'task'}=${col}] ${pt(b.from, y - h / 2)} rectangle ${pt(b.to, y + h / 2)};`);
    const hk = !isWp && shape === 'rect' ? hatchFor(t, r.pattern) : null;
    if (hk) out.push(`\\path[planner hatch ${hk}=${col}!80!black] ${pt(b.from, y - h / 2, 0.1)} rectangle ${pt(b.to, y + h / 2, -0.1)};`);
  }
  const side = G.barLabels.get(key);
  const gap = barLabelGap(t, b.kind, G.rowH);
  if (side === 'right') out.push(`\\node[planner label, text=black!75] at ${pt(b.to, y, gap)} {${tex(b.label)}};`);
  else if (side === 'left') out.push(`\\node[planner label, anchor=east, text=black!75] at ${pt(b.from, y, -gap)} {${tex(b.label)}};`);
  else if (side === 'inside') {
    const f = tint(r.colour, isWp ? t.wp.tint : t.task.tint);
    out.push(`\\node[planner label${textOn(f) === 'FFFFFF' ? ', text=white' : ''}] at ${pt(b.from, y, 1)} {${tex(b.label)}};`);
  }
}

function marker(ctx: Ctx, r: LRow, m: LMarker, y: number) {
  const { G, t, out, book, L } = ctx;
  if (m.kind === 'milestone') {
    const a = milestoneAnchor(t, m.to, G.rowH, L.n);
    const sEm = G.rowFactor * t.milestone.size;
    const col = t.milestone.colour ? 'plannerMS' : book.use(m.colour);
    out.push(`\\filldraw[planner milestone=${col}${t.milestone.shape === 'flag' ? ', line width=.7pt' : ''}] ${pt(a.col, y, a.dx)} ${diamondPath(t.milestone.shape, sEm / 2)};`);
    const side = G.milestoneSide.get(m.id) ?? 'right';
    const labCol = t.milestone.colour ? 'plannerMS' : `${col}!75!black`;
    if (side === 'right') out.push(`\\node[planner ms label=${labCol}, anchor=west] at ${pt(a.col, y, a.dx + a.right + 0.8)} {${tex(m.label)}};`);
    else out.push(`\\node[planner ms label=${labCol}, anchor=east] at ${pt(a.col, y, a.dx - a.left - 0.8)} {${tex(m.label)}};`);
    return;
  }
  let h = t.task.height;
  const col = book.use(m.colour);
  const outline = t.deliverable.shape === 'outline' && m.kind !== 'event';
  let dl = 0.05;
  let extra = '';
  if (t.task.shape === 'tiles') {
    dl = tileGap(G.periodW) / 2;
    extra = `, rounded corners=${num(Math.min(G.rowH * h * 0.22, 1), 2)}mm`;
  }
  let style = m.kind === 'event' ? 'planner event' : `planner deliverable=${col}`;
  if (outline) {
    h *= 0.86;
    dl += 0.35;
    style = `fill=white, draw=${col}, line width=.85pt`;
    extra = `, rounded corners=${num(G.rowH * h * 0.3, 2)}mm`;
  }
  out.push(`\\draw[${style}${extra}] ${pt(m.from, y - h / 2, dl)} rectangle ${pt(m.to, y + h / 2, -dl)};`);
  const fill = m.kind === 'event' ? t.event.fill : outline ? 'FFFFFF' : tint(m.colour, t.deliverable.tint);
  const w = (m.to - m.from) * G.periodW - 2 * dl;
  const tw = textWidth(m.label, G.fontPt, true, t.font);
  const scale = tw > w - 0.6 ? Math.max(0.6, (w - 0.6) / tw) : 1;
  const textCol = outline ? `, text=${col}!80!black` : textOn(fill) === 'FFFFFF' ? ', text=white' : '';
  out.push(`\\node[planner cell text${textCol}${scale < 1 ? `, scale=${num(scale, 2)}` : ''}] at ${pt((m.from + m.to) / 2, y)} {${tex(m.label)}};`);
}

function legendItem(it: LegendItem, book: ColourBook, t: Theme): string {
  let sw = '';
  if (it.swatch) {
    const k = it.swatch.kind;
    const col = book.use(it.swatch.colour);
    if (k === 'wp') sw = `\\plannerswatch{planner wp=${col}}`;
    else if (k === 'task')
      sw =
        t.task.hatch
          ? `\\plannerhatchswatch{${col}}`
          : t.task.shape === 'dumbbell'
          ? `\\plannerdumbbellswatch{${col}}`
          : t.task.shape === 'tiles'
            ? `\\plannertilesswatch{planner task=${col}}`
            : `\\plannerswatch{planner task=${col}}`;
    else if (k === 'deliverable')
      sw = t.deliverable.shape === 'outline' ? `\\plannerswatch{fill=white, draw=${col}, line width=.85pt}` : `\\plannerswatch{planner deliverable=${col}}`;
    else if (k === 'event') sw = `\\plannerswatch{planner event}`;
    else if (k === 'shade') sw = `\\plannerswatch{fill=black!12}`;
    else if (k === 'milestone') sw = `\\plannermsswatch{${t.milestone.colour ? 'plannerMS' : col}}`;
    else if (k === 'arrow') sw = `\\plannerarrowswatch`;
    sw += '~';
  }
  const code = it.code ? `\\textbf{${tex(it.code)}} ` : '';
  return `${sw}${code}${tex(it.text)}`;
}

/** Legend as running text (one paragraph per group). */
export function legendTex(p: Project, L: GanttLayout, book: ColourBook): string {
  const paras = buildLegend(p, L);
  if (!paras.length) return '';
  const out: string[] = ['% legend', '\\par\\vspace{.35em}', '{\\raggedright\\noindent\\textcolor{black!45}{\\rule{\\linewidth}{.4pt}}\\par\\vspace{.15em}'];
  for (const para of paras) out.push('\\noindent ' + para.map((it) => legendItem(it, book, L.theme)).join('\\quad\n') + '\\par');
  out.push('}');
  return out.join('\n');
}
