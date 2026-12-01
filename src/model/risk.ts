import type { Codes } from './codes';
import { sizeColumns, type DocCell, type DocTable } from './doc-table';
import type { Project, Risk, RiskBand, RiskColumn, RiskSettings } from './types';

const WORDS3 = ['Low', 'Medium', 'High'];
const WORDS5 = ['Very low', 'Low', 'Medium', 'High', 'Very high'];

export function levelWord(scale: number, n: number): string {
  const w = scale === 3 ? WORDS3 : WORDS5;
  return w[Math.max(1, Math.min(scale, Math.round(n))) - 1];
}

export function levelWords(scale: number): string[] {
  return scale === 3 ? WORDS3 : WORDS5;
}

export const score = (r: { likelihood: number; impact: number }) => r.likelihood * r.impact;

export function bandFor(s: RiskSettings, value: number): RiskBand {
  const sorted = [...s.bands].sort((a, b) => a.min - b.min);
  let out = sorted[0];
  for (const b of sorted) if (value >= b.min) out = b;
  return out;
}

/** Colour of a single likelihood/impact level (as if both axes had that level). */
export function levelBand(s: RiskSettings, level: number): RiskBand {
  return bandFor(s, level * level);
}

export function wpsText(p: Project, r: Risk, codes: Codes): string {
  if (r.wpText?.trim()) return r.wpText.trim();
  const list = r.wpIds.map((id) => codes.wp.get(id) || p.wps.find((w) => w.id === id)?.title || '').filter(Boolean);
  return list.length ? list.join(', ') : 'All';
}

export const RISK_COLUMNS: { key: RiskColumn; title: string; short: string; weight: number; centre: boolean }[] = [
  { key: 'code', title: 'ID', short: 'ID', weight: 0.055, centre: true },
  { key: 'description', title: 'Risk', short: 'Risk', weight: 0.27, centre: false },
  { key: 'category', title: 'Category', short: 'Cat.', weight: 0.1, centre: false },
  { key: 'wps', title: 'WPs', short: 'WPs', weight: 0.085, centre: true },
  { key: 'likelihood', title: 'Likelihood', short: 'L', weight: 0.12, centre: true },
  { key: 'impact', title: 'Impact', short: 'I', weight: 0.11, centre: true },
  { key: 'rating', title: 'Rating', short: 'Rating', weight: 0.1, centre: true },
  { key: 'mitigation', title: 'Mitigation', short: 'Mitigation', weight: 0.36, centre: false },
  { key: 'owner', title: 'Owner', short: 'Owner', weight: 0.09, centre: false },
  { key: 'residual', title: 'Residual', short: 'Resid.', weight: 0.09, centre: true },
];

/** @deprecated use DocCell */
export type RiskCell = DocCell;
export type RiskTable = DocTable;

/** Format-neutral risk table, shared by LaTeX, DOCX, ODT, PPTX and ODP exporters. */
export function riskTable(p: Project, codes: Codes): DocTable {
  const s = p.riskSettings;
  const cols = RISK_COLUMNS.filter((c) => s.columns.includes(c.key));
  const lvl = (n: number) => (s.levelsAsWords ? levelWord(s.scale, n) : String(n));
  const rows = p.risks.map((r) =>
    cols.map((c): DocCell => {
      switch (c.key) {
        case 'code':
          return { text: codes.risk.get(r.id) ?? '', bold: true };
        case 'description':
          return { text: r.description };
        case 'category':
          return { text: r.category ?? '' };
        case 'wps':
          return { text: wpsText(p, r, codes) };
        case 'likelihood':
          return { text: lvl(r.likelihood), fill: s.colourCells ? levelBand(s, r.likelihood).colour : undefined, strength: 'level' };
        case 'impact':
          return { text: lvl(r.impact), fill: s.colourCells ? levelBand(s, r.impact).colour : undefined, strength: 'level' };
        case 'rating': {
          const b = bandFor(s, score(r));
          return { text: s.levelsAsWords ? b.label : `${score(r)} ${b.label}`, fill: s.colourCells ? b.colour : undefined, strength: 'rating', bold: true };
        }
        case 'mitigation':
          return { text: r.mitigation };
        case 'owner':
          return { text: r.owner ?? '' };
        case 'residual': {
          if (!r.residualLikelihood || !r.residualImpact) return { text: '' };
          const b = bandFor(s, r.residualLikelihood * r.residualImpact);
          return { text: b.label, fill: s.colourCells ? b.colour : undefined, strength: 'level' };
        }
      }
    }),
  );
  return { id: 'risks', caption: s.caption, columns: sizeColumns(p, cols, rows), rows };
}

/** Risk IDs per matrix cell: matrix[likelihood-1][impact-1]. */
export function riskMatrix(p: Project, codes: Codes): string[][][] {
  const n = p.riskSettings.scale;
  const m: string[][][] = Array.from({ length: n }, () => Array.from({ length: n }, () => [] as string[]));
  for (const r of p.risks) {
    const l = Math.max(1, Math.min(n, r.likelihood));
    const i = Math.max(1, Math.min(n, r.impact));
    m[l - 1][i - 1].push(codes.risk.get(r.id) ?? '');
  }
  return m;
}
