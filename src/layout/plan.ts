// The one entry point for "lay out this project's chart": builds the layout
// and page geometry, applying the fit strategy. Every renderer and exporter
// calls this, so the preview and the exports always agree.

import type { Project } from '../model/types';
import { buildLayout, mergeCandidates, type GanttLayout } from './gantt-layout';
import { computeGeometry, type Geometry } from './geometry';

export interface Chart {
  L: GanttLayout;
  G: Geometry;
}

export function planChart(p: Project): Chart {
  if (p.page.fit !== 'merge') {
    const L = buildLayout(p);
    return { L, G: computeGeometry(p, L) };
  }
  // 1. Share rows between tasks that follow each other, as few as needed.
  const max = mergeCandidates(p).length;
  let L = buildLayout(p);
  let G = computeGeometry(p, L, { fit: 'none' });
  let k = 0;
  while (!G.fit.fits && k < max) {
    k++;
    L = buildLayout(p, { merge: k });
    G = computeGeometry(p, L, { fit: 'none' });
  }
  // 2. Still too long: tighten rows and reduce the font as usual.
  if (!G.fit.fits) G = computeGeometry(p, L, { fit: 'compress' });
  const shared = L.rows.filter((r) => r.ids.length > 1).length;
  if (shared) G.fit.messages.unshift(`${shared} pair${shared === 1 ? '' : 's'} of tasks share a row (for example ${L.rows.find((r) => r.ids.length > 1)!.code}).`);
  return { L, G };
}
