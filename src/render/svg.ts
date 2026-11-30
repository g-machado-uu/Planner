// Scene → SVG string. Used for the live preview, SVG/PNG export and the
// "picture" option of DOCX/ODT. Units are millimetres (viewBox = page size).

import type { Project } from '../model/types';
import type { GanttLayout } from '../layout/gantt-layout';
import type { Geometry } from '../layout/geometry';
import { FONT_STACK } from '../themes/themes';
import { buildScenes, type Prim, type Scene, type SceneOptions } from './scene';
import { PT_TO_MM, textWidth } from '../layout/measure';

export function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

const n2 = (v: number) => (Math.round(v * 100) / 100).toString();
const c = (h: string) => `#${h}`;

export type SvgOptions = SceneOptions;

/** One SVG string per page. */
export function renderGanttSvg(p: Project, L: GanttLayout, G: Geometry, opts: SvgOptions = {}): string[] {
  return buildScenes(p, L, G, opts).map(sceneToSvg);
}

export function sceneToSvg(sc: Scene): string {
  const o: string[] = [];
  o.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n2(sc.w)} ${n2(sc.h)}" width="${n2(sc.w)}mm" height="${n2(sc.h)}mm" font-family="${esc(FONT_STACK[sc.font])}">`,
  );
  // Arrow heads: one marker per colour (context-stroke is not universally supported).
  const colours = new Set(sc.prims.filter((q) => q.t === 'line' && q.arrow).map((q) => (q as { stroke: string }).stroke));
  const size = n2(sc.fontMm * 0.45);
  o.push('<defs>');
  for (const col of colours)
    o.push(`<marker id="ah${col}" viewBox="0 0 6 6" refX="5.6" refY="3" markerWidth="${size}" markerHeight="${size}" markerUnits="userSpaceOnUse" orient="auto"><path d="M0,0 L6,3 L0,6 z" fill="${c(col)}"/></marker>`);
  o.push('</defs>');
  o.push(`<rect width="100%" height="100%" fill="#fff"/>`);
  for (const q of sc.prims) o.push(prim(q, sc));
  o.push('</svg>');
  return o.join('');
}

function strokeAttr(stroke: string | null | undefined, sw = 0.15) {
  return stroke ? ` stroke="${c(stroke)}" stroke-width="${n2(sw)}"` : '';
}

function prim(q: Prim, sc: Scene): string {
  switch (q.t) {
    case 'rect': {
      const fill = q.fill ? c(q.fill) : 'none';
      const op = q.opacity !== undefined ? ` fill-opacity="${q.opacity}"` : '';
      const r = q.r ? ` rx="${n2(q.r)}"` : '';
      const dash = q.dash ? ' stroke-dasharray="1.5 1.5"' : '';
      return `<rect x="${n2(q.x)}" y="${n2(q.y)}" width="${n2(q.w)}" height="${n2(q.h)}"${r} fill="${fill}"${op}${strokeAttr(q.stroke, q.sw)}${dash}/>`;
    }
    case 'poly':
      return `<polygon points="${q.pts.map(([x, y]) => `${n2(x)},${n2(y)}`).join(' ')}" fill="${c(q.fill)}"${strokeAttr(q.stroke, q.sw)}/>`;
    case 'ellipse':
      return `<ellipse cx="${n2(q.cx)}" cy="${n2(q.cy)}" rx="${n2(q.rx)}" ry="${n2(q.ry)}" fill="${c(q.fill)}"${strokeAttr(q.stroke, q.sw)}/>`;
    case 'line':
      return `<polyline points="${q.pts.map(([x, y]) => `${n2(x)},${n2(y)}`).join(' ')}" fill="none" stroke="${c(q.stroke)}" stroke-width="${n2(q.sw)}" stroke-linejoin="round"${q.arrow ? ` marker-end="url(#ah${q.stroke})"` : ''}/>`;
    case 'text': {
      // Resolve centred/right-aligned text to a start x ourselves: several
      // SVG importers (OnlyOffice, some Word versions) ignore text-anchor.
      let x0 = q.x;
      if (q.anchor !== 'start') {
        const pt = q.size / PT_TO_MM;
        const w = q.runs ? q.runs.reduce((a, r) => a + textWidth(r.text, pt, !!r.bold, sc.font), 0) : textWidth(q.text, pt, !!q.bold, sc.font);
        x0 = q.anchor === 'middle' ? q.x - w / 2 : q.x - w;
      }
      const body = q.runs
        ? q.runs.map((r) => `<tspan${r.bold ? ' font-weight="bold"' : ''}>${esc(r.text)}</tspan>`).join('')
        : esc(q.text);
      return `<text x="${n2(x0)}" y="${n2(q.y)}" font-size="${n2(q.size)}" fill="${c(q.colour)}"${q.bold ? ' font-weight="bold"' : ''} xml:space="preserve">${body}</text>`;
    }
  }
}
