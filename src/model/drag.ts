// Moving and resizing items from the preview (mouse, touch or keyboard).
// A drag captures the original dates once, then every step is applied from
// those originals, so repeated pointer moves never drift.

import { taskSpan, wpSpan } from './spans';
import type { Id, Project, Segment } from './types';

export type DragKind = 'task' | 'wp' | 'milestone' | 'deliverable' | 'event';
export type DragMode = 'move' | 'start' | 'end';

export interface DragTarget {
  kind: DragKind;
  id: Id;
  /** Task segment index. */
  seg?: number;
}

/** Original dates of everything a drag may change. */
export interface DragOrigin {
  target: DragTarget;
  segments: Map<Id, Segment[]>;
  periods: Map<Id, number>;
  span: Segment | null;
}

function wpMembers(p: Project, wpId: Id) {
  const tasks = p.tasks.filter((t) => t.wpId === wpId);
  const taskIds = new Set(tasks.map((t) => t.id));
  return {
    tasks,
    milestones: p.milestones.filter((m) => m.wpId === wpId),
    deliverables: p.deliverables.filter((d) => (d.taskId ? taskIds.has(d.taskId) : d.wpId === wpId)),
    events: p.events.filter((e) => (e.taskId ? taskIds.has(e.taskId) : e.wpId === wpId)),
  };
}

export function beginDrag(p: Project, target: DragTarget): DragOrigin {
  const o: DragOrigin = { target, segments: new Map(), periods: new Map(), span: null };
  const copy = (s: Segment[]) => s.map((x) => ({ ...x }));
  if (target.kind === 'task') {
    const t = p.tasks.find((x) => x.id === target.id);
    if (t) {
      o.segments.set(t.id, copy(t.segments));
      // Deliverables and labels on the task move with it.
      for (const d of p.deliverables) if (d.taskId === t.id) o.periods.set(d.id, d.period);
      for (const e of p.events) if (e.taskId === t.id) o.periods.set(e.id, e.period);
    }
  } else if (target.kind === 'wp') {
    const wp = p.wps.find((w) => w.id === target.id);
    if (wp) {
      const m = wpMembers(p, wp.id);
      for (const t of m.tasks) o.segments.set(t.id, copy(t.segments));
      for (const x of [...m.milestones, ...m.deliverables, ...m.events]) o.periods.set(x.id, x.period);
      o.span = wp.span ? { ...wp.span } : null;
    }
  } else {
    const list = target.kind === 'milestone' ? p.milestones : target.kind === 'deliverable' ? p.deliverables : p.events;
    const x = list.find((i) => i.id === target.id);
    if (x) o.periods.set(x.id, x.period);
  }
  return o;
}

/** Apply a drag of `delta` periods from the original dates. Returns the delta
 *  actually applied after keeping everything inside the project. */
export function applyDrag(p: Project, o: DragOrigin, mode: DragMode, delta: number): number {
  const n = p.duration;
  const { target } = o;
  if (mode === 'move') {
    // Keep every moved item inside 1..n.
    let lo = Infinity;
    let hi = -Infinity;
    const all = [...o.segments.values()].flat();
    if (target.kind === 'task' && target.seg !== undefined && o.segments.get(target.id)) {
      // Moving one segment of a task moves only that segment.
      const s = o.segments.get(target.id)![target.seg];
      if (s) {
        lo = s.start;
        hi = s.end;
      }
    } else {
      for (const s of all) {
        lo = Math.min(lo, s.start);
        hi = Math.max(hi, s.end);
      }
      for (const v of o.periods.values()) {
        lo = Math.min(lo, v);
        hi = Math.max(hi, v);
      }
      if (o.span) {
        lo = Math.min(lo, o.span.start);
        hi = Math.max(hi, o.span.end);
      }
    }
    if (!Number.isFinite(lo)) return 0;
    const d = Math.max(1 - lo, Math.min(n - hi, delta));
    if (target.kind === 'task' && target.seg !== undefined) {
      const t = p.tasks.find((x) => x.id === target.id);
      const orig = o.segments.get(target.id);
      if (t && orig) {
        t.segments = orig.map((s, i) => (i === target.seg ? { start: s.start + d, end: s.end + d } : { ...s }));
        // Items on the task follow the moved segment only when the task has one segment.
        if (orig.length === 1) shiftPeriods(p, o, d);
      }
      return d;
    }
    for (const [id, segs] of o.segments) {
      const t = p.tasks.find((x) => x.id === id);
      if (t) t.segments = segs.map((s) => ({ start: s.start + d, end: s.end + d }));
    }
    shiftPeriods(p, o, d);
    if (target.kind === 'wp' && o.span) {
      const wp = p.wps.find((w) => w.id === target.id);
      if (wp) wp.span = { start: o.span.start + d, end: o.span.end + d };
    }
    return d;
  }
  // Resize: change one end, never past the other end.
  if (target.kind === 'task' && target.seg !== undefined) {
    const t = p.tasks.find((x) => x.id === target.id);
    const orig = o.segments.get(target.id)?.[target.seg];
    if (!t || !orig) return 0;
    const seg = { ...orig };
    if (mode === 'start') seg.start = Math.max(1, Math.min(orig.end, orig.start + delta));
    else seg.end = Math.min(n, Math.max(orig.start, orig.end + delta));
    t.segments = o.segments.get(target.id)!.map((s, i) => (i === target.seg ? seg : { ...s }));
    return mode === 'start' ? seg.start - orig.start : seg.end - orig.end;
  }
  if (target.kind === 'wp' && o.span) {
    const wp = p.wps.find((w) => w.id === target.id);
    if (!wp) return 0;
    const span = { ...o.span };
    if (mode === 'start') span.start = Math.max(1, Math.min(o.span.end, o.span.start + delta));
    else span.end = Math.min(n, Math.max(o.span.start, o.span.end + delta));
    wp.span = span;
    return mode === 'start' ? span.start - o.span.start : span.end - o.span.end;
  }
  return 0;
}

function shiftPeriods(p: Project, o: DragOrigin, d: number) {
  for (const list of [p.milestones, p.deliverables, p.events] as { id: Id; period: number }[][])
    for (const x of list) {
      const v = o.periods.get(x.id);
      if (v !== undefined) x.period = v + d;
    }
}

/** Current dates of a target, for the drag tooltip and screen readers. */
export function targetSpan(p: Project, t: DragTarget): Segment | null {
  if (t.kind === 'task') {
    const task = p.tasks.find((x) => x.id === t.id);
    if (!task) return null;
    return t.seg !== undefined && task.segments[t.seg] ? task.segments[t.seg] : taskSpan(task);
  }
  if (t.kind === 'wp') {
    const wp = p.wps.find((w) => w.id === t.id);
    return wp ? wpSpan(p, wp) : null;
  }
  const list = t.kind === 'milestone' ? p.milestones : t.kind === 'deliverable' ? p.deliverables : p.events;
  const x = list.find((i) => i.id === t.id);
  return x ? { start: x.period, end: x.period } : null;
}
