import { describe, expect, it } from 'vitest';
import { buildLayout } from '../src/layout/gantt-layout';
import { computeGeometry } from '../src/layout/geometry';
import { textWidth } from '../src/layout/measure';
import { arrowRoute } from '../src/layout/arrows';
import { epsrcProject, TEMPLATES } from '../src/model/templates';
import { addTask } from '../src/model/ops';
import { renderGanttSvg } from '../src/render/svg';
import { THEMES } from '../src/themes/themes';

describe('measure', () => {
  it('uses Helvetica metrics', () => {
    // "Year" in Helvetica at 10pt: (667+556+556+333)/1000 * 10pt
    expect(textWidth('Year', 10)).toBeCloseTo(2.112 * 10 * (25.4 / 72) * 1, 1);
    expect(textWidth('W', 10, true)).toBeGreaterThan(textWidth('i', 10, true));
  });
});

describe('layout', () => {
  it('lays out the EPSRC example on one landscape A4 page at 11pt', () => {
    const p = epsrcProject();
    const G = computeGeometry(p, buildLayout(p));
    expect(G.pages).toHaveLength(1);
    expect(G.fit.fits).toBe(true);
    expect(G.fit.effectiveFontPt).toBe(11);
    expect(G.fit.truncatedLabels).toEqual([]);
    expect(G.headerLabels[0][0]).toMatch(/^Year 1 \(Apr \d\d to Mar \d\d\)$/);
  });
  it('places milestones near the right edge on the left', () => {
    const p = epsrcProject();
    const L = buildLayout(p);
    const G = computeGeometry(p, L);
    const last = p.milestones.find((m) => m.period === 12)!;
    expect(G.milestoneSide.get(last.id)).toBe('left');
  });
  it('splits long plans over pages and repeats the header', () => {
    const p = epsrcProject();
    for (let i = 0; i < 40; i++) addTask(p, p.wps[1].id);
    p.page.fit = 'split';
    const G = computeGeometry(p, buildLayout(p));
    expect(G.pages.length).toBeGreaterThan(1);
    expect(G.pages.every((pg) => pg.rows.length === 0 || pg.bodyY > 0)).toBe(true);
    const all = G.pages.flatMap((pg) => pg.rows);
    expect(all).toEqual([...all].sort((a, b) => a - b));
  });
  it('never shrinks the font below the funder minimum when compressing', () => {
    const p = epsrcProject();
    for (let i = 0; i < 40; i++) addTask(p, p.wps[1].id);
    p.page.fit = 'compress';
    p.page.minFontSizePt = 10;
    const G = computeGeometry(p, buildLayout(p));
    expect(G.fit.effectiveFontPt).toBeGreaterThanOrEqual(10);
    expect(G.fit.fits).toBe(false);
    expect(G.fit.overflowRows).toBeGreaterThan(0);
  });
  it('reports a below-minimum font when scaling', () => {
    const p = epsrcProject();
    for (let i = 0; i < 40; i++) addTask(p, p.wps[1].id);
    p.page.fit = 'scale';
    const G = computeGeometry(p, buildLayout(p));
    expect(G.scale).toBeLessThan(1);
    expect(G.fit.belowMinimum).toBe(true);
  });
  it('routes arrows to end exactly at the successor', () => {
    const r = arrowRoute({ fromRow: 0, fromX: 3, fromStart: 0, fromEnd: 3, toRow: 2, toX: 3, type: 'FS', colour: '000000' }, 0, 2, 10);
    const last = r[r.length - 1];
    expect(last).toEqual({ col: 3, dmm: 0, row: 2.5 });
    // vertical then horizontal: the penultimate point is on the target row
    expect(r[r.length - 2].row).toBe(2.5);
  });
  it('never lets a bar label run outside the chart', () => {
    for (const t of TEMPLATES)
      for (const th of THEMES)
        for (const orientation of ['portrait', 'landscape'] as const) {
          const p = t.make();
          p.style.themeId = th.id;
          p.style.barLabels = 'right';
          p.page.orientation = orientation;
          const L = buildLayout(p);
          const G = computeGeometry(p, L);
          L.rows.forEach((r, ri) =>
            r.bars.forEach((b, bi) => {
              const side = G.barLabels.get(`${ri}:${bi}`);
              const w = textWidth(b.label, G.fontPt, false, th.font);
              if (side === 'right') expect(b.to * G.periodW + 1 + w).toBeLessThanOrEqual(G.chartW + 3);
              if (side === 'left') expect(b.from * G.periodW - 1 - w).toBeGreaterThanOrEqual(-3);
            }),
          );
        }
  });
  it('stacks the heading when title and author do not fit on one line', () => {
    const p = epsrcProject();
    p.page.orientation = 'portrait';
    p.meta.title = 'A very long project title that goes on and on about many important things';
    const G = computeGeometry(p, buildLayout(p));
    expect(G.heading!.stacked).toBe(true);
  });
  it('renders every template in every theme', () => {
    for (const t of TEMPLATES)
      for (const th of THEMES) {
        const p = t.make();
        p.style.themeId = th.id;
        const L = buildLayout(p);
        const svgs = renderGanttSvg(p, L, computeGeometry(p, L));
        expect(svgs.length).toBeGreaterThan(0);
        for (const s of svgs) expect(s).not.toMatch(/NaN|undefined/);
      }
  });
});
