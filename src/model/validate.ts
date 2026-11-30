import type { Dependency, Id, Project } from './types';
import { taskSpan } from './spans';
import { computeCodes } from './codes';

export interface Issue {
  level: 'error' | 'warning';
  message: string;
  /** Id of the offending item, for highlighting in the editor. */
  ref?: Id;
}

/** Problems the user should know about. Nothing here blocks rendering. */
export function validate(p: Project): Issue[] {
  const out: Issue[] = [];
  const codes = computeCodes(p);
  const name = (id: Id) =>
    codes.task.get(id) || codes.milestone.get(id) || p.tasks.find((t) => t.id === id)?.title || 'item';
  const inRange = (n: number) => Number.isFinite(n) && n >= 1 && n <= p.duration;

  for (const t of p.tasks) {
    const label = codes.task.get(t.id) || t.title;
    if (t.segments.length === 0) out.push({ level: 'error', message: `${label} has no dates.`, ref: t.id });
    for (const s of t.segments) {
      if (s.start > s.end) out.push({ level: 'error', message: `${label} ends before it starts.`, ref: t.id });
      if (!inRange(s.start) || !inRange(s.end))
        out.push({ level: 'warning', message: `${label} runs outside the project (1 to ${p.duration}).`, ref: t.id });
    }
    if (p.mode === 'complete' && !t.wpId)
      out.push({ level: 'warning', message: `${label} is not in a work package.`, ref: t.id });
  }
  for (const m of p.milestones)
    if (!inRange(m.period))
      out.push({ level: 'warning', message: `${codes.milestone.get(m.id)} is outside the project.`, ref: m.id });
  for (const d of p.deliverables) {
    const code = codes.deliverable.get(d.id);
    if (!inRange(d.period)) out.push({ level: 'warning', message: `${code} is outside the project.`, ref: d.id });
    const t = d.taskId ? p.tasks.find((x) => x.id === d.taskId) : undefined;
    if (t) {
      const s = taskSpan(t);
      if (d.period < s.start || d.period > s.end)
        out.push({ level: 'warning', message: `${code} is due outside its task ${codes.task.get(t.id) || t.title}.`, ref: d.id });
    }
  }

  // Dependencies: dangling references, timing and cycles.
  const ends = new Map<Id, { start: number; end: number }>();
  for (const t of p.tasks) ends.set(t.id, taskSpan(t));
  for (const m of p.milestones) ends.set(m.id, { start: m.period, end: m.period });
  const deps = new Map<Id, Dependency[]>();
  for (const t of p.tasks) deps.set(t.id, t.deps);
  for (const m of p.milestones) deps.set(m.id, m.deps);
  for (const [id, list] of deps) {
    const me = ends.get(id)!;
    for (const d of list) {
      const pre = ends.get(d.from);
      if (!pre) {
        out.push({ level: 'error', message: `${name(id)} depends on an item that no longer exists.`, ref: id });
        continue;
      }
      const bad =
        (d.type === 'FS' && me.start < pre.end) ||
        (d.type === 'SS' && me.start < pre.start) ||
        (d.type === 'FF' && me.end < pre.end);
      if (bad)
        out.push({
          level: 'warning',
          message: `${name(id)} is scheduled before ${name(d.from)} allows (${d.type === 'FS' ? 'finish→start' : d.type === 'SS' ? 'start→start' : 'finish→finish'}).`,
          ref: id,
        });
    }
  }
  const cyc = findCycle(deps);
  if (cyc) out.push({ level: 'error', message: `Circular dependency: ${cyc.map(name).join(' → ')}.`, ref: cyc[0] });
  return out;
}

function findCycle(deps: Map<Id, Dependency[]>): Id[] | null {
  const state = new Map<Id, 1 | 2>();
  const stack: Id[] = [];
  const visit = (id: Id): Id[] | null => {
    state.set(id, 1);
    stack.push(id);
    for (const d of deps.get(id) ?? []) {
      if (!deps.has(d.from)) continue;
      const s = state.get(d.from);
      if (s === 1) return [...stack.slice(stack.indexOf(d.from)), d.from];
      if (!s) {
        const r = visit(d.from);
        if (r) return r;
      }
    }
    stack.pop();
    state.set(id, 2);
    return null;
  };
  for (const id of deps.keys()) {
    if (!state.has(id)) {
      const r = visit(id);
      if (r) return r;
    }
  }
  return null;
}

/** Would adding `from` as a predecessor of `to` create a cycle? */
export function wouldCycle(p: Project, to: Id, from: Id): boolean {
  if (to === from) return true;
  const deps = new Map<Id, Id[]>();
  for (const t of p.tasks) deps.set(t.id, t.deps.map((d) => d.from));
  for (const m of p.milestones) deps.set(m.id, m.deps.map((d) => d.from));
  // Is `to` reachable from `from` by following predecessors? Then from→to closes a loop.
  const seen = new Set<Id>();
  const walk = (id: Id): boolean => {
    if (id === to) return true;
    if (seen.has(id)) return false;
    seen.add(id);
    return (deps.get(id) ?? []).some(walk);
  };
  return walk(from);
}
