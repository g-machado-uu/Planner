// PowerPoint (.pptx) export with native, editable shapes (pptxgenjs).
// Slide size = the page size chosen in Planner, so slides match the preview.

import PptxGenJS from 'pptxgenjs';
import type { Project } from '../model/types';
import { buildLayout } from '../layout/gantt-layout';
import { computeGeometry } from '../layout/geometry';
import { textWidth } from '../layout/measure';
import { computeCodes } from '../model/codes';
import { riskTable } from '../model/risk';
import { buildScenes, type Prim, type Scene } from '../render/scene';
import { textOn, tint } from '../themes/colour';
import { getRiskStyle } from '../themes/risk-styles';

const IN = (mm: number) => mm / 25.4;
const PT_PER_MM = 72 / 25.4;

export interface SlideOptions {
  gantt: boolean;
  risks: boolean;
}

function fontFace(sc: Scene) {
  return sc.font === 'serif' ? 'Times New Roman' : 'Arial';
}

function addPrim(pptx: PptxGenJS, slide: PptxGenJS.Slide, q: Prim, sc: Scene) {
  const S = pptx.ShapeType;
  const lineOpt = (stroke?: string | null, sw?: number) => (stroke ? { color: stroke, width: Math.max(0.25, (sw ?? 0.15) * PT_PER_MM) } : { type: 'none' as const });
  switch (q.t) {
    case 'rect': {
      if (q.dash) return;
      // pptxgenjs v4: rectRadius is the corner radius in inches (despite its doc comment).
      const rr = q.r ? IN(Math.min(q.r, Math.min(q.w, q.h) / 2)) : 0;
      slide.addShape(rr > 0 ? S.roundRect : S.rect, {
        x: IN(q.x),
        y: IN(q.y),
        w: IN(q.w),
        h: IN(q.h),
        fill: q.fill ? { color: q.fill, transparency: q.opacity !== undefined ? Math.round((1 - q.opacity) * 100) : 0 } : { type: 'none' },
        line: lineOpt(q.stroke, q.sw),
        rectRadius: rr || undefined,
      });
      return;
    }
    case 'ellipse':
      slide.addShape(S.ellipse, { x: IN(q.cx - q.rx), y: IN(q.cy - q.ry), w: IN(2 * q.rx), h: IN(2 * q.ry), fill: { color: q.fill }, line: lineOpt(q.stroke, q.sw) });
      return;
    case 'poly': {
      const xs = q.pts.map((p) => p[0]);
      const ys = q.pts.map((p) => p[1]);
      const x0 = Math.min(...xs);
      const y0 = Math.min(...ys);
      slide.addShape('custGeom' as PptxGenJS.SHAPE_NAME, {
        x: IN(x0),
        y: IN(y0),
        w: IN(Math.max(0.01, Math.max(...xs) - x0)),
        h: IN(Math.max(0.01, Math.max(...ys) - y0)),
        fill: { color: q.fill },
        line: lineOpt(q.stroke, q.sw),
        points: [...q.pts.map(([x, y]) => ({ x: IN(x - x0), y: IN(y - y0) })), { close: true as const }],
      });
      return;
    }
    case 'line': {
      for (let i = 1; i < q.pts.length; i++) {
        const [x1, y1] = q.pts[i - 1];
        const [x2, y2] = q.pts[i];
        if (Math.abs(x2 - x1) < 1e-6 && Math.abs(y2 - y1) < 1e-6) continue;
        const last = i === q.pts.length - 1;
        slide.addShape(S.line, {
          x: IN(Math.min(x1, x2)),
          y: IN(Math.min(y1, y2)),
          w: IN(Math.abs(x2 - x1)),
          h: IN(Math.abs(y2 - y1)),
          flipH: x2 < x1,
          flipV: y2 < y1,
          line: { color: q.stroke, width: Math.max(0.25, q.sw * PT_PER_MM), endArrowType: q.arrow && last ? 'triangle' : undefined },
        });
      }
      return;
    }
    case 'text': {
      const sizePt = q.size * PT_PER_MM;
      const w = textWidth(q.text, sizePt, !!q.bold, sc.font) * 1.08 + 1;
      const x = q.anchor === 'middle' ? q.x - w / 2 : q.anchor === 'end' ? q.x - w : q.x;
      const runs = q.runs
        ? q.runs.map((r) => ({ text: r.text, options: { bold: !!r.bold } }))
        : [{ text: q.text, options: { bold: !!q.bold } }];
      slide.addText(runs, {
        x: IN(x),
        y: IN(q.y - q.size * 0.93),
        w: IN(w),
        h: IN(q.size * 1.2),
        fontSize: Math.round(sizePt * 2) / 2,
        fontFace: fontFace(sc),
        color: q.colour,
        align: q.anchor === 'middle' ? 'center' : q.anchor === 'end' ? 'right' : 'left',
        valign: 'top',
        margin: 0,
        wrap: false,
        fit: 'none',
      });
    }
  }
}

