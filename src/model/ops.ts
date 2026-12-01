// Mutations used by the editor. They operate in place on a Project so they
// work both on Svelte state proxies and on plain objects in tests.

import { newDeliverable, newMilestone, newTask, newWP, uid } from './defaults';
import { taskSpan } from './spans';
import type { Id, Mode, Project, TimeUnit } from './types';

export function addWP(p: Project, title?: string): Id {
  const n = p.wps.length + 1;
  const wp = newWP(title ?? (p.mode === 'complete' ? `Work package ${n}` : `Phase ${n}`));
  p.wps.push(wp);
  return wp.id;
}

/** Delete a WP; its tasks are deleted too unless `keepTasks` (then ungrouped). */
export function deleteWP(p: Project, id: Id, keepTasks = false) {
  if (keepTasks) {
    for (const t of p.tasks) if (t.wpId === id) t.wpId = null;
  } else {
    for (const t of p.tasks.filter((x) => x.wpId === id)) deleteTask(p, t.id);
  }
  p.wps = p.wps.filter((w) => w.id !== id);
  for (const m of p.milestones) if (m.wpId === id) m.wpId = null;
  for (const d of p.deliverables) if (d.wpId === id) d.wpId = null;
  p.events = p.events.filter((e) => e.wpId !== id || e.taskId);
  for (const r of p.risks) r.wpIds = r.wpIds.filter((x) => x !== id);
}

export function moveItem<T extends { id: Id }>(list: T[], id: Id, delta: number) {
  const i = list.findIndex((x) => x.id === id);
  const j = i + delta;
  if (i < 0 || j < 0 || j >= list.length) return;
  const [x] = list.splice(i, 1);
  list.splice(j, 0, x);
}

/** Move a task up/down within its own WP. */
export function moveTask(p: Project, id: Id, delta: number) {
  const t = p.tasks.find((x) => x.id === id);
  if (!t) return;
  const siblings = p.tasks.filter((x) => x.wpId === t.wpId);
  const k = siblings.indexOf(t) + delta;
  if (k < 0 || k >= siblings.length) return;
  const other = siblings[k];
  const i = p.tasks.indexOf(t);
  const j = p.tasks.indexOf(other);
  p.tasks[i] = other;
  p.tasks[j] = t;
}

export function addTask(p: Project, wpId: Id | null): Id {
  const siblings = p.tasks.filter((t) => t.wpId === wpId);
  const last = siblings[siblings.length - 1];
  const start = last ? Math.min(p.duration, taskSpan(last).end) : 1;
  const end = Math.min(p.duration, start + Math.max(1, Math.round(p.duration / 6)) - 1);
  const t = newTask(wpId, start, end);
  // Insert after the last sibling so WP groups stay together in the list.
  const idx = last ? p.tasks.indexOf(last) + 1 : p.tasks.length;
  p.tasks.splice(idx, 0, t);
  return t.id;
}

export function deleteTask(p: Project, id: Id) {
  p.tasks = p.tasks.filter((t) => t.id !== id);
  for (const t of p.tasks) t.deps = t.deps.filter((d) => d.from !== id);
  for (const m of p.milestones) m.deps = m.deps.filter((d) => d.from !== id);
  for (const d of p.deliverables) if (d.taskId === id) d.taskId = null;
  p.events = p.events.filter((e) => e.taskId !== id);
}

export function addMilestone(p: Project, wpId: Id | null): Id {
  const m = newMilestone(wpId, p.duration, p.mode === 'complete' ? 'New milestone' : 'New deadline');
  p.milestones.push(m);
  return m.id;
}

export function deleteMilestone(p: Project, id: Id) {
  p.milestones = p.milestones.filter((m) => m.id !== id);
  for (const t of p.tasks) t.deps = t.deps.filter((d) => d.from !== id);
  for (const m of p.milestones) m.deps = m.deps.filter((d) => d.from !== id);
}

