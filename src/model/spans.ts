import type { Id, Project, Segment, Task, WorkPackage } from './types';

export function taskSpan(t: Task): Segment {
  let start = Infinity;
  let end = -Infinity;
  for (const s of t.segments) {
    start = Math.min(start, s.start);
    end = Math.max(end, s.end);
  }
  if (!Number.isFinite(start)) return { start: 1, end: 1 };
  return { start, end };
}

/** WP span: explicit override, else the union of its tasks (and items on its row). */
export function wpSpan(p: Project, wp: WorkPackage): Segment | null {
  if (wp.span) return wp.span;
  let start = Infinity;
  let end = -Infinity;
  for (const t of p.tasks) {
    if (t.wpId !== wp.id) continue;
    const s = taskSpan(t);
    start = Math.min(start, s.start);
    end = Math.max(end, s.end);
  }
  if (!Number.isFinite(start)) return null;
  return { start, end };
}

export function tasksOf(p: Project, wpId: Id | null): Task[] {
  return p.tasks.filter((t) => t.wpId === wpId);
}

export function clampPeriod(p: Project, n: number): number {
  return Math.max(1, Math.min(p.duration, Math.round(n)));
}
