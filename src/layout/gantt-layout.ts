// Logical Gantt layout: which rows exist, and what sits on each row, in
// column units (0 = project start, n = project end). No millimetres here;
// see geometry.ts for page placement.

import { computeCodes, periodLabel, type Codes } from '../model/codes';
import { taskSpan, wpSpan } from '../model/spans';
import type { DepType, Id, Project } from '../model/types';
import { getPalette } from '../themes/palettes';
import { getTheme, type Theme } from '../themes/themes';
import { normHex, toGrey } from '../themes/colour';
import { buildHeader, majorBoundaries, type HeaderRow } from './time';

export type RowKind = 'wp' | 'task' | 'milestone' | 'misc';

/** The model object a bar was drawn from (used to drag bars in the preview). */
export type BarOwner = { kind: 'task'; id: Id; seg: number } | { kind: 'wp'; id: Id };

export interface LBar {
  from: number; // column boundary (0-based)
  to: number;
  kind: 'wp' | 'task';
  /** Text for bar labels (right of / inside the bar). */
  label: string;
  owner: BarOwner;
}

export type MarkerKind = 'deliverable' | 'event' | 'event-filled' | 'milestone';

export interface LMarker {
  kind: MarkerKind;
  /** Cell markers occupy [from, to); milestones sit on the boundary `to`. */
  from: number;
  to: number;
  label: string;
  colour: string;
  /** Milestone label goes to the left when near the right edge (resolved in geometry). */
  id: Id;
}

export interface LRow {
  kind: RowKind;
  id: Id | null;
  groupId: Id | null;
  /** First row of a WP group: page splits prefer to break here. */
  groupStart: boolean;
  colour: string;
  code: string;
  title: string;
  bold: boolean;
  extra: Partial<Record<'lead' | 'start' | 'end' | 'duration', string>>;
  bars: LBar[];
  markers: LMarker[];
  /** Position of the row's group, for hatch patterns (monochrome theme). */
  pattern: number;
  /** Tasks drawn on this row (two when rows are merged, "T1.3/T1.4"). */
  ids: Id[];
}

export interface LayoutOptions {
  /** Number of task pairs to put on a shared row ('merge' fit strategy). */
  merge?: number;
}

export interface LArrow {
  fromRow: number;
  fromX: number;
  /** Predecessor bar extent, so the route can drop from inside the bar. */
  fromStart: number;
  fromEnd: number;
  toRow: number;
  toX: number;
  type: DepType;
  colour: string;
}

export interface LShade {
  from: number;
  to: number;
  label: string;
}

export interface GanttLayout {
  n: number;
  header: HeaderRow[];
  majors: number[];
  rows: LRow[];
  arrows: LArrow[];
  shades: LShade[];
  theme: Theme;
  palette: string[];
  codes: Codes;
}

export function wpColour(p: Project, index: number, explicit?: string): string {
  const pal = getPalette(p.style.paletteId).colours;
  const col = explicit ? normHex(explicit) : pal[index % pal.length];
  return getTheme(p.style.themeId).greyscale ? toGrey(col) : col;
}

/** Pairs of tasks that can share a row: neighbours in the same group that do
 *  not overlap in time. Sorted best first (widest gap between them). Returns
 *  the second task of each pair. */
export function mergeCandidates(p: Project): { first: Id; second: Id; gap: number }[] {
  const out: { first: Id; second: Id; gap: number; order: number }[] = [];
  const groups = new Map<Id | null, Project['tasks']>();
  const known = new Set(p.wps.map((w) => w.id));
  for (const t of p.tasks) {
    const g = t.wpId && known.has(t.wpId) ? t.wpId : null;
    groups.set(g, [...(groups.get(g) ?? []), t]);
  }
  let order = 0;
  for (const list of groups.values())
    for (let i = 1; i < list.length; i++) {
      const a = taskSpan(list[i - 1]);
      const b = taskSpan(list[i]);
      if (a.end < b.start) out.push({ first: list[i - 1].id, second: list[i].id, gap: b.start - a.end, order: order++ });
    }
  return out.sort((x, y) => y.gap - x.gap || x.order - y.order);
}

/** Ids of the second task in each of the first `k` non-overlapping pairs. */
function mergePairs(p: Project, k: number): Set<Id> {
  const out = new Set<Id>();
  if (k <= 0) return out;
  const used = new Set<Id>();
  for (const c of mergeCandidates(p)) {
    if (out.size >= k) break;
    if (used.has(c.first) || used.has(c.second)) continue;
    used.add(c.first);
    used.add(c.second);
    out.add(c.second);
  }
  return out;
}