export function addDeliverable(p: Project, taskId: Id | null, wpId: Id | null): Id {
  const t = taskId ? p.tasks.find((x) => x.id === taskId) : undefined;
  const d = newDeliverable(taskId, wpId, t ? taskSpan(t).end : 1);
  p.deliverables.push(d);
  return d.id;
}

export function addEvent(p: Project, row: { taskId?: Id; wpId?: Id }): Id {
  const id = uid('e');
  p.events.push({ id, label: 'KO', title: '', period: 1, taskId: row.taskId ?? null, wpId: row.wpId ?? null, style: row.taskId ? 'filled' : 'outline' });
  return id;
}

// ------------------------------------------------------------ time units --

const MONTHS_PER: Record<TimeUnit, number> = { quarter: 3, month: 1, week: 7 / 30.4375 };

/** Convert a 1-based period from one unit to another. `edge` picks the first
 *  or last new period covered by the old one. */
export function convertPeriod(n: number, from: TimeUnit, to: TimeUnit, edge: 'start' | 'end'): number {
  if (from === to) return n;
  const a = (n - 1) * MONTHS_PER[from];
  const b = n * MONTHS_PER[from];
  const k = MONTHS_PER[to];
  return edge === 'start' ? Math.floor(a / k + 1e-9) + 1 : Math.max(1, Math.ceil(b / k - 1e-9));
}

export function changeTimeUnit(p: Project, to: TimeUnit) {
  const from = p.timeUnit;
  if (from === to) return;
  const c = (n: number, e: 'start' | 'end') => convertPeriod(n, from, to, e);
  p.duration = c(p.duration, 'end');
  for (const t of p.tasks) t.segments = t.segments.map((s) => ({ start: c(s.start, 'start'), end: c(s.end, 'end') }));
  for (const w of p.wps) if (w.span) w.span = { start: c(w.span.start, 'start'), end: c(w.span.end, 'end') };
  for (const m of p.milestones) m.period = c(m.period, 'end');
  for (const d of p.deliverables) d.period = c(d.period, 'end');
  for (const e of p.events) e.period = c(e.period, 'start');
  for (const s of p.shaded) {
    s.start = c(s.start, 'start');
    s.end = c(s.end, 'end');
  }
  p.timeUnit = to;
  if (to === 'week' && p.header.top === 'projectYear') p.header.top = 'calendarYear';
}

export function setMode(p: Project, mode: Mode) {
  p.mode = mode;
  if (mode === 'simple') p.style.milestonePlacement = 'ownRow';
}

/** Clamp every period into 1..duration (after shortening a project). */
export function clampAll(p: Project) {
  const k = (n: number) => Math.max(1, Math.min(p.duration, n));
  for (const t of p.tasks) t.segments = t.segments.map((s) => ({ start: k(s.start), end: k(s.end) }));
  for (const m of p.milestones) m.period = k(m.period);
  for (const d of p.deliverables) d.period = k(d.period);
  for (const e of p.events) e.period = k(e.period);
}

/** Copy a task (dates, lead, dependencies) right below the original. */
export function duplicateTask(p: Project, id: Id): Id | null {
  const i = p.tasks.findIndex((t) => t.id === id);
  if (i < 0) return null;
  const t = p.tasks[i];
  const copy = { ...$snapshot(t), id: uid('t'), title: `${t.title} (copy)`, code: undefined };
  p.tasks.splice(i + 1, 0, copy);
  return copy.id;
}

export function duplicateMilestone(p: Project, id: Id): Id | null {
  const i = p.milestones.findIndex((m) => m.id === id);
  if (i < 0) return null;
  const m = p.milestones[i];
  const copy = { ...$snapshot(m), id: uid('ms'), title: `${m.title} (copy)`, code: undefined };
  p.milestones.splice(i + 1, 0, copy);
  return copy.id;
}

/** Plain copy of a value that may be a Svelte state proxy. */
function $snapshot<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}
