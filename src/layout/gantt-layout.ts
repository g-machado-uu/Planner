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

export interface LBar {
  from: number; // column boundary (0-based)
  to: number;
  kind: 'wp' | 'task';
  /** Text for bar labels (right of / inside the bar). */
  label: string;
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

export function buildLayout(p: Project): GanttLayout {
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

  const pushTaskRows = (wpId: Id | null, colour: string, groupStartFirst: boolean) => {
    let first = groupStartFirst;
    for (const t of p.tasks.filter((x) => x.wpId === wpId)) {
      const span = taskSpan(t);
      const code = codes.task.get(t.id) ?? '';
      rowOf.set(t.id, rows.length);
      xOf.set(t.id, { start: span.start - 1, end: span.end });
      rows.push({
        kind: 'task',
        id: t.id,
        groupId: wpId,
        groupStart: first,
        colour,
        code,
        title: name(t),
        bold: false,
        extra: extra(span.start, span.end, t.lead),
        bars: t.segments
          .filter((s) => s.end >= s.start)
          .map((s) => ({ from: s.start - 1, to: s.end, kind: 'task' as const, label: name(t) })),
        markers: [
          ...deliverableMarkers((d) => d.taskId === t.id, colour),
          ...eventMarkers((e) => e.taskId === t.id, colour),
        ],
      });
      first = false;
    }
  };

  const pushMilestoneRows = (list: Project['milestones'], colour: string, groupId: Id | null) => {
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
      bars: span ? [{ from: span.start - 1, to: span.end, kind: 'wp', label: name(wp) }] : [],
      markers: [
        ...eventMarkers((e) => !e.taskId && e.wpId === wp.id, colour),
        ...deliverableMarkers((d) => !d.taskId && d.wpId === wp.id, colour),
      ],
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
    pushTaskRows(wp.id, colour, false);
    if (!inline) pushMilestoneRows(ms, colour, wp.id);
  });

  // Ungrouped tasks (simple mode, or tasks whose WP was deleted).
  const known = new Set(p.wps.map((w) => w.id));
  const orphanColour = wpColour(p, p.wps.length);
  const orphans = p.tasks.filter((t) => t.wpId === null || !known.has(t.wpId));
  const before = rows.length;
  // Tasks with a dangling wpId are shown as ungrouped.
  for (const t of orphans) {
    const span = taskSpan(t);
    rowOf.set(t.id, rows.length);
    xOf.set(t.id, { start: span.start - 1, end: span.end });
    rows.push({
      kind: 'task',
      id: t.id,
      groupId: null,
      groupStart: rows.length === before && p.wps.length > 0,
      colour: orphanColour,
      code: codes.task.get(t.id) ?? '',
      title: name(t),
      bold: false,
      extra: extra(span.start, span.end, t.lead),
      bars: t.segments.map((s) => ({ from: s.start - 1, to: s.end, kind: 'task' as const, label: name(t) })),
      markers: [
        ...deliverableMarkers((d) => d.taskId === t.id, orphanColour),
        ...eventMarkers((e) => e.taskId === t.id, orphanColour),
      ],
    });
  }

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
      };
      for (const m of freeMs) {
        rowOf.set(m.id, rows.length);
        xOf.set(m.id, { start: m.period, end: m.period });
        row.markers.push(milestoneMarker(m, msColour));
      }
      rows.push(row);
    } else {
      pushMilestoneRows(freeMs, msColour, null);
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
