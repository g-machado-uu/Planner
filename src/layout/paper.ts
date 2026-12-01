// Paper sizes in millimetres (portrait). Every exporter asks this module for
// the page size, so a new size only needs adding here.

import type { PageSettings, PaperId } from '../model/types';

export interface PaperInfo {
  id: Exclude<PaperId, 'custom'>;
  name: string;
  w: number;
  h: number;
}

export const PAPERS: PaperInfo[] = [
  { id: 'a4', name: 'A4', w: 210, h: 297 },
  { id: 'letter', name: 'US Letter', w: 215.9, h: 279.4 },
  { id: 'a3', name: 'A3', w: 297, h: 420 },
  { id: 'a5', name: 'A5', w: 148, h: 210 },
  { id: 'b5', name: 'B5', w: 176, h: 250 },
  { id: 'legal', name: 'US Legal', w: 215.9, h: 355.6 },
  { id: 'tabloid', name: 'Tabloid (11 × 17 in)', w: 279.4, h: 431.8 },
];

/** Smallest and largest custom side (mm). */
export const CUSTOM_MIN = 50;
export const CUSTOM_MAX = 1200;

const clampSide = (v: number, fallback: number) => (Number.isFinite(v) && v > 0 ? Math.min(CUSTOM_MAX, Math.max(CUSTOM_MIN, v)) : fallback);

/** Portrait paper size (w ≤ h) for the page settings. */
export function paperSize(page: Pick<PageSettings, 'paper' | 'custom'>): { w: number; h: number } {
  if (page.paper === 'custom') {
    const a = clampSide(page.custom?.w, 210);
    const b = clampSide(page.custom?.h, 297);
    return { w: Math.min(a, b), h: Math.max(a, b) };
  }
  const p = PAPERS.find((x) => x.id === page.paper) ?? PAPERS[0];
  return { w: p.w, h: p.h };
}

/** Page size in the chosen orientation. */
export function pageSize(page: Pick<PageSettings, 'paper' | 'custom' | 'orientation'>): { w: number; h: number } {
  const s = paperSize(page);
  return page.orientation === 'landscape' ? { w: s.h, h: s.w } : s;
}

/** Text block width (mm) of a portrait page: used by tables, which are always portrait. */
export function portraitTextWidth(page: PageSettings): number {
  return paperSize(page).w - page.margins.left - page.margins.right;
}

/** Short human description, e.g. "A4 landscape" or "Custom 200 × 300 mm portrait". */
export function pageLabel(page: PageSettings): string {
  const s = paperSize(page);
  const name = page.paper === 'custom' ? `Custom ${Math.round(s.w)} × ${Math.round(s.h)} mm` : (PAPERS.find((x) => x.id === page.paper)?.name ?? 'A4');
  return `${name} ${page.orientation}`;
}
