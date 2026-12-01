// A format-neutral document table (risk register, deliverables, milestones,
// person-months). LaTeX, Word, ODT, PowerPoint, ODP and the preview all render
// this one structure, so the tables match in every format.

import { textWidth } from '../layout/measure';
import { portraitTextWidth } from '../layout/paper';
import type { Project } from './types';

export type TableId = 'risks' | 'deliverables' | 'milestones' | 'effort';

export interface DocCell {
  text: string;
  /** Background colour (hex) for colour-coded cells. */
  fill?: string;
  /** How strongly `fill` is applied: risk ratings are stronger than levels. */
  strength?: 'level' | 'rating';
  bold?: boolean;
}

export interface DocColumn {
  key: string;
  title: string;
  /** Fraction of the text width. All fractions add up to 1. */
  frac: number;
  centre: boolean;
}

export interface DocTable {
  id: TableId;
  caption: string;
  columns: DocColumn[];
  rows: DocCell[][];
  /** The last row is a totals row (bold, with a rule above it). */
  totals?: boolean;
}

export interface ColumnSpec {
  key: string;
  title: string;
  /** Share of the free width for text columns. */
  weight: number;
  /** Narrow, centred column sized to its content. */
  centre: boolean;
}

/** Narrow (centred) columns get exactly what their content needs; the text
 *  columns share the rest by weight. Tables are always set on a portrait page. */
export function sizeColumns(p: Project, cols: ColumnSpec[], rows: DocCell[][]): DocColumn[] {
  const f = p.page.fontSizePt;
  const width = portraitTextWidth(p.page);
  const pad = 2 * 1.41 + 0.8; // 2 × \tabcolsep (4pt) + rule
  const need = cols.map((c, ci) =>
    c.centre ? 1.1 * Math.max(textWidth(c.title, f, true), ...rows.map((r) => textWidth(r[ci]?.text ?? '', f, !!r[ci]?.bold))) + pad : 0,
  );
  const fixed = need.reduce((a, b) => a + b, 0);
  const wideWeight = cols.reduce((a, c) => a + (c.centre ? 0 : c.weight), 0) || 1;
  const rest = Math.max(width * 0.3, width - fixed);
  const widths = cols.map((c, ci) => (c.centre ? need[ci] : (rest * c.weight) / wideWeight));
  const sum = widths.reduce((a, b) => a + b, 0) || 1;
  return cols.map((c, ci) => ({ key: c.key, title: c.title, frac: widths[ci] / sum, centre: c.centre }));
}

/** Person-months with at most one decimal; empty for zero or missing. */
export function fmtPM(v: number | undefined): string {
  if (!v || !Number.isFinite(v)) return '';
  return Number.isInteger(v) ? String(v) : (Math.round(v * 10) / 10).toFixed(1);
}
