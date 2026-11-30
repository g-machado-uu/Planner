import type { LArrow } from './gantt-layout';

/** A route point: a column boundary plus a small millimetre offset, and a
 *  vertical position in row units (row i centre = i + 0.5) relative to the
 *  page body. Keeping x relative to columns lets TikZ reproduce the route
 *  even when its column width differs from the preview. */
export interface RoutePoint {
  col: number;
  dmm: number;
  row: number;
}

/** Elbow route for a dependency arrow, drawn *behind* the bars, so a route
 *  may start inside the predecessor bar and appear to drop from its edge.
 *  `localFrom`/`localTo` are row indices on the current page. The final
 *  segment is horizontal and ends exactly at the successor's edge. */
export function arrowRoute(a: LArrow, localFrom: number, localTo: number, periodW: number, gapMm = 1.6): RoutePoint[] {
  const y1 = localFrom + 0.5;
  const y2 = localTo + 0.5;
  const entry = a.type === 'FF' ? -1 : 1; // +1: approach the successor from the left
  const end: RoutePoint = { col: a.toX, dmm: 0, row: y2 };
  const mm = (q: { col: number; dmm: number }) => q.col * periodW + q.dmm;
  const approach = { col: a.toX, dmm: -entry * gapMm };
  const xv = mm(approach);
  const s = a.fromStart * periodW;
  const e = a.fromEnd * periodW;
  const exitX = a.fromX * periodW;
  const down = (q: { col: number; dmm: number }, from?: RoutePoint): RoutePoint[] => [
    ...(from ? [from] : []),
    { ...q, row: y1 },
    { ...q, row: y2 },
    end,
  ];
  const start: RoutePoint = { col: a.fromX, dmm: 0, row: y1 };

  if (entry === 1) {
    if (xv >= exitX - 1e-6 && a.type !== 'SS') {
      // Room to the right of the predecessor: classic elbow from its end.
      const near = { col: a.fromX, dmm: gapMm };
      return down(mm(near) <= xv ? near : approach, start);
    }
    if (xv >= s + 0.3) {
      // Drop from inside the predecessor bar (hidden behind it).
      const inside = { col: a.fromEnd, dmm: -0.3 };
      return down(xv <= mm(inside) ? approach : inside);
    }
  } else {
    if (xv <= e + 1e-6 && xv >= s + 0.3) return down(approach);
    if (xv > e) return down(approach, start);
  }
  // Successor starts before the predecessor: hook around between the rows.
  const ymid = y2 - Math.sign(y2 - y1) * 0.5;
  const out = { col: Math.max(a.fromEnd, a.fromX), dmm: gapMm };
  return [start, { ...out, row: y1 }, { ...out, row: ymid }, { ...approach, row: ymid }, { ...approach, row: y2 }, end];
}
