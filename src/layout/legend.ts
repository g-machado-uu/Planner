import { periodLabel } from '../model/codes';
import type { Project } from '../model/types';
import type { GanttLayout } from './gantt-layout';
import { taskSpan } from '../model/spans';

export type SwatchKind = 'wp' | 'task' | 'deliverable' | 'milestone' | 'event' | 'arrow' | 'shade';

export interface LegendItem {
  swatch?: { kind: SwatchKind; colour: string };
  /** Bold lead-in, e.g. "MS1" or "WP". */
  code?: string;
  text: string;
}

/** Each paragraph starts on a new line in every output format. */
export type LegendParagraph = LegendItem[];

const UNIT_PLURAL = { quarter: 'quarters', month: 'months', week: 'weeks' } as const;

export function buildLegend(p: Project, L: GanttLayout): LegendParagraph[] {
  const lg = p.legend;
  if (!lg.show) return [];
  const out: LegendParagraph[] = [];
  const complete = p.mode === 'complete';
  const c0 = L.rows.find((r) => r.kind === 'wp')?.colour ?? L.palette[0];
  const has = (k: string) => L.rows.some((r) => r.markers.some((m) => m.kind === k));
  const unit = UNIT_PLURAL[p.timeUnit];

  if (lg.elements) {
    const items: LegendItem[] = [];
    if (L.rows.some((r) => r.kind === 'wp'))
      items.push({ swatch: { kind: 'wp', colour: c0 }, code: complete ? 'WP' : '', text: complete ? 'work package.' : 'phase.' });
    if (L.rows.some((r) => r.kind === 'task'))
      items.push({ swatch: { kind: 'task', colour: c0 }, code: complete ? 'T' : '', text: `task, ${unit} worked.` });
    if (has('deliverable'))
      items.push({ swatch: { kind: 'deliverable', colour: c0 }, code: 'D', text: 'deliverable, due at end of period.' });
    if (has('milestone')) {
      const mc = L.theme.milestone.colour ?? c0;
      items.push({ swatch: { kind: 'milestone', colour: mc }, code: complete ? 'MS' : '', text: complete ? 'milestone.' : 'milestone or deadline.' });
    }
    if (has('event')) items.push({ swatch: { kind: 'event', colour: '737373' }, text: 'meeting or event.' });
    if (L.arrows.length) items.push({ swatch: { kind: 'arrow', colour: L.theme.arrow.colour ?? '595959' }, text: 'depends on.' });
    if (L.shades.length) items.push({ swatch: { kind: 'shade', colour: 'BFBFBF' }, text: [...new Set(L.shades.map((s) => s.label))].join(', ') + '.' });
    if (items.length) out.push(items);
  }

  if (lg.milestones && p.milestones.length && p.style.milestonePlacement === 'inline') {
    const ms = [...p.milestones].sort((a, b) => a.period - b.period);
    out.push(
      ms.map((m) => ({
        code: L.codes.milestone.get(m.id) ?? '',
        text: `${periodLabel(p, m.period)} ${m.title}${m.title.endsWith('.') ? '' : '.'}`,
      })),
    );
  }

  if (lg.deliverables && complete && p.deliverables.length) {
    const ds = [...p.deliverables].sort((a, b) => a.period - b.period);
    out.push(
      ds.map((d) => ({
        code: L.codes.deliverable.get(d.id) ?? '',
        text: `${d.title}${d.title.endsWith('.') ? '' : '.'}`,
      })),
    );
  }

  const misc: LegendItem[] = [];
  if (lg.events) {
    const seen = new Set<string>();
    for (const e of p.events) {
      if (!e.title || seen.has(e.label)) continue;
      seen.add(e.label);
      misc.push({ code: e.label, text: e.title + (e.title.endsWith('.') ? '' : '.') });
    }
  }
  if (lg.abbreviations)
    for (const a of p.abbreviations) if (a.code) misc.push({ code: a.code, text: a.meaning + (a.meaning.endsWith('.') ? '' : '.') });
  if (misc.length) out.push(misc);

  if (lg.note.trim()) out.push([{ text: lg.note.trim() }]);
  return out;
}

/** Plain-text milestone table rows; handy for exporters that want a list. */
export function milestoneList(p: Project, L: GanttLayout) {
  return [...p.milestones]
    .sort((a, b) => a.period - b.period)
    .map((m) => ({ code: L.codes.milestone.get(m.id) ?? '', period: periodLabel(p, m.period), title: m.title }));
}

export function deliverableList(p: Project, L: GanttLayout) {
  return [...p.deliverables]
    .sort((a, b) => a.period - b.period)
    .map((d) => {
      const t = d.taskId ? p.tasks.find((x) => x.id === d.taskId) : undefined;
      return {
        code: L.codes.deliverable.get(d.id) ?? '',
        period: periodLabel(p, d.period),
        title: d.title,
        task: t ? L.codes.task.get(t.id) ?? '' : '',
        span: t ? taskSpan(t) : null,
      };
    });
}
