// Interactive targets on a rendered page: where each bar, milestone,
// deliverable and event sits, in millimetres on the page (margins and scale
// included). The preview lays transparent handles over the SVG with these,
// so dragging uses exactly the geometry the renderers draw with.

import type { Id, Project } from '../model/types';
import { milestoneAnchor } from '../themes/themes';
import type { GanttLayout } from './gantt-layout';
import type { Geometry } from './geometry';

export type TargetKind = 'task' | 'wp' | 'milestone' | 'deliverable' | 'event';

export interface HitTarget {
  key: string;
  kind: TargetKind;
  id: Id;
  /** Task segment index (kind 'task'). */
  seg?: number;
  /** Layout row index. */
  row: number;
  /** Box on the page in mm. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Bars can be lengthened or shortened at either end. */
  resizable: boolean;
  label: string;
}

export interface RowBand {
  row: number;
  /** Ids drawn on the row (WP id, task ids, milestone id). */
  ids: Id[];
  groupId: Id | null;
  y: number;
  h: number;
}

export interface PageTargets {
  targets: HitTarget[];
  rows: RowBand[];
  /** Chart area on the page (mm), for converting pointer x to periods. */
  chartX: number;
  chartW: number;
  periodW: number;
}

export function pageTargets(p: Project, L: GanttLayout, G: Geometry, pageIndex: number): PageTargets {
  const pg = G.pages[pageIndex];
  const s = G.scale;
  const ox = G.margins.left;
  const oy = G.margins.top;
  const X = (x: number) => ox + x * s;
  const Y = (y: number) => oy + y * s;
  const targets: HitTarget[] = [];
  const rows: RowBand[] = [];
  const t = L.theme;
  const pw = G.periodW;
  pg?.rows.forEach((ri, k) => {
    const r = L.rows[ri];
    const top = pg.bodyY + k * G.rowH;
    const rowIds = r.kind === 'wp' || r.kind === 'milestone' ? (r.id ? [r.id] : []) : r.ids;
    rows.push({ row: ri, ids: rowIds, groupId: r.groupId, y: Y(top), h: G.rowH * s });
    r.bars.forEach((b, bi) => {
      const wp = b.owner.kind === 'wp' ? p.wps.find((w) => w.id === b.owner.id) : undefined;
      targets.push({
        key: `${ri}:b${bi}`,
        kind: b.owner.kind,
        id: b.owner.id,
        seg: b.owner.kind === 'task' ? b.owner.seg : undefined,
        row: ri,
        x: X(G.chartX + b.from * pw),
        y: Y(top + G.rowH * 0.1),
        w: (b.to - b.from) * pw * s,
        h: G.rowH * 0.8 * s,
        resizable: b.owner.kind === 'task' || !!wp?.span,
        label: [r.kind === 'wp' ? r.code : '', b.label].filter(Boolean).join(' '),
      });
    });
    r.markers.forEach((m, mi) => {
      if (m.kind === 'milestone') {
        const a = milestoneAnchor(t, m.to, G.rowH, L.n);
        const xc = G.chartX + a.col * pw + a.dx;
        const w = Math.max(a.left + a.right, 3);
        targets.push({ key: `${ri}:m${mi}`, kind: 'milestone', id: m.id, row: ri, x: X(xc - w / 2), y: Y(top), w: w * s, h: G.rowH * s, resizable: false, label: m.label || 'milestone' });
        return;
      }
      targets.push({
        key: `${ri}:m${mi}`,
        kind: m.kind === 'deliverable' ? 'deliverable' : 'event',
        id: m.id,
        row: ri,
        x: X(G.chartX + m.from * pw),
        y: Y(top + G.rowH * 0.12),
        w: (m.to - m.from) * pw * s,
        h: G.rowH * 0.76 * s,
        resizable: false,
        label: m.label,
      });
    });
  });
  return { targets, rows, chartX: X(G.chartX), chartW: G.chartW * s, periodW: pw * s };
}
