// The tables funders ask for besides the Gantt chart: deliverables,
// milestones and person-months per work package (plus the risk register,
// built in risk.ts). All return a format-neutral DocTable.

import { computeCodes, type Codes } from './codes';
import { fmtPM, sizeColumns, type ColumnSpec, type DocCell, type DocTable, type TableId } from './doc-table';
import { riskTable } from './risk';
import type { DeliverableType, Id, Project } from './types';

export type { DocCell, DocColumn, DocTable, TableId } from './doc-table';

export const TABLES: { id: TableId; name: string; short: string }[] = [
  { id: 'risks', name: 'Risk register', short: 'Risks' },
  { id: 'deliverables', name: 'Deliverables', short: 'Deliverables' },
  { id: 'milestones', name: 'Milestones', short: 'Milestones' },
  { id: 'effort', name: 'Person-months', short: 'Person-months' },
];

export const DELIVERABLE_TYPES: Record<DeliverableType, string> = {
  report: 'Report',
  software: 'Software',
  dataset: 'Dataset',
  publication: 'Publication',
  prototype: 'Prototype',
  other: 'Other',
};

/** Due date as funders write it: "M12" (months, also for quarters) or "W12". */
export function dueLabel(p: Project, period: number): string {
  if (p.timeUnit === 'week') return `W${period}`;
  return `M${p.timeUnit === 'quarter' ? period * 3 : period}`;
}

function wpOfDeliverable(p: Project, d: Project['deliverables'][number]): Id | null {
  const t = d.taskId ? p.tasks.find((x) => x.id === d.taskId) : undefined;
  return t?.wpId ?? d.wpId ?? null;
}

const wpLabel = (p: Project, codes: Codes, id: Id | null) => {
  if (!id) return '';
  const w = p.wps.find((x) => x.id === id);
  if (!w) return '';
  return codes.wp.get(id) || w.shortTitle || w.title;
};

export function deliverableTable(p: Project, codes: Codes = computeCodes(p)): DocTable {
  const list = [...p.deliverables].sort((a, b) => a.period - b.period || (codes.deliverable.get(a.id) ?? '').localeCompare(codes.deliverable.get(b.id) ?? '', 'en', { numeric: true }));
  const cols: ColumnSpec[] = [
    { key: 'code', title: 'No.', weight: 0, centre: true },
    { key: 'title', title: 'Deliverable', weight: 1, centre: false },
    { key: 'wp', title: 'WP', weight: 0, centre: true },
    { key: 'lead', title: 'Lead', weight: 0.28, centre: false },
    { key: 'type', title: 'Type', weight: 0.26, centre: false },
    { key: 'diss', title: 'Diss.', weight: 0, centre: true },
    { key: 'due', title: 'Due', weight: 0, centre: true },
  ];
  const rows = list.map((d): DocCell[] => {
    const wp = wpOfDeliverable(p, d);
    const t = d.taskId ? p.tasks.find((x) => x.id === d.taskId) : undefined;
    const lead = d.lead || t?.lead || p.wps.find((w) => w.id === wp)?.lead || '';
    return [
      { text: codes.deliverable.get(d.id) ?? '', bold: true },
      { text: d.title },
      { text: wpLabel(p, codes, wp) },
      { text: lead },
      { text: DELIVERABLE_TYPES[d.type] ?? 'Other' },
      { text: d.dissemination ?? '' },
      { text: dueLabel(p, d.period) },
    ];
  });
  return { id: 'deliverables', caption: p.tables.deliverables.caption, columns: sizeColumns(p, cols, rows), rows };
}

export function milestoneTable(p: Project, codes: Codes = computeCodes(p)): DocTable {
  const complete = p.mode === 'complete';
  const list = [...p.milestones].sort((a, b) => a.period - b.period);
  const cols: ColumnSpec[] = [
    ...(complete ? [{ key: 'code', title: 'No.', weight: 0, centre: true }] : []),
    { key: 'title', title: complete ? 'Milestone' : 'Milestone or deadline', weight: 0.8, centre: false },
    { key: 'wp', title: complete ? 'WP' : 'Phase', weight: complete ? 0 : 0.3, centre: complete },
    { key: 'due', title: 'Due', weight: 0, centre: true },
    { key: 'verification', title: 'Means of verification', weight: 1, centre: false },
  ];
  const rows = list.map((m): DocCell[] => [
    ...(complete ? [{ text: codes.milestone.get(m.id) ?? '', bold: true }] : []),
    { text: m.title + (m.gate ? ' (go/no-go)' : '') },
    { text: wpLabel(p, codes, m.wpId) || (complete ? 'All' : '') },
    { text: dueLabel(p, m.period) },
    { text: m.verification ?? '' },
  ]);
  return { id: 'milestones', caption: p.tables.milestones.caption, columns: sizeColumns(p, cols, rows), rows };
}

/** Effort of one WP for one partner, or its total. */
export function wpEffort(p: Project, wp: Project['wps'][number], partnerId?: Id): number {
  if (partnerId) return wp.effort?.[partnerId] ?? 0;
  if (p.partners.length) return p.partners.reduce((a, pt) => a + (wp.effort?.[pt.id] ?? 0), 0);
  return wp.personMonths ?? 0;
}

export function effortTable(p: Project, codes: Codes = computeCodes(p)): DocTable {
  const partners = p.partners;
  const cols: ColumnSpec[] = [
    { key: 'code', title: 'WP', weight: 0, centre: true },
    { key: 'title', title: 'Work package', weight: 1, centre: false },
    ...(partners.length
      ? partners.map((pt) => ({ key: `p:${pt.id}`, title: pt.short || pt.name || '?', weight: 0, centre: true }))
      : [{ key: 'lead', title: 'Lead', weight: 0.35, centre: false }]),
    { key: 'total', title: 'Total', weight: 0, centre: true },
  ];
  const rows: DocCell[][] = p.wps.map((w) => [
    { text: codes.wp.get(w.id) ?? '', bold: true },
    { text: w.shortTitle || w.title },
    ...(partners.length ? partners.map((pt) => ({ text: fmtPM(wpEffort(p, w, pt.id)) })) : [{ text: w.lead ?? '' }]),
    { text: fmtPM(wpEffort(p, w)), bold: true },
  ]);
  const grand = p.wps.reduce((a, w) => a + wpEffort(p, w), 0);
  rows.push([
    { text: '', bold: true },
    { text: 'Total', bold: true },
    ...(partners.length ? partners.map((pt) => ({ text: fmtPM(p.wps.reduce((a, w) => a + wpEffort(p, w, pt.id), 0)), bold: true })) : [{ text: '' }]),
    { text: fmtPM(grand) || '0', bold: true },
  ]);
  return { id: 'effort', caption: p.tables.effort.caption, columns: sizeColumns(p, cols, rows), rows, totals: true };
}

/** Does this project have content for the table? */
export function hasTable(p: Project, id: TableId): boolean {
  switch (id) {
    case 'risks':
      return p.risks.length > 0;
    case 'deliverables':
      return p.mode === 'complete' && p.deliverables.length > 0;
    case 'milestones':
      return p.milestones.length > 0;
    case 'effort':
      return p.mode === 'complete' && p.wps.length > 0 && p.wps.some((w) => wpEffort(p, w) > 0);
  }
}

export function docTable(p: Project, id: TableId, codes: Codes = computeCodes(p)): DocTable {
  switch (id) {
    case 'risks':
      return riskTable(p, codes);
    case 'deliverables':
      return deliverableTable(p, codes);
    case 'milestones':
      return milestoneTable(p, codes);
    case 'effort':
      return effortTable(p, codes);
  }
}
