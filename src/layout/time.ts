import type { Project } from '../model/types';
import { unitPrefix } from '../model/codes';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export interface HeaderCell {
  /** 0-based first column, exclusive end. */
  from: number;
  to: number;
  label: string;
  /** Shorter alternatives, tried in order when `label` does not fit. */
  alt?: string[];
  /** Index for colouring (coloured header style). */
  index: number;
}

export interface HeaderRow {
  cells: HeaderCell[];
  bold: boolean;
}

function parseStart(p: Project): { y: number; m: number } {
  const m = /^(\d{4})-(\d{1,2})/.exec(p.meta.startDate || '');
  if (!m) return { y: new Date().getFullYear(), m: 0 };
  return { y: +m[1], m: Math.max(0, Math.min(11, +m[2] - 1)) };
}

/** Months covered by period i (0-based) as absolute month numbers (y*12+m). */
function periodMonth(p: Project, i: number): number {
  const s = parseStart(p);
  const base = s.y * 12 + s.m;
  if (p.timeUnit === 'quarter') return base + i * 3;
  if (p.timeUnit === 'month') return base + i;
  return base + Math.floor((i * 7) / 30.44);
}

/** Number of periods in one project year. */
export function periodsPerYear(p: Project): number {
  return p.timeUnit === 'quarter' ? 4 : p.timeUnit === 'month' ? 12 : 52;
}

const yy = (y: number) => String(y % 100).padStart(2, '0');

/** Calendar date for the start of a week period (weeks start on the project start date). */
function weekDate(p: Project, i: number): Date {
  const s = parseStart(p);
  const d = new Date(Date.UTC(s.y, s.m, 1));
  d.setUTCDate(d.getUTCDate() + i * 7);
  return d;
}

export function buildHeader(p: Project): HeaderRow[] {
  const n = p.duration;
  const rows: HeaderRow[] = [];
  const ppy = periodsPerYear(p);

  if (p.header.top !== 'none') {
    const cells: HeaderCell[] = [];
    if (p.header.top === 'projectYear' && p.timeUnit !== 'week') {
      for (let from = 0, k = 0; from < n; from += ppy, k++) {
        const to = Math.min(n, from + ppy);
        let label = `Year ${k + 1}`;
        const a = periodMonth(p, from);
        const lastMonth = periodMonth(p, to - 1) + (p.timeUnit === 'quarter' ? 2 : 0);
        const range = `${MONTHS[a % 12]} ${yy(Math.floor(a / 12))} to ${MONTHS[lastMonth % 12]} ${yy(Math.floor(lastMonth / 12))}`;
        const alt = [label, `Y${k + 1}`];
        if (p.header.topDates) label = `${label} (${range})`;
        cells.push({ from, to, label, alt, index: k });
      }
    } else {
      // Calendar years (or months, for weekly charts).
      let start = 0;
      const key = (i: number) => (p.timeUnit === 'week' ? monthKey(weekDate(p, i)) : Math.floor(periodMonth(p, i) / 12));
      for (let i = 1; i <= n; i++) {
        if (i === n || key(i) !== key(start)) {
          const k = key(start);
          const label =
            p.timeUnit === 'week' ? `${MONTHS[k % 12]} ${Math.floor(k / 12)}` : String(k);
          const alt = p.timeUnit === 'week' ? [MONTHS[k % 12], MONTHS[k % 12][0]] : [`'${yy(k)}`];
          cells.push({ from: start, to: i, label, alt, index: cells.length });
          start = i;
        }
      }
    }
    rows.push({ cells, bold: true });
  }

  const cells: HeaderCell[] = [];
  const prefix = unitPrefix(p.timeUnit);
  for (let i = 0; i < n; i++) {
    let label = `${prefix}${i + 1}`;
    let alt = [String(i + 1)];
    if (p.header.bottom === 'calendar') {
      if (p.timeUnit === 'month') {
        const m = periodMonth(p, i) % 12;
        label = MONTHS[m];
        alt = [MONTHS[m][0]];
      } else if (p.timeUnit === 'quarter') {
        const m = periodMonth(p, i);
        label = `${MONTHS[m % 12]}–${MONTHS[(m + 2) % 12]}`;
        alt = [`${prefix}${i + 1}`, String(i + 1)];
      } else {
        const d = weekDate(p, i);
        label = `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
        alt = [String(d.getUTCDate())];
      }
    }
    cells.push({ from: i, to: i + 1, label, alt, index: i });
  }
  rows.push({ cells, bold: p.header.top === 'none' });
  return rows;
}

function monthKey(d: Date): number {
  return d.getUTCFullYear() * 12 + d.getUTCMonth();
}

/** Columns where a year (or month, for weeks) boundary falls: drawn as major gridlines. */
export function majorBoundaries(p: Project): number[] {
  const out: number[] = [];
  if (p.timeUnit === 'week') {
    for (let i = 1; i < p.duration; i++) if (monthKey(weekDate(p, i)) !== monthKey(weekDate(p, i - 1))) out.push(i);
    return out;
  }
  if (p.header.top === 'calendarYear') {
    for (let i = 1; i < p.duration; i++)
      if (Math.floor(periodMonth(p, i) / 12) !== Math.floor(periodMonth(p, i - 1) / 12)) out.push(i);
    return out;
  }
  const ppy = periodsPerYear(p);
  for (let i = ppy; i < p.duration; i += ppy) out.push(i);
  return out;
}

/** Human date range of the whole project, e.g. "1 October 2027 to 30 September 2030". */
export function projectDates(p: Project): { start: string; end: string; months: number } {
  const FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const s = parseStart(p);
  const months = p.timeUnit === 'quarter' ? p.duration * 3 : p.timeUnit === 'month' ? p.duration : Math.round((p.duration * 7) / 30.44);
  const endAbs = s.y * 12 + s.m + months - 1;
  const ey = Math.floor(endAbs / 12);
  const em = endAbs % 12;
  const lastDay = new Date(Date.UTC(ey, em + 1, 0)).getUTCDate();
  return { start: `1 ${FULL[s.m]} ${s.y}`, end: `${lastDay} ${FULL[em]} ${ey}`, months };
}

/** Calendar caption for one period: "Oct–Dec 2027", "Oct 2027", "w/c 6 Oct 2027". */
export function periodCaption(p: Project, period: number): string {
  const i = period - 1;
  if (p.timeUnit === 'week') {
    const d = weekDate(p, i);
    return `w/c ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
  }
  const m = periodMonth(p, i);
  if (p.timeUnit === 'month') return `${MONTHS[m % 12]} ${Math.floor(m / 12)}`;
  const e = m + 2;
  return `${MONTHS[m % 12]}–${MONTHS[e % 12]} ${Math.floor(e / 12)}`;
}