export async function exportPptx(p: Project, opts: SlideOptions): Promise<Blob> {
  const L = buildLayout(p);
  const G = computeGeometry(p, L);
  const pptx = new PptxGenJS();
  pptx.defineLayout({ name: 'PLANNER', width: IN(G.pageW), height: IN(G.pageH) });
  pptx.layout = 'PLANNER';
  pptx.title = p.meta.title;
  pptx.author = p.meta.author;

  if (opts.gantt) {
    for (const sc of buildScenes(p, L, G)) {
      const slide = pptx.addSlide();
      for (const q of sc.prims) addPrim(pptx, slide, q, sc);
    }
  }
  if (opts.risks && p.risks.length) addRiskSlides(pptx, p, G.pageW, G.pageH);
  const buf = (await pptx.write({ outputType: 'arraybuffer' })) as ArrayBuffer;
  return new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' });
}

function addRiskSlides(pptx: PptxGenJS, p: Project, pageW: number, pageH: number) {
  const T = riskTable(p, computeCodes(p));
  const st = getRiskStyle(p.riskSettings.tableStyle);
  const m = 12;
  const w = pageW - 2 * m;
  const size = Math.min(12, p.page.fontSizePt);
  const head = T.columns.map((c) => ({
    text: c.title,
    options: { bold: true, color: st.headText, fill: st.headFill ? { color: st.headFill } : undefined, align: (c.centre ? 'center' : 'left') as 'center' | 'left' },
  }));
  const rows = T.rows.map((row, ri) =>
    row.map((cell, ci) => {
      const key = T.columns[ci].key;
      let fill = st.zebra && ri % 2 === 1 ? st.zebra : undefined;
      let color = '1A1A1A';
      if (cell.fill) {
        fill = tint(cell.fill, key === 'rating' ? st.ratingTint : st.levelTint);
        color = textOn(fill);
      }
      return { text: cell.text, options: { bold: !!cell.bold, color, fill: fill ? { color: fill } : undefined, align: (T.columns[ci].centre ? 'center' : 'left') as 'center' | 'left' } };
    }),
  );
  const slide = pptx.addSlide();
  if (p.riskSettings.caption) slide.addText(p.riskSettings.caption, { x: IN(m), y: IN(m * 0.6), w: IN(w), h: IN(10), fontSize: size + 4, bold: true, fontFace: 'Arial' });
  slide.addTable([head, ...rows], {
    x: IN(m),
    y: IN(m + 10),
    w: IN(w),
    colW: T.columns.map((c) => IN(c.frac * w)),
    fontSize: size,
    fontFace: 'Arial',
    border: { type: 'solid', pt: 0.5, color: st.ruleColour },
    valign: 'top',
    margin: 0.04,
    autoPage: true,
    autoPageRepeatHeader: true,
    autoPageHeaderRows: 1,
    autoPageSlideStartY: IN(m),
    h: IN(pageH - 2 * m - 10),
  });
}