export function buildLayout(p: Project, opts: LayoutOptions = {}): GanttLayout {
  const theme = getTheme(p.style.themeId);
  const palette = getPalette(p.style.paletteId).colours;
  const codes = computeCodes(p);
  const complete = p.mode === 'complete';
  const short = p.page.useShortTitles;
  const name = (o: { title: string; shortTitle?: string }) => (short && o.shortTitle ? o.shortTitle : o.title);
  const rows: LRow[] = [];
  const rowOf = new Map<Id, number>(); // task/milestone id -> row index
  const xOf = new Map<Id, { start: number; end: number }>(); // column boundaries
  const inline = p.style.milestonePlacement === 'inline';
  const unitShort = p.timeUnit === 'quarter' ? 'q' : p.timeUnit === 'month' ? 'm' : 'w';

  const extra = (start: number, end: number, lead?: string) => ({
    lead: lead ?? '',
    start: periodLabel(p, start),
    end: periodLabel(p, end),
    duration: `${end - start + 1}${unitShort}`,
  });

  const placedMilestones = new Set<Id>();
  const placedEvents = new Set<Id>();
  const placedDeliverables = new Set<Id>();

  const milestoneMarker = (m: Project['milestones'][number], colour: string): LMarker => ({
    kind: 'milestone',
    from: m.period,
    to: m.period,
    label: codes.milestone.get(m.id) ?? '',
    colour: theme.milestone.colour ?? colour,
    id: m.id,
  });

  const eventMarkers = (filter: (e: Project['events'][number]) => boolean, colour: string): LMarker[] =>
    p.events.filter(filter).map((e) => {
      placedEvents.add(e.id);
      return {
        kind: e.style === 'filled' ? 'event-filled' : 'event',
        from: e.period - 1,
        to: e.period,
        label: e.label,
        colour,
        id: e.id,
      };
    });

  const deliverableMarkers = (filter: (d: Project['deliverables'][number]) => boolean, colour: string): LMarker[] =>
    complete
      ? p.deliverables.filter(filter).map((d) => {
          placedDeliverables.add(d.id);
          return { kind: 'deliverable', from: d.period - 1, to: d.period, label: codes.deliverable.get(d.id) ?? '', colour, id: d.id };
        })
      : [];

  const merged = mergePairs(p, opts.merge ?? 0);
  const taskBars = (t: Project['tasks'][number]): LBar[] =>
    t.segments
      .map((seg, i) => ({ seg, i }))
      .filter(({ seg }) => seg.end >= seg.start)
      .map(({ seg, i }) => ({ from: seg.start - 1, to: seg.end, kind: 'task' as const, label: name(t), owner: { kind: 'task' as const, id: t.id, seg: i } }));

  const pushTaskRows = (list: Project['tasks'], groupId: Id | null, colour: string, pattern: number, groupStartFirst: boolean) => {
    let first = groupStartFirst;
    for (const t of list) {
      const span = taskSpan(t);
      const code = codes.task.get(t.id) ?? '';
      xOf.set(t.id, { start: span.start - 1, end: span.end });
      const prev = rows[rows.length - 1];
      if (merged.has(t.id) && prev?.kind === 'task' && prev.ids.length === 1) {
        // Second task of a merged pair: share the previous row.
        rowOf.set(t.id, rows.length - 1);
        const a = p.tasks.find((x) => x.id === prev.ids[0])!;
        const sa = taskSpan(a);
        prev.ids.push(t.id);
        prev.code = [prev.code, code].filter(Boolean).join('/');
        prev.title = `${name(a)} / ${name(t)}`;
        prev.extra = extra(sa.start, span.end, [a.lead, t.lead].filter(Boolean).join('/') || undefined);
        prev.bars.push(...taskBars(t));
        prev.markers.push(...deliverableMarkers((d) => d.taskId === t.id, colour), ...eventMarkers((e) => e.taskId === t.id, colour));
        continue;
      }
      rowOf.set(t.id, rows.length);
      rows.push({
        kind: 'task',
        id: t.id,
        groupId,
        groupStart: first,
        colour,
        code,
        title: name(t),
        bold: false,
        extra: extra(span.start, span.end, t.lead),
        bars: taskBars(t),
        markers: [
          ...deliverableMarkers((d) => d.taskId === t.id, colour),
          ...eventMarkers((e) => e.taskId === t.id, colour),
        ],
        pattern,
        ids: [t.id],
      });
      first = false;
    }
  };

  const pushMilestoneRows = (list: Project['milestones'], colour: string, groupId: Id | null, pattern: number) => {
    for (const m of list) {
      placedMilestones.add(m.id);
      rowOf.set(m.id, rows.length);
      xOf.set(m.id, { start: m.period, end: m.period });
      rows.push({
        kind: 'milestone',
        id: m.id,
        groupId,
        groupStart: false,
        colour,
        code: codes.milestone.get(m.id) ?? '',
        title: name(m),
        bold: false,
        extra: extra(m.period, m.period),
        bars: [],
        markers: [milestoneMarker(m, colour)],
        pattern,
        ids: [],
      });
    }
  };

  p.wps.forEach((wp, wi) => {
    const colour = wpColour(p, wi, wp.colour);
    const span = wpSpan(p, wp);
    const ms = p.milestones.filter((m) => m.wpId === wp.id);
    const code = codes.wp.get(wp.id) ?? '';
    const wpRow: LRow = {
      kind: 'wp',
      id: wp.id,
      groupId: wp.id,
      groupStart: true,
      colour,
      code: [code, wp.objective].filter(Boolean).join(' '),
      title: name(wp),
      bold: true,
      extra: span ? extra(span.start, span.end, wp.lead) : { lead: wp.lead ?? '' },
      bars: span ? [{ from: span.start - 1, to: span.end, kind: 'wp', label: name(wp), owner: { kind: 'wp', id: wp.id } }] : [],
      markers: [
        ...eventMarkers((e) => !e.taskId && e.wpId === wp.id, colour),
        ...deliverableMarkers((d) => !d.taskId && d.wpId === wp.id, colour),
      ],
      pattern: wi,
      ids: [],
    };
    if (inline) {
      for (const m of ms) {
        placedMilestones.add(m.id);
        rowOf.set(m.id, rows.length);
        xOf.set(m.id, { start: m.period, end: m.period });
        wpRow.markers.push(milestoneMarker(m, colour));
      }
    }
    rows.push(wpRow);
    pushTaskRows(
      p.tasks.filter((t) => t.wpId === wp.id),
      wp.id,
      colour,
      wi,
      false,
    );
    if (!inline) pushMilestoneRows(ms, colour, wp.id, wi);
  });

  // Ungrouped tasks (simple mode, or tasks whose WP was deleted).
  const known = new Set(p.wps.map((w) => w.id));
  const orphanColour = wpColour(p, p.wps.length);
  const orphans = p.tasks.filter((t) => t.wpId === null || !known.has(t.wpId));
  // Tasks with a dangling wpId are shown as ungrouped.
  pushTaskRows(orphans, null, orphanColour, p.wps.length, p.wps.length > 0);

  // Milestones not attached to a WP.
  const freeMs = p.milestones.filter((m) => !placedMilestones.has(m.id));
  if (freeMs.length) {
    const msColour = theme.milestone.colour ?? palette[0];
    if (inline && complete) {
      const row: LRow = {
        kind: 'misc',
        id: null,
        groupId: null,
        groupStart: true,
        colour: msColour,
        code: '',
        title: 'Milestones',
        bold: true,
        extra: {},
        bars: [],
        markers: [],
        pattern: 0,
        ids: [],
      };
      for (const m of freeMs) {
        rowOf.set(m.id, rows.length);
        xOf.set(m.id, { start: m.period, end: m.period });
        row.markers.push(milestoneMarker(m, msColour));
      }
      rows.push(row);
    } else {
      pushMilestoneRows(freeMs, msColour, null, 0);
    }
  }

  // Events with no row of their own.
  const freeEvents = p.events.filter((e) => !placedEvents.has(e.id));
  if (freeEvents.length) {
    const c = '7F7F7F';
    rows.push({
      kind: 'misc',
      id: null,
      groupId: null,
      groupStart: true,
      colour: c,
      code: '',
      title: 'Meetings and events',
      bold: true,
      extra: {},
      bars: [],
      markers: eventMarkers((e) => freeEvents.includes(e), c),
      pattern: 0,
      ids: [],
    });
  }

  // Dependency arrows.
  const arrows: LArrow[] = [];
  if (p.style.showDependencies) {
    const add = (toId: Id, deps: { from: Id; type: DepType }[], colour: string) => {
      const toRow = rowOf.get(toId);
      const to = xOf.get(toId);
      if (toRow === undefined || !to) return;
      for (const d of deps) {
        const fromRow = rowOf.get(d.from);
        const from = xOf.get(d.from);
        if (fromRow === undefined || !from || fromRow === toRow) continue;
        const fromX = d.type === 'SS' ? from.start : from.end;
        const toX = d.type === 'FF' ? to.end : to.start;
        arrows.push({ fromRow, fromX, fromStart: from.start, fromEnd: from.end, toRow, toX, type: d.type, colour: theme.arrow.colour ?? rows[fromRow].colour });
      }
    };
    for (const t of p.tasks) add(t.id, t.deps, rows[rowOf.get(t.id) ?? 0]?.colour ?? '595959');
    for (const m of p.milestones) add(m.id, m.deps, '595959');
  }

  const shades = p.shaded
    .filter((s) => s.end >= s.start)
    .map((s) => ({ from: Math.max(0, s.start - 1), to: Math.min(p.duration, s.end), label: s.label }));

  return {
    n: p.duration,
    header: buildHeader(p),
    majors: majorBoundaries(p),
    rows,
    arrows,
    shades,
    theme,
    palette,
    codes,
  };
}
